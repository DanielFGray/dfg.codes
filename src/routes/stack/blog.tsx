import { personMeta } from "#src/lib/person-meta.js";
import type { Route } from "./+types/blog";

export const meta = (_args: Route.MetaArgs) =>
  personMeta({
    title: "Blog - Daniel F. Gray",
    description: "Writing on software development, and a few posts on music, by Daniel F. Gray.",
    path: "/blog",
  });

export default function Blog() {
  return null;
}
