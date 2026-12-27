# Distributed Medical Computing Node

Early proof-of-concept (PoC) for edge computing experiments using C and WebAssembly.

## Current Status
- `src/worker.c`: Contains a deterministic stub function (`process_micro_task`) annotated with `EMSCRIPTEN_KEEPALIVE`. Verified locally with a mocked `emscripten/emscripten.h` header under `-O3 -Wall -Wextra -Werror`.
- `Makefile`: Targets `web/worker.wasm` via Emscripten (`emcc`).
- `web/index.html`: Static placeholder UI; not yet wired to load `worker.wasm`.

## Build
Requires Emscripten (`emcc`):

make
