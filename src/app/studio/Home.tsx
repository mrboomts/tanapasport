import { useMemo, useState, type MouseEvent } from "react";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { certRows } from "../data/certifications";
import { images } from "../data/images";
import { experience, hobbies, organisations, profile, skillGroups } from "../data/portfolio";
import portfolioQr from "../../imports/QrCode/portfolio-qr.png";
import { CopyMail } from "./CopyMail";
import { entries, rooms, type Entry } from "./projects";
import { SET_ART } from "./setArt";
import { SolidIcon } from "../hub/SolidIcon";
import { sound } from "../hub/sound";
import { AnimatePresence, motion } from "motion/react";
import { logoBackdrop } from "../grand/GrandCredentials";
import { GrandJourney } from "../grand/GrandJourney";
import { CountUp, Rise, RiseLi } from "./motion";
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
const figures: [number, string, string?][] = [
  [new Date().getFullYear() - UX_SINCE, "Years in UX/UI", "+"],
  [entries.length, "Projects"],
  [
    experience.filter((e) => e.role.startsWith("UX/UI")).reduce((n, e) => n + (e.companies?.length ?? 1), 0),
    "Companies",
  ],
  [certRows.length, "Certifications"],
];

/** The section's number, as in the menu. */
const Num = ({ n }: { n: number }) => (
  <span className="s-num" aria-hidden>
    0{n}
  </span>
);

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
          <p className="s-role s-role--hero">
            {profile.role} — {profile.address}
          </p>
          <p className="s-kicker">UX/UI Design Portfolio</p>
          <h1>{profile.fullName}</h1>
          <p className="s-alias">“{profile.nickname}” · Choose a shape to explore</p>
        </div>
        <nav className="s-shapes" aria-label="Sections, as shapes">
          {NAV.map(([id, label, solid], i) => (
            <a key={id} href={`#${id}`} onClick={onShape(id, solid)} onMouseEnter={() => sound.hover(solid)}>
              <span data-solid={solid} aria-hidden>
                <SolidIcon solid={solid} />
              </span>
              <b>
                <small>0{i + 1}</small> {label}
              </b>
            </a>
          ))}
        </nav>
        <Stage set="hero" fallback={SET_ART.pea} />
      </section>

      <section id="intro" className="s-plain s-proof">
        <Rise className="s-hello">
          <h2>
            <Num n={1} /> Hello, I’m {profile.nickname}
          </h2>
          <div className="s-intro">
            <img src={images.profileFace} alt={profile.fullName} />
            <p>{profile.intro}</p>
          </div>
        </Rise>
        <div className="s-orgs">
          <h3>Organisations my work has shipped for</h3>
          <ul className="s-sr">
            {organisations.map((o) => (
              <li key={o.name}>{o.full ? `${o.name} (${o.full})` : o.name}</li>
            ))}
          </ul>
          <div className="s-ticker" aria-hidden>
            <div>
              {[0, 1].flatMap((copy) =>
                organisations.map((o) => (
                  <span key={copy + o.name}>
                    {o.name}
                    {o.full ? <em>({o.full})</em> : null}
                  </span>
                )),
              )}
            </div>
          </div>
        </div>
        <dl>
          {figures.map(([n, label, suffix], i) => (
            <Rise key={label} i={i}>
              <dt>{label}</dt>
              <dd>
                <CountUp to={n} suffix={suffix} />
              </dd>
            </Rise>
          ))}
        </dl>
      </section>

      <Rise className="s-plain s-switch">
        <GrandJourney />
      </Rise>

      <section id="experience" className="s-plain">
        <Rise className="s-head">
          <h2>
            <Num n={2} /> Experience
          </h2>
          <p className="s-lede">{profile.experienceIntro}</p>
          <a className="s-btn" href={profile.resumeUrl} target="_blank" rel="noopener noreferrer">
            View my resume <ArrowUpRight size={16} aria-hidden />
          </a>
        </Rise>
        <div className="s-career">
        <ol className="s-jobs">
          {experience.map((e) => (
            <RiseLi key={e.role + (e.company ?? "")} data-field={/UX/.test(e.role) ? "design" : "bank"}>
              <h3>{e.role}</h3>
              <ul>
                {(e.companies ?? [{ name: e.company!, period: e.period! }]).map((c) => (
                  <li key={c.name}>
                    <span>{c.name}</span>
                    <span className="s-jobs-when">{c.period}</span>
                  </li>
                ))}
              </ul>
              <p>{e.description}</p>
              <p>{e.skills.join(" / ")}</p>
            </RiseLi>
          ))}
        </ol>
        <Stage set="career" fallback={images.profileFace} />
        </div>
      </section>

      <section id="work" className="s-plain s-work-head">
        <Rise className="s-head">
          <h2>
            <Num n={3} /> Selected work
          </h2>
          <p className="s-lede">
            An index of what I have designed. Open any line for prototypes, design systems and case studies.
          </p>
        </Rise>
      </section>

      <div className="s-rooms">
        {rooms.map((r) => {
          const e = entries.find((x) => x.title === r.title)!;
          return (
            <section key={r.title} className="s-room" data-tone={r.tone}>
              <Stage set={r.set} fallback={FALLBACK[r.set]} onOpen={() => onOpen(e.slug)} />
              <Rise className="s-room-copy">
                <h3>
                  <a {...link(e.slug)}>
                    {e.title} <ArrowUpRight aria-hidden />
                  </a>
                </h3>
                <p className="s-room-client">{e.type}</p>
                <p>{e.period}</p>
              </Rise>
            </section>
          );
        })}
      </div>

      <section id="projects" className="s-plain">
        <Rise className="s-head">
          <div className="s-filters" role="group" aria-label="Show">
            {TABS.map((t, i) => (
              <button key={t.label} type="button" aria-pressed={tab === i} onClick={() => setTab(i)}>
                {tab === i ? <motion.span layoutId="s-tab-ink" className="s-tab-ink" /> : null}
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </Rise>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          >
        {[...new Set(shown.map((e) => e.group))].map((g) => (
          <div key={g} className="s-index-group">
            <h3>{g}</h3>
            {[...new Set(shown.filter((e) => e.group === g).map((e) => e.company))].map((co) => (
              <div key={co ?? g} className="s-index-co">
                {co ? <h4>{co}</h4> : null}
                <ul className="s-index">
                  {shown
                    .filter((e) => e.group === g && e.company === co)
                    .map((e) => (
                      <motion.li
                        key={e.title}
                        initial={{ opacity: 0, x: -12 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.5, delay: Math.min(shown.indexOf(e) * 0.035, 0.4), ease: [0.16, 1, 0.3, 1] }}
                      >
                        <a {...link(e.slug)}>
                          <span className="s-num" aria-hidden>
                            {String(shown.indexOf(e) + 1).padStart(2, "0")}
                          </span>
                          <span className="s-index-name">{e.title}</span>
                          <span className="s-index-type">{e.type}</span>
                          <span className="s-index-when">{e.period}</span>
                          {images.projects[e.title] ? (
                            <img src={images.projects[e.title]} alt="" loading="lazy" decoding="async" />
                          ) : (
                            <span className="s-index-blank" aria-hidden />
                          )}
                          <ArrowUpRight size={20} aria-hidden />
                        </a>
                      </motion.li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        ))}
          </motion.div>
        </AnimatePresence>
      </section>

      <section id="certifications" className="s-plain">
        <Rise className="s-head">
          <h2>
            <Num n={4} /> Certifications
          </h2>
          <p className="s-lede">
            UX/UI design, front-end development and digital marketing programmes — each one verifiable at source.
          </p>
        </Rise>
        <Stage set="certs" fallback={SET_ART.certs[1]} />
        <ul className="s-certs">
          {certRows.map((c, i) => (
              <RiseLi key={c.title} i={i}>
                {c.logo ? (
                  <span className="s-cert-mark" style={{ background: logoBackdrop(c.logo) }}>
                    <img src={c.logo.src} alt={c.issuer} loading="lazy" decoding="async" />
                  </span>
                ) : null}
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
              </RiseLi>
          ))}
        </ul>
      </section>

      <section id="profile" className="s-plain s-about">
        <Rise>
          <img src={images.aboutPhoto} alt="Boom sitting in a garden, smiling" loading="lazy" decoding="async" />
        </Rise>
        <Rise i={1}>
          <h2>
            <Num n={5} /> Profile
          </h2>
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
            <div>
              <dt>Mail</dt>
              <dd className="s-mailrow">
                <a href={`mailto:${profile.email}`}>{profile.email}</a>
                <CopyMail />
              </dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>
                <a href={`tel:${profile.phone}`}>{profile.phone}</a>
              </dd>
            </div>
            <div>
              <dt>LinkedIn</dt>
              <dd>
                <a href={profile.linkedin.url} target="_blank" rel="noopener noreferrer">
                  {profile.linkedin.label}
                </a>
              </dd>
            </div>
          </dl>
        </Rise>
        <Rise className="s-about-more">
          <h3>What I can do</h3>
          <p>Tools and methods I reach for, grouped so you can scan them.</p>
          <dl className="s-facts">
            {skillGroups.map((g) => (
              <div key={g.label}>
                <dt>{g.label}</dt>
                <dd>
                  <ul className="s-skills">
                    {g.items.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </dd>
              </div>
            ))}
          </dl>
        </Rise>
        <Rise className="s-about-more">
          <h3>Off-hours</h3>
          <p>What I read, watch, cook, play and wonder about.</p>
          <ul className="s-hobbies">
            {hobbies.map((h) => (
              <li key={h.name}>
                {images.hobbies[h.name] ? (
                  <img src={images.hobbies[h.name]} alt="" loading="lazy" decoding="async" />
                ) : (
                  <i aria-hidden>{h.emoji}</i>
                )}
                {h.name}
              </li>
            ))}
          </ul>
        </Rise>
      </section>

      <footer id="contact" className="s-contact">
        <Stage set="hero" fallback={SET_ART.obMap} />
        <Rise>
          <h2>Open to new work</h2>
        </Rise>
        <a className="s-mail" href={`mailto:${profile.email}`}>
          {profile.email}
        </a>
        <div className="s-row">
          <CopyMail />
        </div>
        <p className="s-else">Elsewhere</p>
        <div className="s-row">
          <a className="s-btn s-btn--line" href={profile.linkedin.url} target="_blank" rel="noopener noreferrer">
            LinkedIn
          </a>
          <a className="s-btn s-btn--line" href={`tel:${profile.phone}`}>
            {profile.phone}
          </a>
          <a className="s-btn s-btn--line" href={profile.resumeUrl} target="_blank" rel="noopener noreferrer">
            Resume
          </a>
        </div>
        <Rise className="s-qr">
          <img src={portfolioQr} alt="QR code for tanapasport.vercel.app" loading="lazy" decoding="async" />
          <p>
            This site
            <a href="https://tanapasport.vercel.app" target="_blank" rel="noopener noreferrer">tanapasport.vercel.app</a>
          </p>
        </Rise>
        <a className="s-totop" href="#top" onClick={onSection("top")}>
          <ArrowLeft size={18} aria-hidden /> Back to menu
        </a>
        <p className="s-fine">
          © {new Date().getFullYear()} {profile.fullName} — {profile.role}
        </p>
      </footer>
    </>
  );
}
