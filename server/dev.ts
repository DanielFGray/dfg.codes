import { NodeHttpPlatform, NodeHttpServer, NodeRuntime } from "@effect/platform-node";
// @effect-diagnostics-next-line nodeBuiltinImport:off -- NodeHttpServer.layerConfig takes a node:http server factory
import { createServer } from "node:http";
import { Config, Effect, Layer, Logger } from "effect";
import { HttpRouter } from "effect/http";

import { DatabaseLive } from "./db.js";
import { DiscussionServicesLive } from "./discussion/api.js";
import { DiscussionApiLive } from "./routes.js";
import { GitHubConfiguration } from "./discussion/auth.js";
import { OtlpLive } from "./tracing.js";

const runtimeLayer = Layer.mergeAll(
  Logger.layer([Logger.consolePretty()]),
  NodeHttpPlatform.layer,
  NodeHttpServer.layerConfig(
    createServer,
    Config.all({
      host: Config.withDefault(Config.String("DISCUSSION_API_HOST"), "127.0.0.1"),
      port: Config.withDefault(Config.Port("DISCUSSION_API_PORT"), 3001),
    }),
  ),
);

const serverLayer = HttpRouter.serve(DiscussionApiLive).pipe(
  Layer.provide(DiscussionServicesLive),
  Layer.provide(DatabaseLive),
  Layer.provide(GitHubConfiguration.layer),
  Layer.provideMerge(OtlpLive),
);

NodeRuntime.runMain(Layer.launch(serverLayer).pipe(Effect.provide(runtimeLayer)));
