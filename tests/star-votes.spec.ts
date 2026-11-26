import { expect, test, type Page } from "@playwright/test";

import { waitForHydration } from "./helpers";

// The star's vote coordination lives outside React, so it must keep running
// after the component unmounts. These tests stub the likes API and assert the
// write requests themselves: no two overlap, the last write carries the full
// count, and a write scheduled before navigation still lands.

type LikesTracker = {
  requestedVotes: number[];
  get likesGets(): number;
  pendingPosts: () => number;
  wasOverlapped: () => boolean;
};

function requestedVotesOf(body: unknown): number {
  if (typeof body === "object" && body !== null && "requested_votes" in body) {
    const votes = body.requested_votes;
    return typeof votes === "number" ? votes : 0;
  }
  return 0;
}

async function mockLikes(page: Page, delayMs = 400): Promise<LikesTracker> {
  const requestedVotes: number[] = [];
  let likesGets = 0;
  let activePosts = 0;
  let overlapped = false;

  await page.route("**/api/session", route =>
    route.fulfill({ json: { authAvailable: true, session: null } }),
  );
  await page.route("**/api/likes*", async route => {
    if (route.request().method() !== "POST") {
      likesGets++;
      await route.fulfill({ json: { total: 0, available: 10, max: 10 } });
      return;
    }
    const requested_votes = requestedVotesOf(route.request().postDataJSON());
    requestedVotes.push(requested_votes);
    activePosts++;
    if (activePosts > 1) overlapped = true;
    // Delay the response so clicks and navigation can land while it is pending.
    await new Promise(resolve => setTimeout(resolve, delayMs));
    activePosts--;
    await route.fulfill({
      json: { total: requested_votes, available: 10 - requested_votes, max: 10 },
    });
  });

  return {
    requestedVotes,
    get likesGets() {
      return likesGets;
    },
    pendingPosts: () => activePosts,
    wasOverlapped: () => overlapped,
  };
}

const star = (page: Page) => page.getByRole("button", { name: /stars/ });

test("rapid clicks never overlap and the last write carries the final count", async ({
  page,
}) => {
  // The first response is held for 3s, so the four clicks below all land while it is
  // pending even on a loaded machine; a shorter hold lets a middle write through.
  const likes = await mockLikes(page, 3000);
  await page.goto("/blog/vim-guide");
  await expect.poll(() => likes.likesGets).toBeGreaterThan(0);

  await waitForHydration(star(page));
  await star(page).click();
  // The debounce fires after 1s; wait for the first write to be in flight.
  await expect.poll(() => likes.requestedVotes.length, { timeout: 5000 }).toBe(1);

  // Four more clicks land while the first response is delayed.
  await star(page).click();
  await star(page).click();
  await star(page).click();
  await star(page).click();

  // The drain write carries the full count; nothing overlaps.
  await expect.poll(() => likes.requestedVotes.length, { timeout: 5000 }).toBe(2);
  await expect.poll(() => likes.pendingPosts()).toBe(0);

  expect(likes.wasOverlapped()).toBe(false);
  expect(likes.requestedVotes).toEqual([1, 5]);
});

test("a click navigated away from before the debounce is still sent", async ({ page }) => {
  const likes = await mockLikes(page);
  await page.goto("/blog/vim-guide");
  await expect.poll(() => likes.likesGets).toBeGreaterThan(0);

  await waitForHydration(star(page));
  await star(page).click();
  // Navigate away before the 1s debounce fires.
  await page.getByRole("link", { name: "Start" }).click();
  await expect(page).toHaveURL("/");

  // The controller's timer outlives the component.
  await expect.poll(() => likes.requestedVotes, { timeout: 5000 }).toEqual([1]);
});

test("a drain write is still sent when navigating before the response", async ({ page }) => {
  const likes = await mockLikes(page, 800);
  await page.goto("/blog/vim-guide");
  await expect.poll(() => likes.likesGets).toBeGreaterThan(0);

  await waitForHydration(star(page));
  await star(page).click();
  // Wait for the first write to start; its response is delayed 800ms.
  await expect.poll(() => likes.requestedVotes.length, { timeout: 5000 }).toBe(1);

  // Two more clicks while the first response is pending, then navigate away
  // before it arrives.
  await star(page).click();
  await star(page).click();
  await page.getByRole("link", { name: "Start" }).click();
  await expect(page).toHaveURL("/");

  // The drain write still lands, carrying the full count.
  await expect.poll(() => likes.requestedVotes, { timeout: 5000 }).toEqual([1, 3]);
});
