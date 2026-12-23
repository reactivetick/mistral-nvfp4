# RTX 5070 comparison

December 22, 2026. Each experiment ran the baseline, candidate, candidate and baseline in that order. Each pass loaded a fresh engine using the same Basalt 0.10.0 Python server. The runs used NVFP4 expert weights, INT8 KV, 8,192 context, a 23 GiB resident budget, a 960 MiB VRAM reserve, dynamic vision, no speculation, temperature zero and low reasoning effort. The engine reported 24.3 GiB of expert weights on SSD.

## Results

The [first port](initial.jsonl) fell back to decode windows on both long prompts. The engine reported a 3,816 MiB shortfall. Average prompt processing rose from 16.90 to 23.25 seconds. The [revised port](single.jsonl) releases the GPU's decode copies and stages one layer at a time. Both revised runs used NVFP4 bulk prompt processing.

| Second experiment, two runs each | Baseline | Revised |
|---|---:|---:|
| Seven requests, seconds excluding load | 72.20 | 72.57 |
| Completion tokens per pass | 879 | 944 |
| Processing 1,326 prompt tokens, seconds | 17.00 | 16.85 |
| Long request with answer, seconds | 21.03 | 20.82 |
| Image request, seconds | 10.69 | 10.55 |
| Generation on the 144-token answer, tokens/s | 27.45 | 27.65 |
| Successful synthetic checks per pass | 6/6 | 6/6 |
| Interval cases per generated solution | 105/105 | 105/105 |

The revised runs took 73.515 and 71.632 seconds. One generated 458 tokens for the longer counting task, compared with 320–356 for the baseline. Differences in reasoning length, cache state and run order limit any speed claim. The tool request tested function selection and arguments only. The vision case used a synthetic blue circle and the text JADE 8429. The coding result covers one problem.

## Records

Each JSON line includes the pass index `i`, request index `j`, model output and measurements. The seven tasks in order were arithmetic, counting to 50, counting 100–199, a Python interval merger, a long prompt with a label and arithmetic, reading a generated image, and a mock lookup. The `wall`, `pp` and `ttft` fields are seconds. The `tps` field is the engine's generation rate. The coding task has a null `ok` value because it was evaluated separately.

Run `python3 -IB score.py` from this directory in an isolated test environment. The script checks the recorded file hashes before executing the reviewed Python answers on 105 cases each. It does not make network calls or start inference.

[Selected engine logs](timings.txt) include the GPU check against a CPU reference. Maximum relative L2 error for the single-row kernel was 0.94% or less on three inputs across ten sampled experts. This is a limited numerical check. Full-model parity, sustained concurrency and multi-GPU operation remain untested.

| Engine | SHA-256 |
|---|---|
| Baseline | `f64599aabacd7b833e409ce1e4fd01e6379f707197e9b9e947415e3288dae47c` |
| Initial port | `5d3606f4f11b6c32f85aad8d182d5492d0e985da4039970bab8cd2ec72ca988a` |
| Revised port | `29dc2551f0a3911441b7a0e47a29eada7c73aa5ec5cc1300a385b8298ed34e1d` |
