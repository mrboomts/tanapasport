import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { profile } from "../data/portfolio";
import { MotionConfig } from "motion/react";
import { GrandCursor } from "../grand/GrandCursor";
import { SoundMenu } from "../hub/SoundMenu";
import { sound } from "../hub/sound";
import { CasePage } from "./CasePage";
import { Home } from "./Home";
import { bySlug, type Entry } from "./projects";
import type { StudioScene } from "./scene";

/** Section, label, and the solid that stands for it (an index into SOLIDS). */
export const NAV = [
  ["intro", "Intro", 3],
  ["experience", "Experience", 1],
  ["work", "Work", 0],
  ["certifications", "Certifications", 2],
  ["profile", "Profile", 4],
] as const;

/** Section names used by earlier versions of the site. */
const ALIAS: Record<string, string> = { index: "top", about: "profile" };

const hash = () => decodeURIComponent(location.hash.slice(1));

/**
 * Two views on one scroll: the home page, and a project's case study at
 * #<slug> (the address on the printed Choobini QR). Home stays mounted
 * while a case study is open, so Back returns to the exact spot.
 */
export function StudioApp() {
  const [entry, setEntry] = useState<Entry | null>(() => bySlug(hash()));
  const [menu, setMenu] = useState(false);
  const [has3d, setHas3d] = useState(false);
  const [flying, setFlying] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<StudioScene | null>(null);
  const homeY = useRef<number | null>(null);
  const inside = useRef(false);

  /* ---------- routing ---------- */
  const goTo = useCallback((id: string) => {
    const el = document.getElementById(ALIAS[id] ?? id);
    if (el) el.scrollIntoView();
    else window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    history.scrollRestoration = "manual";
    const sync = () => {
      const next = bySlug(hash());
      setEntry(next);
      if (!next) inside.current = false;
    };
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  useLayoutEffect(() => {
    document.title = entry
      ? `${entry.title} | Tanapas Suppamongkol`
      : "Tanapas Suppamongkol — UX/UI Design Portfolio";
    if (entry) window.scrollTo(0, 0);
    else if (homeY.current !== null) window.scrollTo(0, homeY.current);
    else if (hash()) goTo(hash());
    homeY.current = entry ? homeY.current : null;
    scene.current?.refresh();
  }, [entry, goTo]);

  const open = useCallback((slug: string) => {
    const next = bySlug(slug);
    if (!next) return;
    if (!inside.current) homeY.current = window.scrollY;
    // moving between projects replaces, so Back always means "home"
    if (inside.current) history.replaceState(null, "", `#${slug}`);
    else history.pushState(null, "", `#${slug}`);
    inside.current = true;
    setEntry(next);
  }, []);

  const close = useCallback(() => {
    sound.leave();
    if (inside.current) history.back();
    else {
      history.replaceState(null, "", location.pathname);
      setEntry(null);
    }
  }, []);

  /** Go to a section, from home or from inside a case study. */
  const visit = (id: string) => {
    homeY.current = null;
    history.pushState(null, "", id === "top" ? location.pathname : `#${id}`);
    if (entry) {
      inside.current = false;
      setEntry(null);
    } else goTo(id);
  };
  const section = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    setMenu(false);
    if (id === "top") sound.leave();
    visit(id);
  };

  /** Any menu link, solid or word: its solid carries you there. */
  const shape = (id: string, solid: number) => (e: React.MouseEvent<HTMLElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    const s = scene.current;
    if (!s || matchMedia("(prefers-reduced-motion: reduce)").matches) return section(id)(e);
    e.preventDefault();
    if (flying) return;
    const from = (e.currentTarget.querySelector("[data-solid]") ?? e.currentTarget).getBoundingClientRect();
    setMenu(false);
    setFlying(true);
    sound.enter(solid);
    let there = false;
    const arrive = () => {
      if (there) return;
      there = true;
      visit(id);
    };
    // frames can stall (a lost GPU, a tab sent to the back): the page must
    // still get there, and never stay dark
    const late = window.setTimeout(() => {
      arrive();
      setFlying(false);
    }, 1800);
    s.fly(solid, from, arrive, () => {
      clearTimeout(late);
      setFlying(false);
    });
  };

  /* ---------- the studio (its own chunk) ---------- */
  useEffect(() => {
    const probe = document.createElement("canvas");
    if (!probe.getContext("webgl2")) return;
    let gone = false;
    import("./scene")
      .then(({ createStudio }) => {
        if (gone || !canvas.current) return;
        scene.current = createStudio(canvas.current, {
          reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
          lite: matchMedia("(max-width: 767px), (pointer: coarse)").matches,
          still: matchMedia("(pointer: coarse)").matches,
        });
        setHas3d(true);
      })
      .catch(() => {
        /* the flat images stay */
      });
    return () => {
      gone = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  // on wide screens the solids are the menu while they are in view, so the
  // same five links in the bar wait until they have scrolled away
  const [shapesUp, setShapesUp] = useState(true);
  useEffect(() => {
    const el = document.querySelector(".s-shapes");
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setShapesUp(e.isIntersecting), { rootMargin: "-60px 0px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // looping animations rest while they are off screen: the walking figure
  // alone made the browser lay the whole page out again on every frame
  useEffect(() => {
    const io = new IntersectionObserver(
      (seen) => seen.forEach((e) => ((e.target as HTMLElement).dataset.idle = String(!e.isIntersecting))),
      { rootMargin: "80px 0px" },
    );
    document
      .querySelectorAll(".s-ticker, .g-journey, .g-mac-screen, .g-win-view, .g-phone-screen")
      .forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [entry]);

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu]);

  return (
    <div className="s-root" data-3d={has3d} data-flying={flying}>
      <a className="s-skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }}>
        Skip to content
      </a>

      <header className="s-nav" data-menu={menu} data-shapes={shapesUp}>
        <a className="s-nav-name" href="/" onClick={section("top")}>
          {profile.fullName}
        </a>
        <span className="s-role">
          {profile.role} — {profile.address}
        </span>
        <button
          type="button"
          className="s-nav-toggle"
          aria-expanded={menu}
          aria-controls="s-nav-links"
          onClick={() => setMenu((v) => !v)}
        >
          {menu ? "Close" : "Menu"}
        </button>
        <nav id="s-nav-links" className="s-nav-links" aria-label="Sections">
          {NAV.map(([id, label, solid], i) => (
            <a key={id} href={`#${id}`} onClick={shape(id, solid)}>
              <small>0{i + 1}</small> {label}
            </a>
          ))}
        </nav>
        <SoundMenu />
      </header>

      <canvas className="s-canvas" ref={canvas} aria-hidden />

      <GrandCursor ring={false} />

      <MotionConfig reducedMotion="user">
      <main id="main" tabIndex={-1}>
        <div hidden={!!entry}>
          <Home onOpen={open} onSection={section} onShape={shape} />
        </div>
        {entry ? <CasePage key={entry.slug} entry={entry} onClose={close} /> : null}
      </main>
      </MotionConfig>
    </div>
  );
}
