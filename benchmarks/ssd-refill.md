# SSD refill regression check

The [fourth patch](../patches/v0.10.0/ssd-refill.patch) adapts [upstream PR 3759](https://github.com/jesdga95/basalt/pull/3759), merged as [6122b6a](https://github.com/jesdga95/basalt/commit/6122b6a8d393ac185799477cdcd5b95efb4c00c9), to Basalt v0.10.0 with the three NVFP4 patches. The older engine already owns a merge event per layer and stores the choice log at a fixed stride. The backport uses those existing events and that stride.

On file-backed runs each refill waits until the layer's previous readers are finished. A final read must complete before queued copies can move to the GPU. Read and synchronization failures stop those copies and propagate to the caller. The CPU tests cover the ordering, failure paths, prompt boundary and memory-only case.

## December 23, 2026

The patch replayed cleanly on a copy of the three-patch source tree. All five files matched the compiled source. Both CTest targets in the [build instructions](../README.md) passed. The RTX 5070 checker compared ten experts on three inputs with the CPU reference. The largest single-row relative L2 error was 0.0093308.

The private test server used one 12 GiB RTX 5070, 23 GiB resident budget, 960 MiB VRAM reserve, 8,192 context, INT8 KV, dynamic vision, temperature zero and speculation disabled. There were 7,364 experts on SSD, or 24.3 GiB. The logs confirmed single-row NVFP4 generation and two-term NVFP4 prompt processing.

| Synthetic test | Result |
|---|---|
| Two independent eight-turn conversations, full chat history sent on each turn | 16/16 correct integer products |
| 1,326-token prompt with a label and arithmetic | Correct label and product |
| Generated text and a colored shape | Correct text, color and shape |
| Mock lookup tool | Expected name and code returned |
| Positive SSD hit rate | 19/19 requests |

No non-finite logits, repeated unknown tokens or failed reads were observed. This short run cannot rule out all concurrency failures. The checks used one active request at a time and did not exercise multi-GPU or speculative decoding. No speedup is claimed.

Engine SHA-256 is `6c2a0f3d0252ff7355bd82ea4e3f3d2c567f0681489529fa86e9d00ff8d11195`. Patch SHA-256 is `3126703131d06a707c07474122d3a949d97da6340b8d73b3bcfc882792f89a79`.
