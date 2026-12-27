let wasmInstance = null;
let wasmInitPromise = null;
const INT32_MIN = -(2 ** 31);
const INT32_MAX = 2 ** 31 - 1;
const MAX_SYNTHETIC_CHUNKS = 100000;

function makeError(code, message, details = null) {
  return { code, message, details };
}

function normalizeError(err, fallbackCode = "WASM_EXEC_ERROR") {
  if (err && typeof err === "object" && typeof err.code === "string") {
    return err;
  }
  return makeError(
    fallbackCode,
    err && err.message ? err.message : String(err),
    null
  );
}

async function ensureWasm() {
  if (wasmInstance) {
    return wasmInstance;
  }
  if (!wasmInitPromise) {
    wasmInitPromise = (async () => {
      const response = await fetch("./worker.wasm", { cache: "no-store" });
      if (!response.ok) {
        throw makeError(
          "WASM_FETCH_FAILED",
          "Failed to fetch ./worker.wasm",
          { status: response.status, statusText: response.statusText || "" }
        );
      }

      let instantiated;
      if (typeof WebAssembly.instantiateStreaming === "function") {
        try {
          instantiated = await WebAssembly.instantiateStreaming(response.clone(), {});
        } catch (_) {
          const bytes = await response.arrayBuffer();
          instantiated = await WebAssembly.instantiate(bytes, {});
        }
      } else {
        const bytes = await response.arrayBuffer();
        instantiated = await WebAssembly.instantiate(bytes, {});
      }

      const exportsObj = instantiated.instance
        ? instantiated.instance.exports
        : instantiated.exports;

      if (!exportsObj || typeof exportsObj.process_micro_task !== "function") {
        throw makeError(
          "WASM_EXPORT_MISSING",
          "WASM export process_micro_task is missing",
          { availableExports: exportsObj ? Object.keys(exportsObj) : [] }
        );
      }

      wasmInstance = exportsObj;
      return wasmInstance;
    })().catch((err) => {
      wasmInitPromise = null;
      throw normalizeError(err, "WASM_INIT_FAILED");
    });
  }
  return wasmInitPromise;
}

function validateRunPayload(taskId, chunks) {
  const issues = [];
  if (!Number.isInteger(taskId)) {
    issues.push({ field: "taskId", reason: "must_be_integer", received: taskId });
  } else if (taskId < INT32_MIN || taskId > INT32_MAX) {
    issues.push({ field: "taskId", reason: "must_be_int32", received: taskId });
  }
  if (!Number.isInteger(chunks)) {
    issues.push({ field: "chunks", reason: "must_be_integer", received: chunks });
  } else if (chunks < 0) {
    issues.push({ field: "chunks", reason: "must_be_non_negative", received: chunks });
  } else if (chunks > MAX_SYNTHETIC_CHUNKS) {
    issues.push({ field: "chunks", reason: "must_not_exceed_100000", received: chunks });
  }
  if (issues.length > 0) {
    throw makeError(
      "INVALID_TASK_INPUT",
      "Synthetic task parameters failed validation",
      { issues }
    );
  }
}

self.addEventListener("message", async (event) => {
  const data = event.data && typeof event.data === "object" ? event.data : null;
  if (!data || typeof data.requestId !== "number") {
    self.postMessage({
      requestId: null,
      ok: false,
      error: makeError("INVALID_REQUEST", "Missing numeric requestId"),
    });
    return;
  }

  const { requestId, type, taskId, chunks } = data;

  if (type === "init") {
    try {
      await ensureWasm();
      self.postMessage({ requestId, ok: true, ready: true });
    } catch (err) {
      self.postMessage({
        requestId,
        ok: false,
        error: normalizeError(err, "WASM_INIT_FAILED"),
      });
    }
    return;
  }

  if (type === "run") {
    try {
      validateRunPayload(taskId, chunks);
      const exportsObj = await ensureWasm();
      const result = exportsObj.process_micro_task(taskId, chunks);
      self.postMessage({ requestId, ok: true, result });
    } catch (err) {
      self.postMessage({
        requestId,
        ok: false,
        error: normalizeError(err, "WASM_EXEC_ERROR"),
      });
    }
    return;
  }

  self.postMessage({
    requestId,
    ok: false,
    error: makeError("UNSUPPORTED_MESSAGE_TYPE", "Unsupported worker message type", { type }),
  });
});
