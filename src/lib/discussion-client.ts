import { FetchHttpClient } from "effect/http";
import { HttpApiClient } from "effect/http-api";
import { Effect } from "effect";
import { DiscussionApi } from "#src/services/discussion-api.js";

export const canQueryDiscussionApi = typeof window !== "undefined";

export const client = Effect.runSync(
  HttpApiClient.make(DiscussionApi, {
    baseUrl: canQueryDiscussionApi ? window.location.origin : undefined,
  }).pipe(Effect.provide(FetchHttpClient.layer)),
);
