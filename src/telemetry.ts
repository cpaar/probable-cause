/** Loaded with `node --import`. Without an endpoint, all telemetry calls do nothing. */
import { startNodeSdk } from "@opentelemetry/sdk-node";

if (process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT) {
  startNodeSdk({ resourceAttributes: { "service.name": "probable-cause" } });
}
