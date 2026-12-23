# Proposed Rust API router

The first experiment should answer whether the Python request path adds measurable overhead. The current tests measure model and end-to-end latency. They do not isolate the cost of routing.

## First implementation

Keep the C++ and CUDA engine unchanged. Start a Rust service on a separate loopback port using Tokio, Axum and a streaming HTTP client. Forward requests to an existing Basalt router. Let Basalt continue to own model loading, GPU memory and NVMe offload. This first version measures the cost of adding a proxy. A direct engine integration would be a separate experiment.

1. Support authenticated model listing and chat completions. Preserve streaming events, tool calls, image payloads, cancellation and upstream error status.
2. Accept known aliases from configuration. Keep engine paths and backend credentials out of client requests. Reject unknown aliases before queueing.
3. Use a bounded queue for the single GPU. Drain active streams before a model switch. Share one pending load for requests targeting the same model. Set deadlines for queued work and cancel it when the client disconnects.
4. Check readiness after a load. If a load fails, return an actionable error and report the actual engine state. Keep unrelated services running.
5. Log request IDs, status and durations. Exclude messages, image bytes and authorization headers.

## Evaluation

Compare the existing API and proxy with identical inputs, client settings and server state. Separate cold loads, warm requests, alternating models and simultaneous streams. Measure queue time, time to first token, generation rate, process RSS and cancellation latency. Include interrupted streams, invalid aliases and a failed model load. Test the router against a mock backend before reserving the GPU.

PostgreSQL session storage is optional future work. Keep it disabled during the timing comparison. A Rust checkpoint converter would need independent byte-level and numerical verification against the existing converter. Conversion time does not affect a chat request once a pack has been built.
