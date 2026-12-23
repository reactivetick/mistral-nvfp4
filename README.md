# Mistral NVFP4

Experimental Basalt patches for running Mistral 5 Nano Preview on a 12 GiB RTX 5070 with NVMe offload. The C++ and CUDA code handles expert weights, bulk prompt processing and single-token generation. The Python converter repacks the [sojufx NVFP4 checkpoint](https://huggingface.co/sojufx/NemoChonk-Nano-95B-A7B-Preview-NVFP4/tree/5d2bd225d8166ca954b4a6f949d3394c51673505).

Mistral ships routed experts in MXFP4. This project uses a community conversion to NVFP4. Keep the original Basalt binary for MXFP4 packs. No weights, binaries, credentials or deployment configuration are included.

## Which version to use

| Base | Patch set | Status |
|---|---|---|
| [v0.10.0](https://github.com/jesdga95/basalt/tree/v0.10.0) | [Four patches in order](patches/v0.10.0) | Recommended NVFP4 build with the SSD refill fix |
| [0d397c9](https://github.com/jesdga95/basalt/tree/0d397c951c5d9e95428524a67325bc233ba6c80b) | [Single-layer staging](patches/0d397c9/single-layer.patch) | Tested candidate |
| Same development commit | [Initial port](patches/0d397c9/initial.patch) | Historical comparison only. GPU staging exceeded available memory. |

The [earlier comparison](benchmarks/README.md) predates the reliability fix. Both historical development patches lack that fix. See [SSD validation](benchmarks/ssd-refill.md) for the current build.

## Build

Use a Linux build host with CUDA 13.0, CMake, Ninja and a compatible C++ compiler. Run the following from this repository. Choose a fresh destination for each build.

```bash
set -eu
git clone --branch v0.10.0 --depth 1 https://github.com/jesdga95/basalt.git engine
for name in basalt-nvfp4 prefill decode ssd-refill; do
  patch -d engine -p1 < "patches/v0.10.0/$name.patch"
done
```

For the development candidate, replace the clone and patch steps above with these commands.

```bash
set -eu
git clone https://github.com/jesdga95/basalt.git engine
git -C engine checkout --detach 0d397c951c5d9e95428524a67325bc233ba6c80b
patch -d engine -p1 < patches/0d397c9/single-layer.patch
```

Compile either patched tree for SM120.

```bash
cmake -S engine -B build -G Ninja -DCMAKE_BUILD_TYPE=Release \
  -DCMAKE_CUDA_ARCHITECTURES=120 -DBASALT_MODELS=mistral5 -DBUILD_TESTING=ON
ninja -C build -j4 basalt decode_check
```

On the patched v0.10.0 tree, run the CPU regression tests before using the GPU.

```bash
ninja -C build -j4 mistral5_experts_learn_test mistral5_vision_test
ctest --test-dir build -R 'mistral5_(experts_learn|vision)_test' --output-on-failure
```

## Pack and verify

The original conversion used Python 3.12, NumPy 2.5.5 and regex 2026.12.19 with the patched v0.10.0 converter. Set `WEIGHTS` to the downloaded checkpoint directory and `PACK` to a new output filename ending in `.basalt`. Review the model's license before downloading it.

```bash
python3 engine/tools/convert/convert.py --checkpoint "$WEIGHTS" --out "$PACK" --workers 4
python3 engine/tools/convert/convert.py --checkpoint "$WEIGHTS" --verify "$PACK" --workers 4
sha256sum "$PACK"
```

Both benchmarks used the existing verified pack. The checker assumes fixed offsets. Only run it on the exact pack below, on an idle GPU.

```bash
echo "6a504cd42cac915ee965a23107a34b0c08b3676a3dbf234c2d776b2411160047  $PACK" | sha256sum -c - && build/decode_check "$PACK"
```

Use the patched `engine/bin/basalt` only for this NVFP4 pack. Set `BASALT_M5_SINGLE_FP4=1` for that engine process to enable the experimental single-row CUDA kernel. The tests used the Basalt 0.10.0 Python API server for both engines.

## Pi command line

The [optional Pi extension](pi/basalt.ts) adds an interactive model picker, live router status and elapsed time per turn. Use Pi 1.10.0 with a configured `basalt` provider. Set `PI_BASALT_URL` to the provider's loopback URL ending in `/v1` and supply `BASALT_API_KEY` through your environment. Load the extension with `pi -e ./pi/basalt.ts`. The extension only sends discovery requests to a local 127.0.0.1 endpoint. Use a private forward for remote engines.

| In Pi | Action |
|---|---|
| `/basalt` | Choose a registered alias from the running server |
| `/basalt status` | Compare Pi's selected model with the model resident on the server |
| `/basalt mistral-nvfp4` | Select the alias for the next turn in this chat |
| `/resume` | Open Pi's saved session picker |

The router owns GPU switching. Changing the selection keeps the conversation in Pi. Check context limits before switching to a smaller model.

## Next experiment

The [Rust router design](docs/rust-router.md) describes how to measure API overhead and manage switching on a shared GPU. It is a proposal. The benchmarks here used Python for routing.

Upstream Basalt code is covered by its [MIT license](UPSTREAM-LICENSE). Model weights have separate terms.
