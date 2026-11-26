import { personMeta } from "#src/lib/person-meta.js";
import type { Route } from "./+types/projects";

export const meta = (_args: Route.MetaArgs) =>
  personMeta({
    title: "Projects - Daniel F. Gray",
    description: "Things Daniel F. Gray has made, and where they are running.",
    path: "/projects",
  });

export default function Projects() {
  return null;
}
