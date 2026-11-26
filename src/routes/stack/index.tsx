import { personMeta } from "#src/lib/person-meta.js";
import type { Route } from "./+types/index";

export const meta = (_args: Route.MetaArgs) =>
  personMeta({
    title: "Daniel F. Gray",
    description: "Software developer and music teacher based in Houston, Texas.",
    path: "/",
  });

export default function Home() {
  return null;
}
