import type { MouseEvent } from "react";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { SOCIAL_BRAND } from "../components/socialBrand";
import { buildStudy, orderedActions, projectDetails, type Screenshot } from "../data/projectDetails";
import { period } from "./Home";
import { entries, roomOf, type Entry } from "./projects";
import { Stage } from "./Stage";

function Screen({ shot }: { shot: Screenshot }) {
  return (
    <figure className="s-shot" data-frame={shot.frame}>
      <a href={shot.src} target="_blank" rel="noopener noreferrer" aria-label={`Open full image: ${shot.caption || "project artwork"}`}>
        <img src={shot.src} alt={shot.caption} loading="lazy" decoding="async" />
      </a>
      {shot.caption ? (
        <figcaption>
          <h3>{shot.caption}</h3>
          {shot.note ? <p>{shot.note}</p> : null}
        </figcaption>
      ) : null}
    </figure>
  );
}

export function CasePage({
  entry,
  onOpen,
  onClose,
}: {
  entry: Entry;
  onOpen: (slug: string) => void;
  onClose: () => void;
}) {
  const detail = projectDetails[entry.title];
  const study = buildStudy(entry.title, detail);
  const room = roomOf(entry.title);
  const actions = orderedActions(detail.actions);
  const next = entries[(entries.indexOf(entry) + 1) % entries.length];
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
        <div className="s-room-copy">
          <button type="button" className="s-back" onClick={onClose}>
            <ArrowLeft size={18} aria-hidden /> All work
          </button>
          <h1>{room?.name ?? detail.title}</h1>
          <p>{study.subtitle ?? detail.description}</p>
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
        </div>
      </header>

      <div className="s-plain">
        <dl className="s-meta">
          {study.meta.map((m) => (
            <div key={m.label}>
              <dt>{m.label}</dt>
              <dd>{m.label === "Period" ? period(m.value) : m.value}</dd>
            </div>
          ))}
        </dl>

        {study.subtitle || detail.note || detail.noteRed ? (
          <div className="s-prose">
            {study.subtitle ? <p>{detail.description}</p> : null}
            {detail.note ? <p>{detail.note}</p> : null}
            {detail.noteRed ? <p className="s-warn">{detail.noteRed.replace(/^\*\s*/, "")}</p> : null}
          </div>
        ) : null}

        {study.problem ? (
          <section className="s-problem">
            <h2>What it fixed</h2>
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
            <h2>Follow along</h2>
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

      <a
        className="s-next"
        data-tone={roomOf(next.title)?.tone ?? "mist"}
        href={`#${next.slug}`}
        onClick={(e: MouseEvent) => {
          if (e.metaKey || e.ctrlKey) return;
          e.preventDefault();
          onOpen(next.slug);
        }}
      >
        <span>Next project</span>
        <strong>{roomOf(next.title)?.name ?? projectDetails[next.title].title}</strong>
      </a>
    </article>
  );
}
