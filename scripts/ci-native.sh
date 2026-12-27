#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

cleanup() {
  local rc=$?
  make -s clean || true
  if [ "$rc" -ne 0 ]; then
    echo "[ci][FAIL] aborted with exit=$rc; build artifacts cleaned" >&2
  fi
}
trap cleanup EXIT

echo "[ci] build & run native-test with strict flags"
make native-test CFLAGS="-std=c11 -O3 -Wall -Wextra -Werror -Itests -Isrc"

echo "[ci] worker contract check"
rc=0
engine="uninitialized"
set +e
if command -v node >/dev/null 2>&1; then
  engine="node tests/check_worker_contract.mjs"
  node tests/check_worker_contract.mjs
  rc=$?
else
  engine="python3 fallback"
  echo "[ci][WARN] node not found; using inline Python contract fallback" >&2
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
  rc=$?
fi
set -e

if [ "$rc" -ne 0 ]; then
  {
    echo "[ci][FAIL] worker contract check failed (exit=$rc) via $engine"
    echo "[ci][HINT] expected 7 worker codes in web/wasm-worker.js and 2 host codes (WORKER_RUNTIME_ERROR, WORKER_TIMEOUT) in web/index.html"
  } >&2
  exit "$rc"
fi

echo "[ci] verify no build artifacts are tracked"
if git ls-files | grep -E '(^|/)(test_worker_native|a\.out)$|\.(o|so|a|out|wasm)$'; then
  echo "[ci][FAIL] tracked build artifact detected" >&2
  exit 1
fi

echo "[ci] ALL PASSED"
