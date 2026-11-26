import { expect, type Locator, type Page } from "@playwright/test";

// The index filter's tag rows live in a RAC grid labelled by the "filter by:" label.
export const tagRow = (page: Page, tag: string) =>
  page.getByRole("grid", { name: "filter by:" }).getByRole("row", { name: tag });

// Pages are prerendered, and React attaches no event handlers to a server-rendered node
// until it hydrates that node, so a press before then does nothing. React stores a
// node's props under a `__reactProps$<random>` key when it hydrates or creates the node.
// The check re-resolves the locator on each poll: hydration can replace the node, and a
// handle taken before that swap never gets the key. Call it before the first
// interaction with a server-rendered element.
export async function waitForHydration(target: Locator) {
  await expect
    .poll(
      () =>
        target
          .first()
          .evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactProps$"))),
      { timeout: 10_000 },
    )
    .toBe(true);
}

export async function toggleTag(page: Page, tag: string) {
  const row = tagRow(page, tag);
  await waitForHydration(row);
  const before = page.url();
  await row.click();
  await page.waitForURL((url) => url.toString() !== before);
}
