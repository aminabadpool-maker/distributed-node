# Distributed Medical Computing Node

Experimental edge-compute prototype using C and WebAssembly for synthetic workload verification.

## Research & Safety Scope
- This repository is an engineering prototype for distributed compute primitives and **not** a clinical, diagnostic, or therapeutic system.
- Never upload patient records, PHI, or sensitive medical data into this repository or unverified browser workers.

## Structure
- `src/worker.c`: C compute kernel exporting `process_micro_task`.
- `web/index.html`: Browser harness that fetches and instantiates `./worker.wasm` with error reporting.
- `tests/test_worker.c`: Native C test harness (no Emscripten required).
- `Makefile`: Targets for `wasm`, `native-test`, and `clean`.

## Usage
```
make native-test   # Local verification without emcc
make wasm          # Requires Emscripten (emcc)
make clean
```
