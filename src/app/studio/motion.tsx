import { useEffect, useRef, useState, type ComponentProps } from "react";
import { motion, useInView } from "motion/react";

const EASE = [0.16, 1, 0.3, 1] as const;

/** The site's entrance: up and in, once, as it is scrolled to. `i` staggers. */
const rise = (i = 0, amount = 0.05) => ({
  initial: { opacity: 0, y: 26 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount },
  transition: { duration: 0.8, delay: i * 0.08, ease: EASE },
});

type P<T extends "div" | "li" | "figure"> = ComponentProps<(typeof motion)[T]> & { i?: number };
export const Rise = ({ i, ...p }: P<"div">) => <motion.div {...rise(i)} {...p} />;
export const RiseLi = ({ i, ...p }: P<"li">) => <motion.li {...rise(i)} {...p} />;
export const RiseFigure = ({ i, ...p }: P<"figure">) => <motion.figure {...rise(i)} {...p} />;

export function CountUp({ to, suffix = "" }: { to: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!inView) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setN(to);
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(Math.max((t - start) / 900, 0), 1);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, to]);
  return (
    <span ref={ref}>
      {n}
      {suffix}
    </span>
  );
}
