import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { SOLIDS } from "../grand/platonic";
import { SET_ART } from "./setArt";

/**
 * The studio: one transparent WebGL canvas fixed over the page's colour
 * blocks. Every element carrying `data-set` is a mark on the floor, and
 * the matching set of props is placed on it, so layout lives entirely in
 * CSS and the props scroll 1:1 with the text beside them. Because the
 * camera stays put, each set is seen from below as it arrives and from
 * above as it leaves, which is where the depth comes from.
 *
 * It is a studio at night. One soft key light, and two coloured lights
 * behind the props that take on the colour of whichever set is nearest
 * the middle of the screen; dust hangs in them. With reduced motion the
 * dust and the sway go, and frames are drawn only when something changes.
 *
 * Touch screens get `still`. iOS moves the page before any script hears of
 * it, so props chasing the scroll always shake. There each set is drawn
 * once, onto a canvas that sits in its own mark and scrolls as part of the
 * page; it is drawn again only while a finger turns it.
 */

export type StudioScene = {
  refresh(): void;
  /**
   * Fly a menu solid from `from` to the middle of the screen, call `onJump` while the
   * sets are out of sight, then burst it into dust over whatever set the
   * page has moved to. Resolves (via `onDone`) as the dust starts to fall.
   */
  fly(solid: number, from: DOMRect, onJump: () => void, onDone: () => void): void;
  dispose(): void;
};

type Prop = {
  /** the colour this set is lit in */
  glow: string;
  root: THREE.Group;
  /** local footprint the props were built to fill */
  w: number;
  h: number;
  /** how far below the middle of the mark the floor sits, in parts of h */
  base?: number;
  /** resting turn, radians */
  yaw: number;
  /** open: 0 as the mark enters the screen, 1 once it has arrived */
  pose(open: number): void;
};

type Live = {
  prop: Prop;
  turn: THREE.Group;
  open: number;
  drag: number;
  dragTo: number;
};

const HALF_H = 5; // world units from the centre of the screen to its top
const FOV = 24;
const DIST = HALF_H / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const PITCH = 0.3;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
/** the part of 0..1 that falls between a and b, eased */
const part = (t: number, a: number, b: number) => ease((t - a) / (b - a));

