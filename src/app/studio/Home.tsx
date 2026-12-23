import { useMemo, useState, type MouseEvent } from "react";
import { ArrowUpRight } from "lucide-react";
import { certRows } from "../data/certifications";
import { images } from "../data/images";
import { experience, hobbies, organisations, profile, skillGroups } from "../data/portfolio";
import { projectDetails, projectSlug } from "../data/projectDetails";
import portfolioQr from "../../imports/QrCode/portfolio-qr.png";
import { CopyMail } from "./CopyMail";
import { entries, rooms, type Entry } from "./projects";
import { SET_ART } from "./setArt";
import { SolidIcon } from "../hub/SolidIcon";
import { Stage } from "./Stage";
import { NAV } from "./StudioApp";

type Props = {
  onOpen: (slug: string) => void;
  onSection: (id: string) => (e: MouseEvent) => void;
  onShape: (id: string, solid: number) => (e: MouseEvent<HTMLElement>) => void;
};

const TABS: { label: string; kinds: Entry["kind"][] }[] = [
  { label: "Work and Internship", kinds: ["Work", "Internship"] },
  { label: "Personal and Study", kinds: ["Personal", "Study"] },
];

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
  [`${new Date().getFullYear() - UX_SINCE}+`, "Years in UX/UI"],
  [String(entries.length), "Projects"],
  [
    String(
      experience.filter((e) => e.role.startsWith("UX/UI")).reduce((n, e) => n + (e.companies?.length ?? 1), 0),
    ),
    "Companies",
  ],
  [String(certRows.length), "Certifications"],
];

export function Home({ onOpen, onSection, onShape }: Props) {
  const [tab, setTab] = useState(0);
  const shown = useMemo(() => entries.filter((e) => TABS[tab].kinds.includes(e.kind)), [tab]);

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
          <div>
            <p className="s-kicker">UX/UI Design Portfolio</p>
            <h1>{profile.fullName}</h1>
          </div>
          <div className="s-hero-side">
            <p>“{profile.nickname}” · Choose a shape to explore</p>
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

      <section id="intro" className="s-plain s-proof">
        <div className="s-hello">
          <h2>Hello, I’m {profile.nickname}</h2>
          <p>{profile.intro}</p>
        </div>
        <dl>
          {figures.map(([n, label]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{n}</dd>
            </div>
          ))}
        </dl>
        <div>
          <h3>Organisations my work has shipped for</h3>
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

      <section className="s-plain s-switch">
        <p className="s-kicker">The switch</p>
        <h2>From reading balance sheets to reading people</h2>
        <ol>
          <li>
            <span>2018 — 2021</span>
            Credit analyst &amp; relationship manager
          </li>
          <li>
            <span>2021 — 2022</span>
            Google UX certificate, nights and weekends
          </li>
          <li>
            <span>2022 — now</span>
            Designing products full time
          </li>
        </ol>
      </section>

      <section id="experience" className="s-plain">
        <div className="s-head">
          <h2>Experience</h2>
          <p className="s-lede">{profile.experienceIntro}</p>
          <a className="s-btn s-btn--line" href={profile.resumeUrl} target="_blank" rel="noopener noreferrer">
            View my resume
          </a>
        </div>
        <div className="s-career">
        <ol className="s-jobs">
          {experience.flatMap((e) => {
            const jobs = (e.companies ?? [{ name: e.company!, period: e.period! }]).map((c, i, all) => (
              <li key={e.role + c.name} data-field={/UX/.test(e.role) ? "design" : "bank"}>
                <span className="s-jobs-when">{c.period}</span>
                <div>
                  <h3>{c.name}</h3>
                  <p className="s-jobs-role">{e.role}</p>
                  {i === 0 ? <p>{e.description}</p> : null}
                  {/* the skills belong to the role, so they close its run */}
                  {i === all.length - 1 ? <p>{e.skills.join(", ")}</p> : null}
                </div>
              </li>
            ));
            return jobs;
          })}
        </ol>
        <Stage set="career" fallback={images.profileFace} />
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
          <h2>Selected work</h2>
          <div className="s-filters" role="group" aria-label="Show">
            {TABS.map((t, i) => (
              <button key={t.label} type="button" aria-pressed={tab === i} onClick={() => setTab(i)}>
                {t.label}
              </button>
            ))}
          </div>
          <p className="s-lede">
            An index of what I have designed. Open any line for prototypes, design systems and case studies.
          </p>
        </div>
        <ul className="s-index">
          {shown.map((e) => (
            <li key={e.title}>
              <a {...link(e.slug)}>
                <img src={images.projects[e.title]} alt="" loading="lazy" decoding="async" />
                <span className="s-index-name">{e.title}</span>
                <span className="s-index-type">{e.type}</span>
                <span className="s-index-at">{e.company ?? e.group}</span>
                <span className="s-index-when">{e.period}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section id="certifications" className="s-plain">
        <div className="s-head">
          <h2>Certifications</h2>
          <p className="s-lede">
            UX/UI design, front-end development and digital marketing programmes — each one verifiable at source.
          </p>
        </div>
        <Stage set="certs" fallback={SET_ART.certs[1]} />
        <ul className="s-certs">
          {certRows.map((c) => (
              <li key={c.title}>
                <h3>{c.title}</h3>
                <p>
                  {c.issuer} / {c.issued.replace("Issued: ", "")}
                </p>
                <div className="s-links">
                  {c.images.flatMap((d, i) =>
                    d.actions.map((a) => (
                      <a key={i + a.label} href={a.href} target="_blank" rel="noopener noreferrer">
                        {a.label}
                        {c.images.length > 1 ? ` ${i + 1}` : ""}
                        <span className="s-sr"> {c.title}, opens in a new tab</span>
                        <ArrowUpRight size={15} aria-hidden />
                      </a>
                    )),
                  )}
                </div>
              </li>
          ))}
        </ul>
      </section>

      <section id="profile" className="s-plain s-about">
        <img src={images.aboutPhoto} alt="Boom sitting in a garden, smiling" loading="lazy" decoding="async" />
        <div>
          <h2>Profile</h2>
          {profile.about.split("\n\n").map((p) => (
            <p key={p.slice(0, 20)}>{p}</p>
          ))}
          <dl className="s-facts">
            <div>
              <dt>Name</dt>
              <dd>{profile.fullName}</dd>
            </div>
            <div>
              <dt>Nickname</dt>
              <dd>{profile.nickname}</dd>
            </div>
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
              <dd>{profile.languages.map((l) => `${l.name} (${l.level})`).join(" / ")}</dd>
            </div>
          </dl>
          <h3>What I can do</h3>
          <p>Tools and methods I reach for, grouped so you can scan them.</p>
          <dl className="s-facts">
            {skillGroups.map((g) => (
              <div key={g.label}>
                <dt>{g.label}</dt>
                <dd>{g.items.join(", ")}</dd>
              </div>
            ))}
          </dl>
          <h3>Off-hours</h3>
          <p>What I read, watch, cook, play and wonder about.</p>
          <p className="s-hobbies">{hobbies.map((h) => h.name).join(", ")}</p>
        </div>
      </section>

      <footer id="contact" className="s-contact">
        <Stage set="hero" fallback={SET_ART.obMap} />
        <h2>Open to new work</h2>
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
            This site
            <a href="https://tanapasport.vercel.app">tanapasport.vercel.app</a>
          </p>
        </div>
      </footer>
    </>
  );
}
