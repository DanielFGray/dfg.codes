/**
 * The home stack's sections, in page order. Each section has its own route: the route
 * decides which section the page starts at, and scrolling rewrites the URL to match.
 */
export const sections = [
  { id: "start", route: "/", label: "Start" },
  { id: "about", route: "/about", label: "About" },
  { id: "projects", route: "/projects", label: "Projects" },
  { id: "blog", route: "/blog", label: "Blog" },
  { id: "uses", route: "/uses", label: "Uses" },
] as const;

export type SectionRoute = (typeof sections)[number]["route"];
export type SectionId = (typeof sections)[number]["id"];

/** A content section's numeral, from its place in the page: About is 01. */
export const sectionNumeral = (id: SectionId): string =>
  String(sections.findIndex((s) => s.id === id)).padStart(2, "0");
