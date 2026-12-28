import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Framed } from "../components/CaseStudy";
import { SOCIAL_BRAND } from "../components/socialBrand";
import { buildStudy, orderedActions, projectDetails, type Screenshot } from "../data/projectDetails";
import { roomOf, type Entry } from "./projects";
import { Rise, RiseFigure } from "./motion";
import { Stage } from "./Stage";

/** A screen beside its caption, sides alternating, in the site's own device frames. */
function Screen({ shot, index }: { shot: Screenshot; index: number }) {
  return (
    <RiseFigure className="s-shot" data-side={index % 2 === 0 ? "left" : "right"} data-frame={shot.frame}>
      <div>
        <Framed src={shot.src} caption={shot.caption} frame={shot.frame} />
      </div>
      <figcaption>
        <span className="s-num">{String(index + 1).padStart(2, "0")}</span>
        <h3>{shot.caption}</h3>
        {shot.note ? <p>{shot.note}</p> : null}
      </figcaption>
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

  const pair = study.layout === "pair";
  const [hero, ...rest] = pair ? [undefined, ...study.screens] : study.screens;

  return (
    <article className="s-case">
      <header className="s-room s-case-top" data-tone={room?.tone ?? "mist"} data-blank={detail.cover ? undefined : true}>
        {detail.cover ? (
          <Stage set={set} src={set === "cover" ? detail.cover : undefined} fallback={detail.cover} />
        ) : null}
        <Rise className="s-room-copy">
          <button type="button" className="s-back" aria-label="Back to projects" onClick={onClose}>
            <ArrowLeft size={18} aria-hidden /> Projects
          </button>
          <p className="s-kicker">{poster ? "Project" : "Case study"}</p>
          <h1>{detail.title}</h1>
          {study.subtitle ? <p>{study.subtitle}</p> : null}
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

        {hero ? (
          <Rise className="s-shot-hero" data-frame={hero.frame}>
            <Framed src={hero.src} caption={hero.caption} frame={hero.frame} />
          </Rise>
        ) : null}

        {pair ? (
          <div className="s-pair">
            {study.screens.map((s) => (
              <figure key={s.src}>
                <Framed src={s.src} caption={s.caption} frame={s.frame} />
                {s.caption ? <figcaption>{s.caption}</figcaption> : null}
              </figure>
            ))}
          </div>
        ) : null}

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

        {!pair && !poster && rest.length ? (
          <section className="s-shots">
            {rest.map((shot, i) => (
              <div key={shot.src}>
                {shot.group && shot.group !== rest[i - 1]?.group ? <h2>{shot.group}</h2> : null}
                <Screen shot={shot} index={i} />
              </div>
            ))}
          </section>
        ) : null}

        {actions.length ? <div className="s-row s-end">
          {actions.map((a) => (
            <a
              key={a.label}
              className={a.variant === "primary" ? "s-btn" : "s-btn s-btn--line"}
              href={a.href}
              target="_blank"
              rel="noopener noreferrer"
            >
              {a.label}
            </a>
          ))}
        </div> : null}
        <button type="button" className="s-btn s-btn--line s-close" onClick={onClose}>
          Close
        </button>
      </div>
    </article>
  );
}
