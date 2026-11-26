/**
 * The home stack's sections, in page order, and the site nav's links. Each section has its
 * own route: the route decides which section the page starts at, and scrolling rewrites the
 * URL to match. `covers` lists path prefixes outside the stack that belong to a section, so
 * its nav link shows as current there too: the article pages belong to Blog.
 */
export const sections = [
  { id: "start", route: "/", label: "Start" },
  { id: "about", route: "/about", label: "About" },
  { id: "projects", route: "/projects", label: "Projects" },
  { id: "blog", route: "/blog", label: "Blog", covers: ["/articles"] },
  { id: "uses", route: "/uses", label: "Uses" },
] as const;

export type Section = (typeof sections)[number];
export type SectionRoute = Section["route"];
export type SectionId = Section["id"];

/** Whether `pathname` is the section's own route or a page it covers. */
export const isCurrent = (
  section: { route: string; covers?: readonly string[] },
  pathname: string,
): boolean =>
  pathname === section.route ||
  (section.covers ?? []).some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

/** A content section's numeral, from its place in the page: About is 01. */
export const sectionNumeral = (id: SectionId): string =>
  String(sections.findIndex((s) => s.id === id)).padStart(2, "0");
