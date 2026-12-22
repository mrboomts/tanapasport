import { useEffect, useRef, useState } from "react";
import { profile } from "../data/portfolio";

/** mailto: does nothing on a desktop with no mail app, so offer a copy too. */
export function CopyMail() {
  const [state, setState] = useState<"idle" | "ok" | "no">("idle");
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      setState("ok");
    } catch {
      setState("no");
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 2200);
  };
  return (
    <button type="button" className="s-btn s-btn--line" onClick={copy}>
      <span aria-live="polite">
        {state === "ok" ? "Email copied" : state === "no" ? "Select the address to copy" : "Copy email"}
      </span>
    </button>
  );
}