export function createStudio(canvas: HTMLCanvasElement, opts: { reduced: boolean; lite: boolean; still: boolean }): StudioScene {
  const { reduced, lite, still } = opts;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    // Safari may show an emptied buffer on any frame we don't draw; keep it
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite && !(still && window.innerWidth < 600) ? 1.5 : 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 80);
  camera.position.z = DIST;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.05).texture;
  pmrem.dispose();
  scene.environment = env;
  scene.environmentIntensity = 0.32;

  const key = new THREE.DirectionalLight(0xfff1e0, 1.7);
  key.position.set(-7, 12, 11);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(lite ? 1024 : 2048);
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 5;
  scene.add(key);
  const back = new THREE.DirectionalLight(0xffffff, 3.2);
  back.position.set(9, 5, -7);
  const side = new THREE.DirectionalLight(0xffffff, 1.5);
  side.position.set(-11, -1, 1);
  scene.add(back, side);
  const lightNow = new THREE.Color("#e9c877");
  const lightGoal = lightNow.clone();

  /* ---------- materials ---------- */
  const std = (color: string, roughness = 0.5, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const alu = std("#c9ced6", 0.34, 0.85);
  const graphite = std("#1b1d22", 0.36, 0.55);
  const black = std("#08090b", 0.25, 0.1);

  /* ---------- textures ---------- */
  const loader = new THREE.TextureLoader();
  const cache = new Map<string, THREE.Texture>();
  const waiting = new Map<THREE.Texture, (() => void)[]>();
  /** An image cropped to `aspect` like object-fit: cover, kept to the top. */
  function art(src: string, aspect: number) {
    const id = `${src}|${aspect.toFixed(3)}`;
    const hit = cache.get(id);
    if (hit) return hit;
    const t = loader.load(src, (tex) => {
      const img = tex.image as HTMLImageElement;
      const a = img.width / img.height;
      if (a > aspect) {
        tex.repeat.set(aspect / a, 1);
        tex.offset.set((1 - aspect / a) / 2, 0);
      } else {
        tex.repeat.set(1, a / aspect);
        tex.offset.set(0, 1 - a / aspect);
      }
      waiting.get(tex)?.forEach((f) => f());
      waiting.delete(tex);
      artLanded();
    });
    waiting.set(t, []);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    cache.set(id, t);
    return t;
  }
  /**
   * Lit screens and printed faces keep their real colours. Until the image
   * lands the face is a dim panel: an unloaded map would draw solid black.
   */
  function face(src: string, aspect: number) {
    const m = new THREE.MeshBasicMaterial({ color: "#2c3246", toneMapped: false });
    const t = art(src, aspect);
    const show = () => {
      m.map = t;
      m.color.set("#ffffff");
      m.needsUpdate = true;
    };
    const queue = waiting.get(t);
    if (queue) queue.push(show);
    else show();
    return m;
  }

  /* ---------- shapes ---------- */
  function roundRect(w: number, h: number, r: number) {
    const s = new THREE.Shape();
    const x = w / 2;
    const y = h / 2;
    s.moveTo(-x + r, -y);
    s.lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
    s.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false);
    s.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
    s.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
    return s;
  }

  /** A rounded slab standing in the xy plane, centred, `d` thick. */
  function slab(w: number, h: number, d: number, r: number, mat: THREE.Material) {
    const b = Math.min(d * 0.3, 0.05);
    const g = new THREE.ExtrudeGeometry(roundRect(w - b * 2, h - b * 2, Math.max(r - b, 0.01)), {
      depth: d - b * 2,
      bevelEnabled: true,
      bevelSize: b,
      bevelThickness: b,
      bevelSegments: 4,
      curveSegments: 14,
    });
    g.translate(0, 0, -(d - b * 2) / 2);
    const m = new THREE.Mesh(g, mat);
    m.castShadow = m.receiveShadow = true;
    return m;
  }

  /** A flat rounded face with 0..1 UVs, for images. */
  function plate(w: number, h: number, r: number, mat: THREE.Material) {
    const g = new THREE.ShapeGeometry(roundRect(w, h, r), 14);
    const p = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
    return new THREE.Mesh(g, mat);
  }

  /** The site's own gold. Dimmed it turns olive, warmed it turns orange, so
   *  its plinths are plain charcoal and only the line of light is gold. */
  const GOLD = "#e9c877";

  /** Polished dark block with a line of light round its foot. */
  function plinth(w: number, d: number, color: string, h = 0.42) {
    const g = new THREE.Group();
    const tint = new THREE.Color(color);
    const top = slab(
      w, d, h, 0.4,
      new THREE.MeshPhysicalMaterial({
        color: color === GOLD ? new THREE.Color("#1b1a20") : tint.clone().multiplyScalar(0.16), roughness: 0.32, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.18, envMapIntensity: 0.45,
      }),
    );
    top.rotation.x = -Math.PI / 2;
    top.position.y = -h / 2;
    const line = slab(w + 0.03, d + 0.03, 0.05, 0.41, new THREE.MeshBasicMaterial({ color: tint, toneMapped: false }));
    line.castShadow = false;
    line.rotation.x = -Math.PI / 2;
    line.position.y = -h - 0.02;
    g.add(top, line);
    return g;
  }

  /* ---------- props ---------- */
  let keysTex: THREE.CanvasTexture | null = null;
  function keys() {
    if (keysTex) return keysTex;
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 400;
    const g = c.getContext("2d")!;
    g.fillStyle = "#101216";
    g.fillRect(0, 0, 1024, 400);
    g.fillStyle = "#24272d";
    const rows = [14, 14, 13, 12];
    rows.forEach((n, r) => {
      const w = (1024 - 16) / n;
      for (let i = 0; i < n; i++) g.fillRect(8 + i * w + 4, 8 + r * 77 + 4, w - 8, 69);
    });
    [70, 70, 70, 90, 420, 90, 70, 100].reduce((x, w) => {
      g.fillRect(x + 4, 320, w - 8, 69);
      return x + w;
    }, 10);
    keysTex = new THREE.CanvasTexture(c);
    keysTex.colorSpace = THREE.SRGBColorSpace;
    return keysTex;
  }

  function laptop(src: string, scale = 1) {
    const g = new THREE.Group();
    const W = 4.2;
    const D = 2.8;
    const base = slab(W, D, 0.13, 0.17, alu);
    base.rotation.x = -Math.PI / 2;
    base.position.y = 0.065;
    const kb = plate(W * 0.86, D * 0.44, 0.06, new THREE.MeshStandardMaterial({ map: keys(), roughness: 0.6 }));
    kb.rotation.x = -Math.PI / 2;
    kb.position.set(0, 0.134, -0.4);
    kb.receiveShadow = true;
    const pad = plate(1.4, 0.82, 0.07, std("#b7bdc6", 0.4, 0.6));
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(0, 0.134, 0.82);
    pad.receiveShadow = true;

    const hinge = new THREE.Group();
    hinge.position.set(0, 0.13, -D / 2 + 0.06);
    const H = 2.72;
    const lid = slab(W, H, 0.08, 0.17, alu);
    lid.position.set(0, H / 2, -0.02);
    const bezel = plate(W - 0.08, H - 0.08, 0.14, black);
    bezel.position.set(0, H / 2, 0.022);
    const screen = plate(W - 0.24, H - 0.28, 0.05, face(src, (W - 0.24) / (H - 0.28)));
    screen.position.set(0, H / 2 + 0.02, 0.026);
    hinge.add(lid, bezel, screen);
    g.add(base, kb, pad, hinge);
    g.scale.setScalar(scale);
    return {
      g,
      /** 0 shut, 1 open just past upright */
      lid: (t: number) => (hinge.rotation.x = mix(Math.PI / 2 - 0.02, -0.24, t)),
    };
  }

  function phone(src: string, scale = 1) {
    const g = new THREE.Group();
    const W = 1.2;
    const H = 2.52;
    g.add(slab(W, H, 0.14, 0.2, graphite));
    const bezel = plate(W - 0.03, H - 0.03, 0.19, black);
    bezel.position.z = 0.071;
    const screen = plate(W - 0.1, H - 0.1, 0.16, face(src, (W - 0.1) / (H - 0.1)));
    screen.position.z = 0.075;
    const bump = slab(0.46, 0.5, 0.06, 0.12, graphite);
    bump.position.set(0.28, 0.92, -0.09);
    g.add(bezel, screen, bump);
    g.scale.setScalar(scale);
    return g;
  }

  /** A printed block: box, card, standee — whatever has art on the front. */
  function block(w: number, h: number, d: number, r: number, src: string, edge: string, back?: string) {
    const g = new THREE.Group();
    g.add(slab(w, h, d, r, std(edge, 0.6)));
    const inset = Math.min(d * 0.6, 0.1);
    const f = plate(w - inset, h - inset, Math.max(r - inset / 2, 0.01), face(src, w / h));
    f.position.z = d / 2 + 0.003;
    g.add(f);
    if (back) {
      const b = plate(w - inset, h - inset, Math.max(r - inset / 2, 0.01), face(back, w / h));
      b.position.z = -d / 2 - 0.003;
      b.rotation.y = Math.PI;
      g.add(b);
    }
    return g;
  }

  const card = (src: string, s = 1) => {
    const g = block(1.4, 2.1, 0.045, 0.1, src, "#d8b25e", SET_ART.sasCover);
    g.scale.setScalar(s);
    return g;
  };

  function stand(g: THREE.Object3D, h: number, x: number, z: number, yaw = 0, lean = -0.12) {
    g.position.set(x, (h / 2) * Math.cos(lean) + 0.02, z);
    g.rotation.set(lean, yaw, 0, "YXZ");
    return g;
  }

  /* ---------- the sets ---------- */
  const laptopSet = (src: string, floor: string): Prop => {
    const root = new THREE.Group();
    const l = laptop(src, 1.18);
    l.g.position.set(0, 0, 0.35);
    root.add(plinth(6.2, 4.6, floor), l.g);
    return { glow: floor, root, w: 6.6, h: 5, yaw: -0.42, pose: (o) => l.lid(part(o, 0.05, 0.95)) };
  };

  const builders: Record<string, (el: HTMLElement) => Prop> = {
    hero: () => {
      const root = new THREE.Group();
      const l = laptop(SET_ART.pea, 1.05);
      l.g.position.set(-0.7, 0, -0.35);
      l.g.rotation.y = 0.14;
      const p = phone(SET_ART.obMap, 0.98);
      const box = block(1.75, 1.75, 0.5, 0.14, SET_ART.choobini, "#f3dcae");
      const cards = [SET_ART.cards[5], SET_ART.cards[3], SET_ART.cards[0]].map((c) => card(c, 0.82));
      root.add(plinth(9.6, 5, GOLD), l.g, p, box, ...cards);
      return {
        glow: "#e9c877",
        root,
        w: 10,
        h: 5.6,
        base: 0.2,
        yaw: -0.3,
        pose: (o) => {
          l.lid(part(o, 0, 0.8));
          const a = part(o, 0.15, 0.8);
          stand(p, 2.47, mix(4.6, 2.35, a), 1.15, -0.28);
          const b = part(o, 0.3, 0.9);
          stand(box, 1.75, mix(-6, -3.75, b), 0.95, mix(-1.6, 0.42, b), 0);
          cards.forEach((c, i) => {
            const t = part(o, 0.35 + i * 0.08, 1);
            stand(c, 1.72, mix(5.5, 3.1 + i * 0.52, t), -0.75 + i * 0.28, -0.34, -0.16);
          });
        },
      };
    },
    pea: () => laptopSet(SET_ART.pea, "#ff5fd6"),
    amarin: () => {
      const root = new THREE.Group();
      const light = laptop(SET_ART.amarin, 0.98);
      const dark = laptop(SET_ART.amarinDark, 0.98);
      light.g.position.set(-1.35, 0, 0.75);
      light.g.rotation.y = 0.3;
      dark.g.position.set(2.1, 0, -0.85);
      dark.g.rotation.y = -0.12;
      root.add(plinth(8.2, 5.2, "#8d74ff"), light.g, dark.g);
      return {
        glow: "#8d74ff",
        root,
        w: 8.4,
        h: 5.2,
        yaw: -0.24,
        pose: (o) => {
          light.lid(part(o, 0, 0.8));
          dark.lid(part(o, 0.25, 1));
        },
      };
    },
    logpose: () => {
      const root = new THREE.Group();
      const l = laptop(SET_ART.obCms, 1.02);
      l.g.position.set(-1.15, 0, -0.1);
      l.g.rotation.y = 0.2;
      const a = phone(SET_ART.obMap, 1.12);
      const b = phone(SET_ART.obHome, 1.12);
      root.add(plinth(8, 5, "#ffab1f"), l.g, a, b);
      return {
        glow: "#ffab1f",
        root,
        w: 8.2,
        h: 5.2,
        yaw: -0.3,
        pose: (o) => {
          l.lid(part(o, 0, 0.8));
          stand(a, 2.82, mix(4.4, 1.75, part(o, 0.15, 0.85)), 1.25, -0.12);
          stand(b, 2.82, mix(6, 3.1, part(o, 0.3, 1)), 0.35, -0.3);
        },
      };
    },
    dealer: () => laptopSet(SET_ART.dealer, "#2fb4ff"),
    hmeter: () => laptopSet(SET_ART.hmeter, GOLD),
    sas: () => {
      const root = new THREE.Group();
      const cards = SET_ART.cards.map((c) => card(c, 1.25));
      root.add(plinth(7.6, 4.4, "#a05cff"), ...cards);
      return {
        glow: "#a05cff",
        root,
        w: 7.8,
        h: 5.2,
        yaw: 0,
        // a stack that fans into a hand
        pose: (o) => {
          const t = part(o, 0.1, 1);
          cards.forEach((c, i) => {
            const k = i - (cards.length - 1) / 2;
            const a = -k * 0.14 * t;
            c.position.set(k * 1.02 * t, 1.78 - Math.abs(k) * 0.08 * t, 0.2 + i * 0.09 - Math.abs(k) * 0.12 * t);
            c.rotation.set(-0.16, mix(Math.PI * 0.75, -k * 0.1, t), a, "YXZ");
          });
        },
      };
    },
    choobini: () => {
      const root = new THREE.Group();
      const box = block(3.5, 3.5, 1.15, 0.24, SET_ART.choobini, "#e9c68a", SET_ART.choobini);
      const strip = block(2.7, 1.03, 0.2, 0.1, SET_ART.choobiniBanner, "#e9c68a");
      root.add(plinth(7, 4.6, "#ffc268"), box, strip);
      return {
        glow: "#ffc268",
        root,
        w: 7.2,
        h: 5.2,
        yaw: -0.2,
        pose: (o) => {
          const t = part(o, 0, 1);
          stand(box, 3.5, -0.9, -0.5, mix(-2.4, 0.16, t), 0);
          stand(strip, 1.03, mix(5.5, 1.95, part(o, 0.3, 1)), 1.7, -0.22, -0.1);
        },
      };
    },
    // certificates, framed
    certs: () => {
      const root = new THREE.Group();
      const frames = SET_ART.certs.map((c) => block(2.5, 1.86, 0.14, 0.06, c, "#2a2d36"));
      root.add(plinth(11.4, 3.2, GOLD), ...frames);
      return {
        glow: "#e9c877",
        root,
        w: 11.6,
        h: 4,
        base: 0.16,
        yaw: 0,
        pose: (o) =>
          frames.forEach((f, i) => {
            const t = part(o, i * 0.12, 0.6 + i * 0.13);
            stand(f, 1.86, (i - 1.5) * 2.75, i % 2 ? -0.2 : 0.35, mix(-1.5, (1.5 - i) * 0.09, t), -0.14);
          }),
      };
    },
    // the career change: banker's coins, then a designer's palette, brush
    // and a wireframe on the drawing board
    career: () => {
      const root = new THREE.Group();
      const drawn = (w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) => {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        paint(c.getContext("2d")!);
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        return t;
      };

      /* coins, struck with a baht sign */
      const gold = std("#e8b445", 0.28, 0.9);
      const struck = new THREE.MeshStandardMaterial({
        roughness: 0.34,
        metalness: 0.75,
        map: drawn(256, 256, (g) => {
          g.fillStyle = "#efbf52";
          g.fillRect(0, 0, 256, 256);
          g.strokeStyle = g.fillStyle = "#94651a";
          g.lineWidth = 7;
          g.beginPath();
          g.arc(128, 128, 104, 0, Math.PI * 2);
          g.stroke();
          g.font = "700 150px system-ui, sans-serif";
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillText("\u0e3f", 128, 136);
        }),
      });
      const coins = Array.from({ length: 9 }, () => {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.16, 56), [gold, struck, gold]);
        c.castShadow = c.receiveShadow = true;
        c.rotation.y = Math.PI / 2 + 0.3;
        return c;
      });

      /* the wireframe */
      const board = new THREE.Group();
      board.add(slab(2.9, 3.5, 0.12, 0.16, alu));
      const sheet = plate(2.72, 3.32, 0.09, new THREE.MeshBasicMaterial({
        toneMapped: false,
        map: drawn(544, 664, (g) => {
          g.fillStyle = "#182247";
          g.fillRect(0, 0, 544, 664);
          g.strokeStyle = "#9db1ff";
          g.lineWidth = 5;
          const box = (x: number, y: number, w: number, h: number) => g.strokeRect(x, y, w, h);
          const line = (x: number, y: number, w: number) => {
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x + w, y);
            g.stroke();
          };
          box(36, 36, 472, 52);
          box(36, 116, 472, 210);
          g.beginPath();
          g.moveTo(36, 116);
          g.lineTo(508, 326);
          g.moveTo(508, 116);
          g.lineTo(36, 326);
          g.stroke();
          [36, 200, 364].forEach((x) => {
            box(x, 356, 144, 130);
            line(x, 512, 144);
            line(x, 536, 90);
          });
          g.fillStyle = "#ff5fd6";
          g.fillRect(36, 572, 210, 58);
        }),
      }));
      sheet.position.z = 0.064;
      board.add(sheet);

      /* the palette: a kidney with a thumb hole and six wells of paint */
      const k = new THREE.Shape();
      k.moveTo(-1.35, 0.1);
      k.bezierCurveTo(-1.4, 1.05, -0.4, 1.32, 0.5, 1.12);
      k.bezierCurveTo(1.5, 0.9, 1.75, -0.1, 1.1, -0.72);
      k.bezierCurveTo(0.72, -1.08, 0.42, -0.62, 0.02, -0.7);
      k.bezierCurveTo(-0.45, -0.8, -0.3, -1.2, -0.75, -1.08);
      k.bezierCurveTo(-1.2, -0.95, -1.32, -0.5, -1.35, 0.1);
      const hole = new THREE.Path();
      hole.absellipse(-0.74, -0.42, 0.33, 0.25, 0, Math.PI * 2, true, 0.5);
      k.holes.push(hole);
      const kg = new THREE.ExtrudeGeometry(k, { depth: 0.1, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 5, curveSegments: 40 });
      const palette = new THREE.Group();
      const wood = new THREE.Mesh(kg, std("#c98a4b", 0.42));
      wood.castShadow = wood.receiveShadow = true;
      palette.add(wood);
      // a dark turned rim, both faces, so the thumb hole reads as a hole
      const rimGeo = new THREE.TorusGeometry(1, 0.13, 14, 48);
      [-0.05, 0.15].forEach((z) => {
        const rim = new THREE.Mesh(rimGeo, std("#6b3d17", 0.5));
        rim.scale.set(0.31, 0.23, 0.3);
        rim.rotation.z = 0.5;
        rim.position.set(-0.74, -0.42, z);
        palette.add(rim);
      });
      const blob = new THREE.SphereGeometry(1, 28, 18);
      ([
        [-0.92, 0.38, "#ff4d5e"], [-0.42, 0.82, "#ffab1f"], [0.2, 0.86, "#ffe14d"],
        [0.8, 0.62, "#3fd07c"], [1.1, 0.08, "#2fb4ff"], [0.86, -0.42, "#a05cff"],
      ] as const).forEach(([x, y, c], i) => {
        const m = new THREE.Mesh(blob, std(c, 0.16));
        m.scale.set(0.23 + (i % 2) * 0.03, 0.2, 0.09);
        m.rotation.z = i;
        m.position.set(x, y, 0.16);
        palette.add(m);
      });

      /* the brush, loaded with the wireframe's pink */
      const brush = new THREE.Group();
      const piece = (g: THREE.BufferGeometry, m: THREE.Material, y: number) => {
        const o = new THREE.Mesh(g, m);
        o.position.y = y;
        o.castShadow = true;
        brush.add(o);
      };
      piece(new THREE.CylinderGeometry(0.1, 0.045, 2.3, 24), std("#e9ecf6", 0.3), 0);
      piece(new THREE.CylinderGeometry(0.115, 0.1, 0.4, 24), alu, 1.33);
      piece(
        new THREE.LatheGeometry([[0, 0], [0.11, 0], [0.16, 0.2], [0.12, 0.45], [0, 0.74]].map(([x, y]) => new THREE.Vector2(x, y)), 24),
        std("#ff5fd6", 0.35),
        1.52,
      );

      root.add(plinth(7.4, 4.2, GOLD), board, palette, brush, ...coins);
      return {
        glow: GOLD,
        root,
        w: 7.6,
        h: 5.4,
        yaw: -0.26,
        pose: (o) => {
          coins.forEach((c, i) => {
            const t = part(o, i * 0.05, 0.35 + i * 0.05);
            c.position.set(-2.45 + Math.sin(i * 2.1) * 0.06, 0.085 + i * 0.162 + (1 - t) * 5, 0.75 + Math.cos(i * 1.7) * 0.05);
          });
          stand(board, 3.5, 0.65, -0.75, mix(-1.8, 0, part(o, 0.2, 0.8)), -0.12);
          stand(palette, 2.3, mix(6, 1.75, part(o, 0.35, 0.95)), 0.75, -0.12, -0.2);
          const b = part(o, 0.5, 1);
          brush.position.set(mix(3.5, 0.1, b), mix(5, 1.42, b), 1.15);
          brush.rotation.set(-0.14, 0, mix(-2, 0.42, b));
        },
      };
    },
    // every other project: its cover, printed on a board
    cover: (el) => {
      const root = new THREE.Group();
      root.add(plinth(6, 3.6, GOLD));
      // the board takes the artwork's own proportions, so nothing is cut
      const board = new THREE.Group();
      let h = 3.45;
      root.add(board);
      const img = new Image();
      img.onload = () => {
        const a = img.width / img.height;
        h = Math.min(3.6, 5 / a);
        board.add(block(h * a, h, 0.3, 0.16, img.src, "#ffffff"));
        artLanded();
      };
      img.src = el.dataset.src!;
      return {
        glow: "#e9c877",
        root,
        w: 6.4,
        h: 4.8,
        yaw: -0.36,
        pose: (o) => stand(board, h, 0, 0, mix(-0.9, 0, part(o, 0, 1)), -0.06),
      };
    },
  };

  const live = new Map<string, Live>();
  const idOf = (el: HTMLElement) => `${el.dataset.set}|${el.dataset.src ?? ""}`;
  function summon(el: HTMLElement) {
    const id = idOf(el);
    let l = live.get(id);
    if (!l) {
      const prop = (builders[el.dataset.set!] ?? builders.cover)(el);
      const turn = new THREE.Group();
      turn.add(prop.root);
      scene.add(turn);
      l = { prop, turn, open: reduced ? 1 : 0, drag: 0, dragTo: 0 };
      live.set(id, l);
    }
    return l;
  }

  /* ---------- dust in the light ---------- */
  const N = reduced ? 0 : lite ? 90 : 240;
  const dustPos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 24;
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * 13;
    dustPos[i * 3 + 2] = -6 + Math.random() * 12;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dot = document.createElement("canvas");
  dot.width = dot.height = 32;
  const dg = dot.getContext("2d")!;
  const grad = dg.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, "#fff");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  dg.fillStyle = grad;
  dg.fillRect(0, 0, 32, 32);
  const dustMat = new THREE.PointsMaterial({
    map: new THREE.CanvasTexture(dot), size: 0.13, transparent: true, opacity: 0.75, depthWrite: false,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);
  let lastScroll = window.scrollY;

  /* ---------- geometry: the menu solids, and Metatron behind the hero ---------- */
  const lineMat = () =>
    new THREE.LineBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const dotTex = dustMat.map!;
  const solids = SOLIDS.map((d, i) => {
    const verts = d.vertices.map((v) => new THREE.Vector3(...v));
    const edges = lineMat();
    const dots = new THREE.PointsMaterial({
      map: dotTex, size: 0.2, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const g = new THREE.Group();
    g.add(
      new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(d.edges.flatMap(([a, b]) => [verts[a], verts[b]])), edges),
      new THREE.Points(new THREE.BufferGeometry().setFromPoints(verts), dots),
    );
    g.rotation.set(0.45 + i * 0.13, i * 1.1, 0);
    g.visible = false;
    scene.add(g);
    return { g, edges, dots, hot: 0, ends: d.edges.map(([a, b]) => [verts[a], verts[b]] as const) };
  });

  // 13 nodes packed as a cuboctahedron, every pair joined
  const nodes = [new THREE.Vector3()];
  for (const a of [1, -1]) for (const b of [1, -1])
    nodes.push(new THREE.Vector3(a, b, 0), new THREE.Vector3(a, 0, b), new THREE.Vector3(0, a, b));
  nodes.forEach((v) => v.multiplyScalar(Math.SQRT1_2));
  const metLine = lineMat();
  const metDot = new THREE.PointsMaterial({
    map: dotTex, size: 0.42, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const metatron = new THREE.Group();
  metatron.add(
    new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(nodes.flatMap((a, i) => nodes.slice(i + 1).flatMap((b) => [a, b]))),
      metLine,
    ),
    new THREE.Points(new THREE.BufferGeometry().setFromPoints(nodes), metDot),
  );
  scene.add(metatron);

  // the dust a solid leaves
  const BURST = lite ? 220 : 520;
  const bPos = new Float32Array(BURST * 3);
  const bVel = new Float32Array(BURST * 3);
  const bGeo = new THREE.BufferGeometry();
  bGeo.setAttribute("position", new THREE.BufferAttribute(bPos, 3));
  const bMat = new THREE.PointsMaterial({
    map: dotTex, size: 0.17, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const burst = new THREE.Points(bGeo, bMat);
  burst.visible = false;
  burst.frustumCulled = false;
  scene.add(burst);

  const JUMP = 0.55; // seconds: at the centre, page moves
  const BREAK = 0.8; // solid becomes dust, sets return
  const FALL = 1.5; // how long the dust lives
  let flight: {
    i: number;
    t: number;
    from: THREE.Vector3;
    s: number;
    jumped: boolean;
    broke: boolean;
    onJump: () => void;
    onDone: () => void;
  } | null = null;
  const hurry = () => {
    if (flight && flight.t < JUMP) flight.t = JUMP;
  };

  function geometry(dt: number, unit: number) {
    const tint = lightNow.clone().lerp(new THREE.Color("#fff"), 0.45);
    const sway = reduced ? 0 : dt;

    // Metatron: faint, only behind the opening set
    const hero = document.querySelector<HTMLElement>("#top [data-set]");
    const hr = hero?.getBoundingClientRect();
    metatron.visible = !!hr && hr.width > 2 && hr.bottom > 0 && !(flight && flight.t < BREAK);
    if (hr && metatron.visible) {
      const k = 1 + 8 / DIST; // it stands 8 units back; undo the shrink
      metatron.position.set((hr.left + hr.width / 2 - W / 2) * unit * k, (H / 2 - (hr.top + hr.height * 0.5)) * unit * k, -8);
      metatron.scale.setScalar(Math.min(hr.width * 0.46, hr.height * 0.52) * unit * k);
      metatron.rotation.y += sway * 0.12;
      metatron.rotation.x = 0.35;
      metLine.color.copy(lightNow);
      metDot.color.copy(lightNow);
      metLine.opacity = 0.26;
      metDot.opacity = 0.5;
    }

    solids.forEach((s) => (s.g.visible = false));
    document.querySelectorAll<HTMLElement>("[data-solid]").forEach((el) => {
      const i = Number(el.dataset.solid);
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.bottom < 0 || r.top > H || flight) return;
      const s = solids[i];
      const btn = el.parentElement!;
      const hot = btn.matches(":hover, :focus-visible") ? 1 : 0;
      s.hot += (hot - s.hot) * (reduced ? 1 : 1 - Math.exp(-dt * 9));
      s.g.visible = true;
      s.g.position.set((r.left + r.width / 2 - W / 2) * unit, (H / 2 - r.top - r.height / 2) * unit, 0);
      s.g.scale.setScalar((r.width / 2) * unit * (0.88 + s.hot * 0.2));
      s.g.rotation.y += sway * (0.35 + s.hot * 1.8);
      s.g.rotation.x += sway * 0.1;
      s.edges.color.copy(tint);
      s.dots.color.copy(tint);
      s.edges.opacity = 0.62 + s.hot * 0.38;
      s.dots.opacity = 0.75 + s.hot * 0.25;
      s.dots.size = 0.14 + s.hot * 0.08;
    });

    flyOn(dt, tint);
  }

  function flyOn(dt: number, tint: THREE.Color) {
    if (!flight) return;
    const f = flight;
    f.t += dt;
    if (f.t >= JUMP && !f.jumped) {
      f.jumped = true;
      f.onJump();
      live.forEach((l) => (l.open = 0));
    }
    const s = solids[f.i];
    const k = clamp(f.t / JUMP);
    const go = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    if (!f.broke) {
      s.g.visible = true;
      s.g.position.lerpVectors(f.from, new THREE.Vector3(0, 0, 2), go);
      s.g.scale.setScalar(mix(f.s, 2.5, go));
      s.g.rotation.y += dt * (1 + go * 7);
      s.g.rotation.x += dt * go * 3;
      s.edges.color.copy(tint);
      s.dots.color.copy(tint);
      s.edges.opacity = s.dots.opacity = 1;
      s.dots.size = 0.14 + go * 0.24;
    }
    if (f.t >= BREAK && !f.broke) {
      f.broke = true;
      s.g.updateMatrixWorld(true);
      const p = new THREE.Vector3();
      for (let i = 0; i < BURST; i++) {
        const [a, b] = s.ends[i % s.ends.length];
        p.lerpVectors(a, b, Math.random()).applyMatrix4(s.g.matrixWorld);
        bPos.set([p.x, p.y, p.z], i * 3);
        p.z -= 2;
        p.normalize().multiplyScalar(2 + Math.random() * 5);
        bVel.set([p.x, p.y, p.z], i * 3);
      }
      s.g.visible = false;
      burst.visible = true;
      f.onDone();
    }
    if (f.broke) {
      const drag = Math.exp(-dt * 2.4);
      for (let i = 0; i < BURST * 3; i++) {
        bPos[i] += bVel[i] * dt;
        bVel[i] *= drag;
        if (i % 3 === 1) bVel[i] -= dt * 1.1;
      }
      bGeo.attributes.position.needsUpdate = true;
      bMat.color.copy(tint);
      const age = (f.t - BREAK) / FALL;
      bMat.opacity = clamp(1 - age);
      if (age >= 1) {
        burst.visible = false;
        flight = null;
      }
    }
  }

  /* ---------- frames ---------- */
  let W = 1;
  let H = 1;
  let raf = 0;
  let last = 0;
  let dead = false;
  let clock = 0;
  let stale = true;

  /** Sizing empties the canvas, so it waits for the frame that redraws it. */
  function resize() {
    stale = true;
    invalidate();
  }

  function fitCanvas() {
    stale = false;
    W = canvas.clientWidth || 1;
    H = canvas.clientHeight || 1;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    const half = HALF_H * Math.max(W / H, 1) + 3;
    const cam = key.shadow.camera;
    cam.left = -half;
    cam.right = half;
    cam.top = HALF_H + 5;
    cam.bottom = -HALF_H - 5;
    cam.near = 1;
    cam.far = 45;
    cam.updateProjectionMatrix();
  }

  function invalidate() {
    if (!raf && !dead) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  // a little inside the mark: perspective swells the near edge
  // the opening set leaves Metatron room; the six rooms sit 10% smaller,
  // and 10% again on a tablet held upright
  const fitOf = (el: HTMLElement) =>
    el.closest("#top") ? 0.72 : el.closest(".s-rooms") ? (H > W && W >= 600 && W <= 900 ? 0.73 : 0.81) : 0.9;

  /* ---------- touch: drawn once, then part of the page ---------- */
  type Print = {
    c: HTMLCanvasElement;
    w: number;
    h: number;
    round: number;
    /** the finished picture, which takes the canvas's place */
    img?: HTMLImageElement;
    /** counts drawings, so a picture of an older one is thrown away */
    v: number;
    tries: number;
  };
  const prints = new Map<HTMLElement, Print>();
  const BLEED = 0.1; // room round a mark for what leans out of it
  let round = 0; // goes up when every print is out of date
  let artTimer = 0;
  let scrolledAt = -1e4;
  let wake = 0;
  let spin = 0;

  /** Images land one by one; wait for a lull, then redraw once. */
  function artLanded() {
    if (!still) return invalidate();
    clearTimeout(artTimer);
    artTimer = window.setTimeout(() => {
      round++;
      invalidate();
    }, 120);
  }

  /** Copy the middle of what was just drawn onto `el`'s own canvas. */
  function print(el: HTMLElement, w: number, h: number, bleed: number, k: number, turning: boolean) {
    let p = prints.get(el);
    if (!p) {
      const c = document.createElement("canvas");
      c.className = "s-print";
      prints.set(el, (p = { c, w: 0, h: 0, round: -1, v: 0, tries: 0 }));
    }
    p.v++;
    const pr = renderer.getPixelRatio();
    const bw = w * (1 + bleed * 2) * k * pr;
    const bh = h * (1 + bleed * 2) * k * pr;
    const cw = Math.round(bw);
    const ch = Math.round(bh);
    if (p.c.width !== cw || p.c.height !== ch) {
      p.c.width = cw;
      p.c.height = ch;
      p.c.style.inset = `${-bleed * 100}%`;
    }
    // read back rather than drawImage: iOS may copy a frame that is not this one
    const sw = Math.min(canvas.width, Math.round(bw));
    const sh = Math.min(canvas.height, Math.round(bh));
    const gl = renderer.getContext();
    const raw = new Uint8Array(sw * sh * 4);
    gl.readPixels((canvas.width - sw) >> 1, (canvas.height - sh) >> 1, sw, sh, gl.RGBA, gl.UNSIGNED_BYTE, raw);
    const px = new ImageData(sw, sh);
    for (let y = 0; y < sh; y++) {
      let from = (sh - 1 - y) * sw * 4;
      let to = y * sw * 4;
      for (let x = 0; x < sw; x++, from += 4, to += 4) {
        const a = raw[from + 3];
        if (!a) continue;
        const f = 255 / a; // the 3D canvas keeps its colours multiplied by alpha
        px.data[to] = raw[from] * f;
        px.data[to + 1] = raw[from + 1] * f;
        px.data[to + 2] = raw[from + 2] * f;
        px.data[to + 3] = a;
      }
    }
    const g = p.c.getContext("2d")!;
    g.clearRect(0, 0, cw, ch);
    g.putImageData(px, (cw - sw) >> 1, (ch - sh) >> 1);
    // under a finger the canvas shows at once; otherwise the last picture
    // stays up until the new one is ready to take its place
    if (turning || !p.img) {
      if (!p.c.isConnected) el.append(p.c);
      if (p.img) p.img.style.visibility = "hidden";
    }
    p.w = w;
    p.h = h;
    p.round = round;
    return p;
  }

  function dropImage(p: Print) {
    if (!p.img) return;
    p.img.remove();
    URL.revokeObjectURL(p.img.src);
    p.img = undefined;
  }

  const probe = document.createElement("canvas");
  probe.width = probe.height = 24;
  const probeCtx = probe.getContext("2d", { willReadFrequently: true })!;
  function isBlank(c: HTMLCanvasElement) {
    probeCtx.clearRect(0, 0, 24, 24);
    probeCtx.drawImage(c, 0, 0, 24, 24);
    const d = probeCtx.getImageData(0, 0, 24, 24).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 40) return false;
    return true;
  }

  /**
   * iOS throws away canvases that are off screen, and a set drawn once would
   * come back empty until touched. A picture survives, so it becomes one.
   */
  function keep(el: HTMLElement, p: Print) {
    if (isBlank(p.c)) {
      if (p.tries++ < 20) p.round = -1; // draw it again
      return;
    }
    p.tries = 0;
    const v = p.v;
    p.c.toBlob(async (blob) => {
      if (!blob || dead || p.v !== v) return;
      const img = new Image();
      img.className = "s-print";
      img.alt = "";
      img.style.inset = p.c.style.inset;
      img.src = URL.createObjectURL(blob);
      await img.decode().catch(() => {});
      if (dead || p.v !== v || !el.isConnected) return URL.revokeObjectURL(img.src);
      const old = p.img;
      p.img = img;
      el.append(img);
      // both stay up for a moment, so there is never a frame with neither
      setTimeout(() => {
        if (old) {
          old.remove();
          URL.revokeObjectURL(old.src);
        }
        if (p.v !== v) return;
        p.c.remove();
        p.c.width = p.c.height = 0; // hand the memory back
      }, 120);
    });
  }

  function hideAll() {
    live.forEach((l) => (l.turn.visible = false));
    solids.forEach((s) => (s.g.visible = false));
    metatron.visible = dust.visible = burst.visible = false;
  }

  function printSet(el: HTMLElement, w: number, h: number, turning: boolean) {
    const l = summon(el);
    hideAll();
    const unit = (HALF_H * 2) / H;
    const k = Math.min(1, W / (w * (1 + BLEED * 2)), H / (h * (1 + BLEED * 2)));
    const s = Math.min(w / l.prop.w, h / l.prop.h) * fitOf(el) * unit * k;
    l.turn.visible = true;
    l.turn.position.set(0, -l.prop.h * (l.prop.base ?? 0.34) * s, 0);
    l.turn.scale.setScalar(s);
    l.turn.rotation.set(PITCH, l.prop.yaw + l.drag, 0);
    l.prop.pose(1);
    lightNow.set(l.prop.glow);
    back.color.copy(lightNow);
    side.color.copy(lightNow);
    renderer.render(scene, camera);
    const p = print(el, w, h, BLEED, k, turning);
    if (l.drag === l.dragTo) keep(el, p);
    return p;
  }

  /**
   * Metatron and the menu solids never stop turning, so on touch screens
   * they are drawn as plain lines, straight onto canvases of their own. iOS
   * can hand back an empty picture when the 3D canvas is copied every frame,
   * and they would blink.
   */
  const wires = new Map<HTMLElement, HTMLCanvasElement>();
  const inked = new Map<string, HTMLCanvasElement>();
  const vec = new THREE.Vector3();
  function inkDot(color: string) {
    let c = inked.get(color);
    if (!c) {
      c = document.createElement("canvas");
      c.width = c.height = 32;
      const g = c.getContext("2d")!;
      g.drawImage(dot, 0, 0);
      g.globalCompositeOperation = "source-in";
      g.fillStyle = color;
      g.fillRect(0, 0, 32, 32);
      inked.set(color, c);
    }
    return c;
  }
  function wire(
    el: HTMLElement,
    o: { r: number; turn: THREE.Euler; pts: THREE.Vector3[]; ends: (readonly [number, number])[]; color: string; line: number; dots: number; dotPx: number },
  ) {
    let c = wires.get(el);
    if (!c) {
      c = document.createElement("canvas");
      c.className = "s-print";
      c.style.inset = `${-BLEED * 100}%`;
      el.append(c);
      wires.set(el, c);
    }
    const pr = renderer.getPixelRatio();
    const w = el.offsetWidth * (1 + BLEED * 2);
    const h = el.offsetHeight * (1 + BLEED * 2);
    const cw = Math.round(w * pr);
    const ch = Math.round(h * pr);
    if (c.width !== cw || c.height !== ch) {
      c.width = cw;
      c.height = ch;
    }
    const far = (DIST * H) / (HALF_H * 2); // the camera's distance, in CSS pixels
    const at = o.pts.map((p) => {
      vec.copy(p).applyEuler(o.turn).multiplyScalar(o.r);
      const k = far / (far - vec.z);
      return [w / 2 + vec.x * k, h / 2 - vec.y * k, k];
    });
    const g = c.getContext("2d")!;
    g.setTransform(pr, 0, 0, pr, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = "lighter";
    g.strokeStyle = o.color;
    g.lineWidth = 1 / pr;
    g.globalAlpha = o.line;
    // one stroke per line, so crossings add up as light does
    for (const [a, b] of o.ends) {
      g.beginPath();
      g.moveTo(at[a][0], at[a][1]);
      g.lineTo(at[b][0], at[b][1]);
      g.stroke();
    }
    g.globalAlpha = o.dots;
    const ink = inkDot(o.color);
    for (const [x, y, k] of at) {
      const d = o.dotPx * k;
      g.drawImage(ink, x - d / 2, y - d / 2, d, d);
    }
  }

  let halo: HTMLElement | null = null;
  const nodePairs = nodes.flatMap((_, i) => nodes.slice(i + 1).map((_, j) => [i, i + 1 + j] as const));
  function wireMetatron(stage: HTMLElement, dt: number) {
    if (!halo) {
      halo = document.createElement("span");
      halo.className = "s-halo";
    }
    if (halo.parentElement !== stage) stage.prepend(halo);
    metatron.rotation.x = 0.35;
    metatron.rotation.y += reduced ? 0 : dt * 0.12;
    wire(halo, {
      r: Math.min(stage.offsetWidth * 0.46, stage.offsetHeight * 0.52),
      turn: metatron.rotation, pts: nodes, ends: nodePairs, color: "#e9c877",
      line: 0.26, dots: 0.5, dotPx: (0.42 * H * 0.5) / (DIST + 8),
    });
  }

  const solidPts = SOLIDS.map((d) => d.vertices.map((v) => new THREE.Vector3(...v)));
  const solidInk = `#${new THREE.Color("#e9c877").lerp(new THREE.Color("#fff"), 0.45).getHexString()}`;
  function wireSolids(els: HTMLElement[], dt: number) {
    spin += reduced ? 0 : dt;
    els.forEach((el) => {
      const i = Number(el.dataset.solid);
      const turn = solids[i].g.rotation;
      turn.set(0.45 + i * 0.13 + spin * 0.1, i * 1.1 + spin * 0.35, 0);
      wire(el, {
        r: (el.offsetWidth / 2) * 0.88, turn, pts: solidPts[i], ends: SOLIDS[i].edges as [number, number][],
        color: solidInk, line: 0.62, dots: 0.75, dotPx: (0.14 * H * 0.5) / DIST,
      });
    });
  }

  // the phone took the graphics memory back: draw everything again
  const onRestored = () => {
    if (!still) return;
    round++;
    stillDust = true;
    invalidate();
  };

  function stillFrame(now: number) {
    if (renderer.getContext().isContextLost()) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    const scrolling = now - scrolledAt < 160;
    let again = false;
    let drew = false;
    prints.forEach((p, el) => {
      if (el.isConnected) return;
      dropImage(p);
      prints.delete(el);
    });

    // one set a frame, nearest first; while the page moves only what is
    // about to be seen and has never been drawn
    const due: { el: HTMLElement; w: number; h: number; far: number }[] = [];
    document.querySelectorAll<HTMLElement>("[data-set]").forEach((el) => {
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      if (w < 2 || h < 2) return;
      const p = prints.get(el);
      const l = live.get(idOf(el));
      const turning = !!l && Math.abs(l.dragTo - l.drag) > 0.001;
      if (p && !turning && p.round === round && Math.abs(p.w - w) < 2 && Math.abs(p.h - h) < 2) return;
      const r = el.getBoundingClientRect();
      const far = Math.max(0, r.top - H, -r.bottom);
      if (scrolling && !turning && (p || far > H * 0.5)) return;
      due.push({ el, w, h, far: turning ? -1 : far });
    });
    due.sort((a, b) => a.far - b.far);
    if (due.length) {
      const { el, w, h } = due[0];
      const l = summon(el);
      const turning = l.drag !== l.dragTo;
      l.drag += (l.dragTo - l.drag) * (1 - Math.exp(-dt * 14));
      if (Math.abs(l.dragTo - l.drag) <= 0.001) l.drag = l.dragTo;
      const p = printSet(el, w, h, turning);
      drew = true;
      again = due.length > 1 || p.round !== round || l.drag !== l.dragTo;
    }

    // the menu solids and Metatron keep turning from half a screen away, so
    // they are already there when they scroll in, and wait for nothing else
    const near = (r: DOMRect) => r.bottom > -H / 2 && r.top < H * 1.5;
    const marks = [...document.querySelectorAll<HTMLElement>("[data-solid]")].filter((el) => el.offsetWidth > 1);
    if (marks.length && !flight && near(marks[0].getBoundingClientRect())) {
      wireSolids(marks, dt);
      if (!reduced) again = true;
    }
    const stage = document.querySelector<HTMLElement>("#top [data-set]");
    if (stage && stage.offsetWidth > 1 && !flight && near(stage.getBoundingClientRect())) {
      wireMetatron(stage, dt);
      if (!reduced) again = true;
    }

    // the screen-wide canvas itself holds the dust, and the flight between
    // sections; the page never shows the drawings made on it above
    if (drew || flight || stillDust) {
      if (stillDust) {
        // draw a solid and its dust once, unseen, or the first tap on the
        // menu would stall while the phone prepares them
        solids.forEach((s) => (s.g.visible = true));
        burst.visible = true;
        renderer.render(scene, camera);
      }
      stillDust = false;
      hideAll();
      dust.visible = true;
      lightNow.set("#e9c877");
      dustMat.color.copy(lightNow).lerp(new THREE.Color("#fff"), 0.35);
      if (flight) {
        burst.visible = flight.broke;
        flyOn(dt, lightNow.clone().lerp(new THREE.Color("#fff"), 0.45));
        again = true;
      }
      renderer.render(scene, camera);
    }
    if (again && !raf) raf = requestAnimationFrame(frame);
  }
  let stillDust = true;

  const onScroll = () => {
    if (still) {
      scrolledAt = performance.now();
      clearTimeout(wake);
      wake = window.setTimeout(invalidate, 180);
    }
    invalidate();
  };

  function frame(now: number) {
    raf = 0;
    // every frame is drawn, on phones too: skipping any made iPads flicker
    if (stale) {
      fitCanvas();
      round++;
      stillDust = true;
    }
    if (still) return stillFrame(now);
    // generous cap: on a slow device the props must still arrive on time
    const dt = Math.min(0.3, Math.max(0.001, (now - last) / 1000));
    last = now;
    clock += dt;
    let moving = !reduced;
    let nearest = Infinity;
    const shown = new Set<Live>();
    const unit = (HALF_H * 2) / H; // world units per CSS pixel

    document.querySelectorAll<HTMLElement>("[data-set]").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.bottom < -H * 0.35 || r.top > H * 1.35) return;
      const l = summon(el);
      shown.add(l);

      const fit = fitOf(el);
      const s = Math.min(r.width / l.prop.w, r.height / l.prop.h) * fit * unit;
      const cy = r.top + r.height / 2;
      l.turn.position.set((r.left + r.width / 2 - W / 2) * unit, (H / 2 - cy) * unit - l.prop.h * (l.prop.base ?? 0.34) * s, 0);
      l.turn.scale.setScalar(s);

      const off = Math.abs(cy / H - 0.5);
      if (off < nearest) {
        nearest = off;
        lightGoal.set(l.prop.glow);
      }

      // how far it has come in, and how far through the screen it is
      const goal = reduced ? 1 : clamp((1.02 - cy / H) / 0.28);
      const travel = reduced ? 0 : cy / H - 0.5;
      // opened once, it stays open: scrolling back should not undo the work
      l.open += (Math.max(goal, l.open) - l.open) * (reduced ? 1 : 1 - Math.exp(-dt * 3.2));
      l.drag += (l.dragTo - l.drag) * (1 - Math.exp(-dt * 10));
      if (goal - l.open > 0.002 || Math.abs(l.dragTo - l.drag) > 0.001) moving = true;
      l.turn.rotation.set(PITCH, l.prop.yaw + travel * 0.55 + l.drag + (reduced ? 0 : Math.sin(clock * 0.5) * 0.05), 0);
      l.prop.pose(l.open);
    });

    lightNow.lerp(lightGoal, reduced ? 1 : 1 - Math.exp(-dt * 4));
    back.color.copy(lightNow);
    side.color.copy(lightNow);
    dustMat.color.copy(lightNow).lerp(new THREE.Color("#fff"), 0.35);
    const dy = (window.scrollY - lastScroll) * unit;
    lastScroll = window.scrollY;
    for (let i = 0; i < N; i++) {
      // near dust rides with the page, far dust lags: depth on scroll
      const z = dustPos[i * 3 + 2];
      let y = dustPos[i * 3 + 1] + dy * (0.35 + (z + 6) * 0.05) + dt * 0.12;
      if (y > 7) y = -7 + ((y - 7) % 14);
      else if (y < -7) y = 7 - ((-7 - y) % 14);
      dustPos[i * 3 + 1] = y;
      dustPos[i * 3] += Math.sin(clock * 0.3 + i) * dt * 0.05;
    }
    dustGeo.attributes.position.needsUpdate = true;

    geometry(dt, unit);
    // the sets step out while a solid is on its way
    const away = !!flight && flight.t < BREAK;
    live.forEach((l) => (l.turn.visible = shown.has(l) && !away));
    renderer.render(scene, camera);
    if (moving) raf = requestAnimationFrame(frame);
  }

  /* ---------- turning a set by hand ---------- */
  let held: { l: Live; x: number; id: number } | null = null;
  const onDown = (e: PointerEvent) => {
    const el = (e.target as HTMLElement).closest?.<HTMLElement>("[data-set]");
    if (!el || e.button !== 0) return;
    held = { l: summon(el), x: e.clientX, id: e.pointerId };
  };
  const onMove = (e: PointerEvent) => {
    if (!held || e.pointerId !== held.id) return;
    held.l.dragTo += (e.clientX - held.x) * 0.009;
    held.x = e.clientX;
    invalidate();
  };
  const onUp = () => (held = null);

  window.addEventListener("wheel", hurry, { passive: true });
  document.addEventListener("pointerover", invalidate);
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("pointerdown", onDown);
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  canvas.addEventListener("webglcontextrestored", onRestored);
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  // fonts and images settling move the marks without a scroll or resize
  const bodyRo = new ResizeObserver(invalidate);
  bodyRo.observe(document.body);
  resize();

  return {
    refresh: invalidate,
    fly(i, r, onJump, onDone) {
      const unit = (HALF_H * 2) / H;
      const from = new THREE.Vector3((r.left + r.width / 2 - W / 2) * unit, (H / 2 - r.top - r.height / 2) * unit, 0);
      const s = (Math.min(r.width, r.height) / 2) * unit;
      flight = { i, t: 0, from, s, jumped: false, broke: false, onJump, onDone };
      burst.visible = false;
      invalidate();
    },
    dispose() {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      bodyRo.disconnect();
      window.removeEventListener("wheel", hurry);
      document.removeEventListener("pointerover", invalidate);
      window.removeEventListener("scroll", onScroll);
      clearTimeout(artTimer);
      clearTimeout(wake);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      prints.forEach((p) => {
        dropImage(p);
        p.c.remove();
      });
      wires.forEach((c) => c.remove());
      halo?.remove();
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      scene.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      cache.forEach((t) => t.dispose());
      env.dispose();
      renderer.dispose();
    },
  };
}
