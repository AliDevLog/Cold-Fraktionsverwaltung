import { AsyncLocalStorage } from "node:async_hooks";

if (process.argv.includes("--prod")) {
  (process.env as Record<string, string>).NODE_ENV = "production";
}

const g = globalThis as unknown as {
  AsyncLocalStorage?: typeof AsyncLocalStorage;
};

if (!g.AsyncLocalStorage) {
  g.AsyncLocalStorage = AsyncLocalStorage;
}
