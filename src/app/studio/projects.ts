import { projectGroups, type Project } from "../data/portfolio";
import { projectDetails, projectSlug } from "../data/projectDetails";

export type Kind = "Work" | "Personal" | "Internship" | "Study";

export type Entry = Project & { kind: Kind; company?: string; slug: string };

const KIND: Record<string, Kind> = {
  "Work projects": "Work",
  "My personal projects": "Personal",
  "Internship projects": "Internship",
  "Study projects (Google)": "Study",
};

/** Every project in one list, client work first. */
export const entries: Entry[] = projectGroups
  .flatMap((g) => {
    const kind = KIND[g.label];
    const of = (company?: string) => (p: Project) => ({ ...p, kind, company, slug: projectSlug(p.title) });
    return [...(g.subGroups ?? []).flatMap((s) => s.items.map(of(s.company))), ...(g.items ?? []).map(of(g.company))];
  })
  .sort((a, b) => Number(b.kind === "Work") - Number(a.kind === "Work"));

export const bySlug = (slug: string) =>
  entries.find((e) => e.slug === slug && projectDetails[e.title]) ?? null;

/** The six that get a room of their own: which props, which colour. */
export const rooms: {
  title: string;
  name: string;
  client: string;
  line: string;
  set: string;
  tone: string;
}[] = [
  {
    title: "DMMS-PEA",
    name: "DMMS",
    client: "Provincial Electricity Authority",
    line: "People and companies who generate renewable power register, book a day to submit documents and check the status online, instead of calling to ask.",
    set: "pea",
    tone: "orchid",
  },
  {
    title: "Log Pose - One Bangkok",
    name: "Log Pose",
    client: "One Bangkok",
    line: "The back office that puts every shop and venue on the One Bangkok map, in three languages. It replaced a third-party subscription.",
    set: "logpose",
    tone: "marigold",
  },
  {
    title: "PDPA Manager - Amarin",
    name: "PDPA Manager",
    client: "Amarin Group",
    line: "Personal-data files, consents and expiry dates in one place, with files close to their retention date flagged.",
    set: "amarin",
    tone: "violet",
  },
  {
    title: "Dealer Vision",
    name: "Dealer Vision",
    client: "Hino, Nissan, Suzuki, Ford Thailand",
    line: "CRM, stock, service, spare parts and accounting for car dealerships, joined into one system.",
    set: "dealer",
    tone: "sky",
  },
  {
    title: "SAS Card game",
    name: "Soul and Spell",
    client: "My own game",
    line: "A trading card game you can play in the browser. I made the rules, the cards and every screen.",
    set: "sas",
    tone: "night",
  },
  {
    title: "Choobini",
    name: "Choobini",
    client: "My own characters",
    line: "Six nut friends in 3D chibi videos, made with AI tools, with a LINE sticker pack of their own.",
    set: "choobini",
    tone: "almond",
  },
];

export const roomOf = (title: string) => rooms.find((r) => r.title === title);
