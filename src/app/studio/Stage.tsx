import { useRef } from "react";

/**
 * A mark on the studio floor. The scene puts the matching props here; the
 * image is what shows until it has, or where WebGL can't run. Dragging
 * turns the props, a plain click runs `onOpen`. Decorative to assistive
 * tech: the text beside it always carries a real link.
 */
export function Stage({
  set,
  src,
  fallback,
  onOpen,
}: {
  set: string;
  src?: string;
  fallback: string;
  onOpen?: () => void;
}) {
  const from = useRef<{ x: number; y: number } | null>(null);
  return (
    <div
      className="s-stage"
      data-set={set}
      data-src={src}
      data-open={onOpen ? true : undefined}
      aria-hidden
      onPointerDown={(e) => (from.current = { x: e.clientX, y: e.clientY })}
      onClick={(e) => {
        const f = from.current;
        if (onOpen && f && Math.hypot(e.clientX - f.x, e.clientY - f.y) < 6) onOpen();
      }}
    >
      <img src={fallback} alt="" draggable={false} />
    </div>
  );
}
