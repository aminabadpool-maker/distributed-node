# Distributed Medical Computing Node

Experimental edge-compute prototype using C and WebAssembly for synthetic workload verification.

## Research & Safety Scope
- This repository is an engineering prototype for distributed compute primitives and **not** a clinical, diagnostic, or therapeutic system.
- **Synthetic data boundary:** Only synthetic inputs (such as deterministic `task_id` and `chunks` counts) are permitted. Never upload patient records, PHI, DICOM/imaging dumps, genetic identifiers, or sensitive medical data into this repository, test fixtures, or unverified browser workers.
- Native tests isolate Emscripten symbols via a mock header under `tests/emscripten/emscripten.h` so `src/worker.c` stays free of test-only macros.
- **Negative `chunks` behavior:** `src/worker.c` does not reject negative `chunks` and can collide across `task_id` values when `chunks < 0`; `tests/test_worker.c` asserts deterministic repetition for `-1`, `-10`, and `INT_MIN`, while `web/wasm-worker.js` rejects `chunks < 0` at the worker boundary.

## Compiler, Standard & Flags
- **Native verification:** C11-compatible `gcc` or `clang` (tested on Linux Mint and Android Termux `aarch64`).
- **Strict compile flags:** `-O3 -Wall -Wextra -Werror` (plus `-std=c11` when overriding `CFLAGS`, e.g., `CFLAGS="-std=c11 -O3 -Wall -Wextra -Werror"`).
- **WebAssembly target:** Emscripten (`emcc`) targeting standalone `wasm32` (`-O3 -s WASM=1 -s "EXPORTED_FUNCTIONS=['_process_micro_task']" --no-entry`). Exact `gcc`/`clang` and `emcc` versions are environment-dependent; check with `cc --version` and `emcc --version`.

## Structure
- `src/worker.c`: C compute kernel exporting `process_micro_task`.
- `web/index.html`: Browser harness that fetches and instantiates `./worker.wasm` with error reporting.
- `tests/emscripten/emscripten.h`: Minimal stub header for native test compilation without Emscripten.
- `tests/test_worker.c`: Native C determinism and regression harness.
- `build/`: Out-of-tree native build artifacts (gitignored).
- `Makefile`: Targets for `wasm`, `native-test`, and `clean`.

## Usage
```bash
make native-test                              # Local verification without emcc (outputs build/test_worker_native)
CFLAGS="-std=c11 -O3 -Wall -Wextra -Werror" make native-test
make wasm                                     # Requires Emscripten (emcc) -> web/worker.wasm
make clean                                    # Removes build/ and generated WASM artifacts
```

## Web Worker Contract, Errors & Timeout
- **Messages (`web/index.html` -> `web/wasm-worker.js`):**
  - `{ requestId, type: "init" }`: fetches and instantiates `./worker.wasm` (with streaming fallback to `arrayBuffer`) and verifies the `process_micro_task` export.
  - `{ requestId, type: "run", taskId, chunks }`: validates integer inputs (`chunks >= 0` at the worker boundary) and executes `process_micro_task` off the main thread.
- **Responses:** `{ requestId, ok: true, ready: true }` for `init`, `{ requestId, ok: true, result }` for `run`, or `{ requestId, ok: false, error: { code, message, details } }`.
- **Structured error codes:** `INVALID_REQUEST`, `INVALID_TASK_INPUT`, `UNSUPPORTED_MESSAGE_TYPE`, `WASM_FETCH_FAILED`, `WASM_EXPORT_MISSING`, `WASM_INIT_FAILED`, `WASM_EXEC_ERROR`, `WORKER_RUNTIME_ERROR`, `WORKER_TIMEOUT`.
- **Timeout & recovery:** `web/index.html` enforces a per-request `timeoutMs` timer (default `5000 ms`, minimum `100 ms`). On timeout, it rejects the pending promise with `WORKER_TIMEOUT`, clears the stale entry, terminates the hung Worker, and spawns a fresh `Worker("./wasm-worker.js")`.
