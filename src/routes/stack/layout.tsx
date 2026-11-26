import { Outlet } from "react-router";
import type { Route } from "./+types/layout";
import { Stack } from "#src/components/stack/Stack.js";
import { stackLoader } from "#src/lib/stack.server.js";

export const loader = stackLoader;

// stackLoader reads no request data, so section and filter navigation cannot change its result.
export function shouldRevalidate() {
  return false;
}

export default function StackLayout({ loaderData }: Route.ComponentProps) {
  return (
    <>
      <Stack data={loaderData} />
      <Outlet />
    </>
  );
}
