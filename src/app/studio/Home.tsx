import { useMemo, useState, type MouseEvent } from "react";
import { ArrowUpRight } from "lucide-react";
import { certRows } from "../data/certifications";
import { images } from "../data/images";
import { experience, hobbies, organisations, profile, skillGroups } from "../data/portfolio";
import { projectDetails, projectSlug } from "../data/projectDetails";
import portfolioQr from "../../imports/QrCode/portfolio-qr.png";
import { CopyMail } from "./CopyMail";
import { entries, rooms, type Kind } from "./projects";
import { SET_ART } from "./setArt";
import { SolidIcon } from "../hub/SolidIcon";
import { Stage } from "./Stage";
import { NAV } from "./StudioApp";

type Props = {
  onOpen: (slug: string) => void;
  onSection: (id: string) => (e: MouseEvent) => void;
  onShape: (id: string, solid: number) => (e: MouseEvent<HTMLElement>) => void;
};

const FILTERS: (Kind | "All")[] = ["All", "Work", "Personal", "Internship", "Study"];

const FALLBACK: Record<string, string> = {
  pea: SET_ART.pea,
  logpose: SET_ART.obMap,
  amarin: SET_ART.amarin,
  dealer: SET_ART.dealer,
  sas: SET_ART.sasCover,
  choobini: SET_ART.choobini,
};

/** Counted from the data itself, so they can't drift out of date. */
const UX_SINCE = 2022;
const figures: [string, string][] = [
  [`${new Date().getFullYear() - UX_SINCE}+`, "years in UX/UI"],
  [String(entries.length), "projects"],
  [
    String(
      experience.filter((e) => e.role.startsWith("UX/UI")).reduce((n, e) => n + (e.companies?.length ?? 1), 0),
    ),
    "companies as a designer",
  ],
  [String(certRows.length), "certificates"],
];

/** "Mar.2025 - Present" reads better with air and a proper dash. */
export const period = (p: string) => p.replace(/\./g, " ").replace(" - ", " – ").replace("Present", "now");

export function Home({ onOpen, onSection, onShape }: Props) {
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
        <nav className="s-shapes" aria-label="Sections, as shapes">
          {NAV.map(([id, label, solid]) => (
            <a key={id} href={`#${id}`} onClick={onShape(id, solid)}>
              <span data-solid={solid} aria-hidden>
                <SolidIcon solid={solid} />
              </span>
              {label}
            </a>
          ))}
        </nav>
        <Stage set="hero" fallback={SET_ART.pea} />
      </section>

      <section className="s-plain s-proof" aria-label="At a glance">
        <dl>
          {figures.map(([n, label]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{n}</dd>
            </div>
          ))}
        </dl>
        <div>
          <h2>My work has shipped for</h2>
          <ul>
            {organisations.map((o) => (
              <li key={o.name}>
                {o.name}
                {o.full ? <span> ({o.full})</span> : null}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div id="work">
        {rooms.map((r) => {
          const slug = projectSlug(r.title);
          const detail = projectDetails[r.title];
          const client = detail.study?.meta.find((m) => m.label === "Client")?.value;
          const type = entries.find((e) => e.title === r.title)?.type;
          return (
            <section key={r.title} className="s-room" data-tone={r.tone}>
              <Stage set={r.set} fallback={FALLBACK[r.set]} onOpen={() => onOpen(slug)} />
              <div className="s-room-copy">
                <h2>{detail.title}</h2>
                <p className="s-room-client">{client ?? type}</p>
                <p>{detail.study?.subtitle ?? detail.description}</p>
                <div className="s-row">
                  <a className="s-btn" {...link(slug)}>
                    View details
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
          <p className="s-lede">{profile.experienceIntro}</p>
        </div>
        <div className="s-career">
        <ol className="s-jobs">
          {experience.flatMap((e) => {
            const jobs = (e.companies ?? [{ name: e.company!, period: e.period! }]).map((c, i, all) => (
              <li key={e.role + c.name} data-field={/UX/.test(e.role) ? "design" : "bank"}>
                <span className="s-jobs-when">{period(c.period)}</span>
                <div>
                  <h3>{c.name}</h3>
                  <p className="s-jobs-role">{e.role}</p>
                  {i === 0 ? <p>{e.description}</p> : null}
                  {/* the skills belong to the role, so they close its run */}
                  {i === all.length - 1 ? <p>{e.skills.join(", ")}</p> : null}
                </div>
              </li>
            ));
            // the turn itself, between the bank and the first design job
            if (e.company === "Probatus")
              jobs.push(
                <li key="switch" data-field="study">
                  <span className="s-jobs-when">2021 – 2022</span>
                  <div>
                    <h3>The switch</h3>
                    <p className="s-jobs-role">Google UX certificate, nights and weekends</p>
                  </div>
                </li>,
              );
            return jobs;
          })}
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
              <dt>Born</dt>
              <dd>{profile.birthday}</dd>
            </div>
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
        <div className="s-qr">
          <img src={portfolioQr} alt="QR code for tanapasport.vercel.app" loading="lazy" decoding="async" />
          <p>
            Scan to open this portfolio on another device
            <a href="https://tanapasport.vercel.app">tanapasport.vercel.app</a>
          </p>
        </div>
      </footer>
    </>
  );
}
