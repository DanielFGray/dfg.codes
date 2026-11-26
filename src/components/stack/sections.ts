/**
 * The home stack's sections, in page order, and the site nav's links. Each section has its
 * own route: the route decides which section the page starts at, and scrolling rewrites the
 * URL to match. Pages under a section's route belong to it: /blog/<slug> is Blog's.
 */
export const sections = [
  { id: "start", route: "/", label: "Start" },
  { id: "about", route: "/about", label: "About" },
  { id: "projects", route: "/projects", label: "Projects" },
  { id: "blog", route: "/blog", label: "Blog" },
  { id: "uses", route: "/uses", label: "Uses" },
] as const;

export type Section = (typeof sections)[number];
export type SectionRoute = Section["route"];
export type SectionId = Section["id"];

/** Whether `pathname` is the section's route or a page under it. Start owns only `/`. */
export const isCurrent = (section: Pick<Section, "route">, pathname: string): boolean =>
  pathname === section.route ||
  (section.route !== "/" && pathname.startsWith(`${section.route}/`));

/** A content section's numeral, from its place in the page: About is 01. */
export const sectionNumeral = (id: SectionId): string =>
  String(sections.findIndex((s) => s.id === id)).padStart(2, "0");
