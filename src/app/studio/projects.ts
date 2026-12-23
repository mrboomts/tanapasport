import { projectGroups, type Project } from "../data/portfolio";
import { projectDetails, projectSlug } from "../data/projectDetails";

export type Kind = "Work" | "Personal" | "Internship" | "Study";

export type Entry = Project & { kind: Kind; company?: string; group: string; slug: string };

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
    const of = (company?: string) => (p: Project) => ({ ...p, kind, company, group: g.label, slug: projectSlug(p.title) });
    return [...(g.subGroups ?? []).flatMap((s) => s.items.map(of(s.company))), ...(g.items ?? []).map(of(g.company))];
  })
  .sort((a, b) => Number(b.kind === "Work") - Number(a.kind === "Work"));

export const bySlug = (slug: string) =>
  entries.find((e) => e.slug === slug && projectDetails[e.title]) ?? null;

/** The six that get a room of their own: which props, which colour. Their
 *  words are not written here; they come from the project data. */
export const rooms: { title: string; set: string; tone: string }[] = [
  { title: "DMMS-PEA", set: "pea", tone: "orchid" },
  { title: "Log Pose - One Bangkok", set: "logpose", tone: "marigold" },
  { title: "PDPA Manager - Amarin", set: "amarin", tone: "violet" },
  { title: "Dealer Vision", set: "dealer", tone: "sky" },
  { title: "SAS Card game", set: "sas", tone: "night" },
  { title: "Choobini", set: "choobini", tone: "almond" },
];

export const roomOf = (title: string) => rooms.find((r) => r.title === title);
