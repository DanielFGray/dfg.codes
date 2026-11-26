import { Layer } from "effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Otlp from "effect/observability/Otlp";
import * as OtlpSerialization from "effect/observability/OtlpSerialization";

/** Exports Effect traces, logs, and metrics to the configured OTLP collector. */
export const OtlpLive = Otlp.layerFromConfig({
  resource: { serviceName: "dfg.codes" },
}).pipe(Layer.provide(OtlpSerialization.layerJson), Layer.provide(FetchHttpClient.layer));
