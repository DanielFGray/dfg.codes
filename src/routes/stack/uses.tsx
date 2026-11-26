import { personMeta } from "#src/lib/person-meta.js";
import type { Route } from "./+types/uses";

export const meta = (_args: Route.MetaArgs) =>
  personMeta({
    title: "Uses - Daniel F. Gray",
    description: "The software, hardware and music gear Daniel F. Gray uses.",
    path: "/uses",
  });

export default function Uses() {
  return null;
}
