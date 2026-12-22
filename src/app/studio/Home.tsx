import { useMemo, useState, type MouseEvent } from "react";
import { ArrowUpRight } from "lucide-react";
import { certRows } from "../data/certifications";
import { images } from "../data/images";
import { experience, hobbies, profile, skillGroups } from "../data/portfolio";
import { projectDetails, projectSlug } from "../data/projectDetails";
import { CopyMail } from "./CopyMail";
import { entries, rooms, type Kind } from "./projects";
import { SET_ART } from "./setArt";
import { Stage } from "./Stage";

type Props = { onOpen: (slug: string) => void; onSection: (id: string) => (e: MouseEvent) => void };

const FILTERS: (Kind | "All")[] = ["All", "Work", "Personal", "Internship", "Study"];

const FALLBACK: Record<string, string> = {
  pea: SET_ART.pea,
  logpose: SET_ART.obMap,
  amarin: SET_ART.amarin,
  dealer: SET_ART.dealer,
  sas: SET_ART.sasCover,
  choobini: SET_ART.choobini,
};

/** "Mar.2025 - Present" reads better with air and a proper dash. */
export const period = (p: string) => p.replace(/\./g, " ").replace(" - ", " – ").replace("Present", "now");

export function Home({ onOpen, onSection }: Props) {
  const [filter, setFilter] = useState<Kind | "All">("All");
  const shown = useMemo(() => entries.filter((e) => filter === "All" || e.kind === filter), [filter]);

  const link = (slug: string) => ({
    href: `#${slug}`,
    onClick: (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      onOpen(slug);
    },
  });

  return (
    <>
      <section id="top" className="s-hero">
        <div className="s-hero-copy">
          <h1>I design the software organisations run on.</h1>
          <div className="s-hero-side">
            <p>
              I’m Boom, a UX/UI designer in Thailand. Energy contracts, map back offices, dealer systems: tools with a
              lot of data in them. I spent five years in banking first.
            </p>
            <div className="s-row">
              <a className="s-btn" href="#work" onClick={onSection("work")}>
                See the work
              </a>
              <a className="s-btn s-btn--line" href={profile.resumeUrl} target="_blank" rel="noopener noreferrer">
                Resume
              </a>
            </div>
          </div>
        </div>
        <Stage set="hero" fallback={SET_ART.pea} />
      </section>

      <div id="work">
        {rooms.map((r) => {
          const slug = projectSlug(r.title);
          return (
            <section key={r.title} className="s-room" data-tone={r.tone}>
              <Stage set={r.set} fallback={FALLBACK[r.set]} onOpen={() => onOpen(slug)} />
              <div className="s-room-copy">
                <h2>{r.name}</h2>
                <p className="s-room-client">{r.client}</p>
                <p>{r.line}</p>
                <div className="s-row">
                  <a className="s-btn" {...link(slug)}>
                    {r.set === "choobini" ? "Meet Choobini" : "Read the case study"}
                  </a>
                  {r.set === "sas" ? (
                    <a className="s-btn s-btn--line" href="/sas" target="_blank" rel="noopener noreferrer">
                      Play the game
                    </a>
                  ) : null}
                </div>
              </div>
            </section>
          );
        })}
      </div>

      <section id="projects" className="s-plain">
        <div className="s-head">
          <h2>All projects</h2>
          <div className="s-filters" role="group" aria-label="Show">
            {FILTERS.map((f) => (
              <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {f}
              </button>
            ))}
          </div>
        </div>
        <ul className="s-index">
          {shown.map((e) => (
            <li key={e.title}>
              <a {...link(e.slug)}>
                <img src={images.projects[e.title]} alt="" loading="lazy" decoding="async" />
                <span className="s-index-name">{projectDetails[e.title]?.title ?? e.title}</span>
                <span className="s-index-type">{e.type}</span>
                <span className="s-index-at">{e.company ?? e.kind}</span>
                <span className="s-index-when">{period(e.period)}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section id="experience" className="s-plain">
        <div className="s-head">
          <h2>From credit analyst to designer</h2>
        </div>
        <div className="s-career">
        <ol className="s-jobs">
          {experience.flatMap((e) =>
            (e.companies ?? [{ name: e.company!, period: e.period! }]).map((c, i) => (
              <li key={e.role + c.name} data-field={/UX/.test(e.role) ? "design" : "bank"}>
                <span className="s-jobs-when">{period(c.period)}</span>
                <div>
                  <h3>{c.name}</h3>
                  <p className="s-jobs-role">{e.role}</p>
                  {i === 0 ? <p>{e.description}</p> : null}
                </div>
              </li>
            )),
          )}
        </ol>
        <Stage set="career" fallback={images.profileFace} />
        </div>
      </section>

      <section id="certifications" className="s-plain">
        <div className="s-head">
          <h2>Certificates</h2>
        </div>
        <Stage set="certs" fallback={SET_ART.certs[1]} />
        <ul className="s-certs">
          {certRows.map((c) => {
            const icdl = c.issuer === "Digital Marketing"; // stored the other way round
            return (
              <li key={c.title}>
                <h3>{icdl ? "Digital Marketing" : c.title}</h3>
                <p>
                  {icdl ? "ICDL Thailand and ICDL Asia" : c.issuer}, {period(c.issued.replace("Issued: ", ""))}
                </p>
                <div className="s-links">
                  {c.images.flatMap((d, i) =>
                    d.actions.map((a) => (
                      <a key={i + a.label} href={a.href} target="_blank" rel="noopener noreferrer">
                        {a.label}
                        {c.images.length > 1 ? ` ${i + 1}` : ""}
                        <span className="s-sr"> {icdl ? "Digital Marketing" : c.title}, opens in a new tab</span>
                        <ArrowUpRight size={15} aria-hidden />
                      </a>
                    )),
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section id="about" className="s-plain s-about">
        <img src={images.aboutPhoto} alt="Boom sitting in a garden, smiling" loading="lazy" decoding="async" />
        <div>
          <h2>About Boom</h2>
          {profile.about.split("\n\n").map((p) => (
            <p key={p.slice(0, 20)}>{p}</p>
          ))}
          <dl className="s-facts">
            <div>
              <dt>Based in</dt>
              <dd>{profile.address}</dd>
            </div>
            <div>
              <dt>Languages</dt>
              <dd>{profile.languages.map((l) => `${l.name} (${l.level.toLowerCase()})`).join(", ")}</dd>
            </div>
            {skillGroups.map((g) => (
              <div key={g.label}>
                <dt>{g.label}</dt>
                <dd>{g.items.join(", ")}</dd>
              </div>
            ))}
            <div>
              <dt>Off hours</dt>
              <dd>{hobbies.map((h) => h.name).join(", ")}</dd>
            </div>
          </dl>
        </div>
      </section>

      <footer id="contact" className="s-contact">
        <Stage set="hero" fallback={SET_ART.obMap} />
        <h2>Need a designer who reads the data first?</h2>
        <a className="s-mail" href={`mailto:${profile.email}`}>
          {profile.email}
        </a>
        <div className="s-row">
          <CopyMail />
          <a className="s-btn s-btn--line" href={`tel:${profile.phone}`}>
            {profile.phone}
          </a>
          <a className="s-btn s-btn--line" href={profile.linkedin.url} target="_blank" rel="noopener noreferrer">
            LinkedIn
          </a>
          <a className="s-btn s-btn--line" href={profile.resumeUrl} target="_blank" rel="noopener noreferrer">
            Resume
          </a>
        </div>
      </footer>
    </>
  );
}
