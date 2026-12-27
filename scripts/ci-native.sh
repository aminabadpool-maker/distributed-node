#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

echo "[ci] clean before build"
make clean

echo "[ci] build & run native-test with strict flags"
make native-test CFLAGS="-O3 -Wall -Wextra -Werror -Itests -Isrc"

echo "[ci] worker contract check"
if command -v node >/dev/null 2>&1; then
  node tests/check_worker_contract.mjs
else
  python3 - <<'PY'
from pathlib import Path
worker_src = Path("web/wasm-worker.js").read_text(encoding="utf-8")
host_src = Path("web/index.html").read_text(encoding="utf-8")

worker_codes = [
    "INVALID_REQUEST",
    "INVALID_TASK_INPUT",
    "UNSUPPORTED_MESSAGE_TYPE",
    "WASM_FETCH_FAILED",
    "WASM_EXPORT_MISSING",
    "WASM_INIT_FAILED",
    "WASM_EXEC_ERROR",
]
host_codes = ["WORKER_RUNTIME_ERROR", "WORKER_TIMEOUT"]

missing_w = [c for c in worker_codes if c not in worker_src]
missing_h = [c for c in host_codes if c not in host_src]
if missing_w or missing_h:
    raise SystemExit(f"Contract mismatch: worker={missing_w} host={missing_h}")
print("worker & host contract static check passed")
PY
fi

echo "[ci] verify no build artifacts are tracked"
if git ls-files | grep -E '(^|/)(test_worker_native)$|\.(o|so|a|out|wasm)$'; then
  echo "Tracked build artifact detected" >&2
  exit 1
fi

echo "[ci] clean after test"
make clean
echo "[ci] ALL PASSED"
