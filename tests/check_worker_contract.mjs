import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const workerPath = path.join(repoRoot, "web", "wasm-worker.js");
const src = fs.readFileSync(workerPath, "utf8");

const requiredCodes = [
  "INVALID_REQUEST",
  "INVALID_TASK_INPUT",
  "UNSUPPORTED_MESSAGE_TYPE",
  "WASM_FETCH_FAILED",
  "WASM_EXPORT_MISSING",
  "WASM_INIT_FAILED",
  "WASM_EXEC_ERROR",
];

const hostCodes = [
  "WORKER_RUNTIME_ERROR",
  "WORKER_TIMEOUT",
];

const hostSrc = fs.readFileSync(path.join(repoRoot, "web", "index.html"), "utf8");
for (const code of hostCodes) {
  if (!hostSrc.includes(code)) {
    throw new Error(`Missing host error code in web/index.html: ${code}`);
  }
}

for (const code of requiredCodes) {
  if (!src.includes(code)) {
    throw new Error(`Missing error code in web/wasm-worker.js: ${code}`);
  }
}

const messages = [];
let fetchSucceeds = false;
const sandbox = {
  console,
  fetch: async () => ({
    ok: fetchSucceeds,
    status: fetchSucceeds ? 200 : 404,
    clone() {
      return this;
    },
    arrayBuffer: async () => new ArrayBuffer(0),
  }),
  WebAssembly: {
    instantiateStreaming: async () => {
      throw new Error("no streaming in test");
    },
    instantiate: async () => {
      throw new Error("no wasm in test");
    },
  },
  self: {
    onmessage: null,
    onerror: null,
    addEventListener(type, handler) {
      if (type === "message") this.onmessage = handler;
    },
    postMessage(msg) {
      messages.push(msg);
    },
  },
};

vm.createContext(sandbox);
vm.runInContext(src, sandbox, { filename: "web/wasm-worker.js" });

if (typeof sandbox.self.onmessage !== "function") {
  throw new Error("Worker did not register self.onmessage");
}

const cases = [
  { data: null, expectCode: "INVALID_REQUEST" },
  { data: { requestId: 1, type: "bogus" }, expectCode: "UNSUPPORTED_MESSAGE_TYPE" },
  { data: { requestId: 2, type: "run", taskId: 1, chunks: -1 }, expectCode: "INVALID_TASK_INPUT" },
  { data: { requestId: 5, type: "run", taskId: 2147483648, chunks: 1 }, expectCode: "INVALID_TASK_INPUT" },
  { data: { requestId: 6, type: "run", taskId: 1, chunks: 100001 }, expectCode: "INVALID_TASK_INPUT" },
  { data: { requestId: 3, type: "init" }, expectCode: "WASM_FETCH_FAILED" },
  {
    data: { requestId: 4, type: "init" },
    expectCode: "WASM_INIT_FAILED",
    fetchSucceeds: true,
  },
];

for (const c of cases) {
  fetchSucceeds = Boolean(c.fetchSucceeds);
  messages.length = 0;
  sandbox.self.onmessage({ data: c.data });
  await new Promise((r) => setTimeout(r, 10));
  const reply = messages.at(-1);
  if (!reply || reply.ok !== false || reply.error?.code !== c.expectCode) {
    throw new Error(
      `Contract mismatch for ${JSON.stringify(c.data)}: got ${JSON.stringify(reply)}`
    );
  }
  if (typeof reply.error.message !== "string" || !("details" in reply.error)) {
    throw new Error(`Malformed error object: ${JSON.stringify(reply.error)}`);
  }
}

console.log("worker contract check passed:", cases.map((c) => c.expectCode).join(", "));
