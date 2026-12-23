import { useState } from "react";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { SOCIAL_BRAND } from "../components/socialBrand";
import { buildStudy, orderedActions, projectDetails, type Screenshot } from "../data/projectDetails";
import { roomOf, type Entry } from "./projects";
import { Rise, RiseFigure } from "./motion";
import { Stage } from "./Stage";

function Screen({ shot }: { shot: Screenshot }) {
  // a capture taller than its frame travels up and down inside it, so all of
  // it is seen; anything that already fits is simply shown whole
  const [pans, setPans] = useState(false);
  const frame = shot.frame === "phone" ? 19.5 / 9 : 10 / 16;
  return (
    <RiseFigure className="s-shot" data-frame={shot.frame} data-pans={pans}>
      <a href={shot.src} target="_blank" rel="noopener noreferrer" aria-label={`Open full image: ${shot.caption || "project artwork"}`}>
        <img
          src={shot.src}
          alt={shot.caption}
          loading="lazy"
          decoding="async"
          onLoad={(e) => {
            const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
            setPans(!!shot.frame && shot.frame !== "plain" && h / w > frame * 1.04);
          }}
        />
      </a>
      {shot.caption ? (
        <figcaption>
          <h3>{shot.caption}</h3>
          {shot.note ? <p>{shot.note}</p> : null}
        </figcaption>
      ) : null}
    </RiseFigure>
  );
}

export function CasePage({
  entry,
  onClose,
}: {
  entry: Entry;
  onClose: () => void;
}) {
  const detail = projectDetails[entry.title];
  const study = buildStudy(entry.title, detail);
  const room = roomOf(entry.title);
  const actions = orderedActions(detail.actions);
  const set = room?.set ?? (entry.title === "H-Meter" ? "hmeter" : "cover");
  const poster = study.layout === "poster";

  // screens arrive in runs; a new `group` starts a new titled run
  const runs: { title?: string; shots: Screenshot[] }[] = [];
  study.screens.forEach((s) => {
    const lastRun = runs[runs.length - 1];
    if (!lastRun || (s.group && s.group !== lastRun.title)) runs.push({ title: s.group, shots: [s] });
    else lastRun.shots.push(s);
  });

  return (
    <article className="s-case">
      <header className="s-room s-case-top" data-tone={room?.tone ?? "mist"}>
        <Stage set={set} src={set === "cover" ? detail.cover : undefined} fallback={detail.cover} />
        <Rise className="s-room-copy">
          <button type="button" className="s-back" aria-label="Back" onClick={onClose}>
            <ArrowLeft size={18} aria-hidden /> {poster ? "Project" : "Case study"}
          </button>
          <h1>{detail.title}</h1>
          {study.subtitle ? <p>{study.subtitle}</p> : null}
          {actions.length ? (
            <div className="s-row">
              {actions.map((a, i) => (
                <a
                  key={a.label}
                  className={i === 0 ? "s-btn" : "s-btn s-btn--line"}
                  href={a.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {a.label}
                </a>
              ))}
            </div>
          ) : null}
        </Rise>
      </header>

      <div className="s-plain">
        <dl className="s-meta">
          {study.meta.map((m) => (
            <div key={m.label}>
              <dt>{m.label}</dt>
              <dd>{m.value}</dd>
            </div>
          ))}
        </dl>

        {(
          <Rise className="s-prose">
            {poster ? null : <h2>Overview</h2>}
            <p>{detail.description}</p>
            {detail.note ? <p>{detail.note}</p> : null}
            {detail.noteRed ? <p className="s-warn">{detail.noteRed}</p> : null}
          </Rise>
        )}

        {study.highlights?.length ? (
          <section className="s-does">
            <h2>What it does</h2>
            <ul>
              {study.highlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          </section>
        ) : null}

        {study.socials?.length ? (
          <section className="s-does">
            <h2>Official socials</h2>
            <ul className="s-social">
              {study.socials.map((x) => (
                <li key={x.platform}>
                  <a href={x.href} target="_blank" rel="noopener noreferrer">
                    <span style={{ background: SOCIAL_BRAND[x.platform].bg }} aria-hidden>
                      {SOCIAL_BRAND[x.platform].icon}
                    </span>
                    {x.label}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {study.stickers ? (
          <a className="s-sticker" href={study.stickers.href} target="_blank" rel="noopener noreferrer">
            {study.stickers.thumb ? <img src={study.stickers.thumb} alt="" loading="lazy" /> : null}
            <span>
              <span>{study.stickers.sub}</span>
              <strong>{study.stickers.title}</strong>
              <span>{study.stickers.blurb}</span>
              <em>
                {study.stickers.cta} <ArrowUpRight size={16} aria-hidden />
              </em>
            </span>
          </a>
        ) : null}

        {study.problem ? (
          <section className="s-problem">
            <h2>The problem it solves</h2>
            <div>
              <h3>Before</h3>
              <p>{study.problem.before}</p>
            </div>
            <div>
              <h3>After</h3>
              <p>{study.problem.after}</p>
            </div>
          </section>
        ) : null}

        {!poster
          ? runs.map((run, i) => (
              <section key={i} className="s-shots" data-phones={run.shots.every((s) => s.frame === "phone")}>
                {run.title ? <h2>{run.title}</h2> : null}
                <div>
                  {run.shots.map((s) => (
                    <Screen key={s.src} shot={s} />
                  ))}
                </div>
              </section>
            ))
          : null}
      </div>
    </article>
  );
}
