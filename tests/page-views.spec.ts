import { expect, test } from "@playwright/test";
import { Schema } from "effect";

import { waitForHydration } from "./helpers";

const PageViewRecord = Schema.Struct({
  path: Schema.String,
  previous_path: Schema.String,
  time_on_page_ms: Schema.Natural,
  visit_id: Schema.String,
  referrer_host: Schema.String,
});

test("route changes send the page left with its previous path and tab visit id", async ({ page }) => {
  const records: Array<Schema.Schema.Type<typeof PageViewRecord>> = [];
  await page.route("**/api/page-view", async (route) => {
    records.push(
      Schema.decodeUnknownSync(PageViewRecord)(JSON.parse(route.request().postData() ?? "{}")),
    );
    await route.fulfill({ status: 204 });
  });

  await page.goto("/blog");
  const articleLink = page.locator('#blog a[href^="/blog/"]').first();
  await waitForHydration(articleLink);
  await articleLink.click();
  await expect(page).toHaveURL(/\/blog\/[^/]+$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/blog$/);
  await expect.poll(() => records.length).toBe(2);

  const [blog, article] = records;
  expect(blog).toMatchObject({ path: "/blog", previous_path: "" });
  expect(blog?.time_on_page_ms).toEqual(expect.any(Number));
  expect(article?.path).toMatch(/^\/blog\//);
  expect(article?.previous_path).toBe("/blog");
  expect(article?.time_on_page_ms).toEqual(expect.any(Number));
  expect(article?.visit_id).toBe(blog?.visit_id);
});

test("global privacy control suppresses page view beacons", async ({ page }) => {
  let requests = 0;
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "globalPrivacyControl", { configurable: true, value: true });
  });
  await page.route("**/api/page-view", async (route) => {
    requests += 1;
    await route.fulfill({ status: 204 });
  });

  await page.goto("/blog");
  const articleLink = page.locator('#blog a[href^="/blog/"]').first();
  await waitForHydration(articleLink);
  await articleLink.click();
  await expect(page).toHaveURL(/\/blog\/[^/]+$/);
  await page.waitForTimeout(250);

  expect(requests).toBe(0);
});
