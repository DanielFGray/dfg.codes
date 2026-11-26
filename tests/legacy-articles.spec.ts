import { expect, test } from "@playwright/test";

// Articles moved from /articles to /blog; the old addresses answer a permanent redirect
// that keeps the query string.
for (const [from, to] of [
  ["/articles", "/blog"],
  ["/articles/fp-compose", "/blog/fp-compose"],
  ["/articles?tag=fp&tag=ts", "/blog?tag=fp&tag=ts"],
]) {
  test(`${from} answers 301 to ${to}`, async ({ request }) => {
    const response = await request.get(from!, { maxRedirects: 0 });
    expect(response.status()).toBe(301);
    expect(response.headers()["location"]).toBe(to);
  });
}
