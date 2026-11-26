import { personMeta } from "#src/lib/person-meta.js";
import type { Route } from "./+types/about";

export const meta = (_args: Route.MetaArgs) =>
  personMeta({
    title: "About - Daniel F. Gray",
    description: "Software developer and music teacher based in Houston, Texas.",
    path: "/about",
  });

export default function About() {
  return null;
}
