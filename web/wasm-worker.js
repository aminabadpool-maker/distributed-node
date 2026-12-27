let wasmInstance = null;
let wasmInitPromise = null;

async function ensureWasm() {
  if (wasmInstance) {
    return wasmInstance;
  }
  if (!wasmInitPromise) {
    wasmInitPromise = (async () => {
      const response = await fetch("./worker.wasm", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Failed to fetch ./worker.wasm (HTTP ${response.status})`);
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
        throw new Error("WASM export process_micro_task is missing");
      }

      wasmInstance = exportsObj;
      return wasmInstance;
    })().catch((err) => {
      wasmInitPromise = null;
      throw err;
    });
  }
  return wasmInitPromise;
}

self.addEventListener("message", async (event) => {
  const data = event.data || {};
  const { requestId, type, taskId, chunks } = data;

  if (type === "init") {
    try {
      await ensureWasm();
      self.postMessage({ requestId, ok: true, ready: true });
    } catch (err) {
      self.postMessage({
        requestId,
        ok: false,
        error: err && err.message ? err.message : String(err),
      });
    }
    return;
  }

  if (type === "run") {
    try {
      if (!Number.isInteger(taskId) || !Number.isInteger(chunks) || chunks < 0) {
        throw new Error("Invalid synthetic task parameters: taskId and chunks must be integers with chunks >= 0");
      }
      const exportsObj = await ensureWasm();
      const result = exportsObj.process_micro_task(taskId, chunks);
      self.postMessage({ requestId, ok: true, result });
    } catch (err) {
      self.postMessage({
        requestId,
        ok: false,
        error: err && err.message ? err.message : String(err),
      });
    }
  }
});
