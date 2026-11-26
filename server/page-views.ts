import { Effect, Schema } from "effect";
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http";
import { isbot } from "isbot";
import { browserFamily, deviceClass } from "#src/lib/user-agent.js";

const PageView = Schema.Struct({
  path: Schema.String.check(Schema.isMaxLength(512)),
  previous_path: Schema.String.check(Schema.isMaxLength(512)),
  time_on_page_ms: Schema.Natural,
  visit_id: Schema.String.check(Schema.isUUID()),
  referrer_host: Schema.String.check(Schema.isMaxLength(253)),
});

/** Accepts one page view and logs only its derived device and browser classes. */
const recordPageView = Effect.gen(function* () {
  const pageView = yield* HttpServerRequest.schemaBodyJson(PageView);
  const request = yield* HttpServerRequest.HttpServerRequest;
  const userAgent = request.headers["user-agent"] ?? "";

  if (!isbot(userAgent)) {
    yield* Effect.logInfo("Page view").pipe(
      Effect.annotateLogs({
        event: "page_view",
        path: pageView.path,
        previous_path: pageView.previous_path,
        time_on_page_ms: pageView.time_on_page_ms,
        visit_id: pageView.visit_id,
        referrer_host: pageView.referrer_host,
        device_class: deviceClass(userAgent),
        browser_family: browserFamily(userAgent),
      }),
    );
  }

  return HttpServerResponse.empty();
}).pipe(
  // Beacon payloads can be cut off when a tab closes, so invalid telemetry is discarded.
  Effect.orElseSucceed(() => HttpServerResponse.empty()),
);

export const PageViewsLive = HttpRouter.add("POST", "/api/page-view", recordPageView);
