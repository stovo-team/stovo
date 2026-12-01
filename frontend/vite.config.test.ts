import { realpathSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });
it("uses one thread for CI tests to avoid fork startup timeouts", async () => {
  vi.stubEnv("CI", "true");
  const { default: config } = await import("./vite.config");
  expect(config.test?.pool).toBe("threads");
  expect(config.test?.maxWorkers).toBe(1);
});
it("retains automatic local worker selection outside CI", async () => {
  vi.stubEnv("CI", undefined);
  const { default: config } = await import("./vite.config");
  expect(config.test?.pool).toBeUndefined();
  expect(config.test?.maxWorkers).toBeUndefined();
});
it("allows overriding CI workers via VITEST_MAX_WORKERS", async () => {
  vi.stubEnv("CI", "true");
  vi.stubEnv("VITEST_MAX_WORKERS", "4");
  const { default: config } = await import("./vite.config");
  expect(config.test?.maxWorkers).toBe(4);
});
it("configures node environment for pure style and logic tests", async () => {
  const { default: config } = await import("./vite.config");
  expect(config.test?.environmentMatchGlobs).toBeDefined();
  expect(config.test?.environmentMatchGlobs?.some(([pattern, env]) => pattern === "src/styles.*.test.ts" && env === "node")).toBe(true);
});
it("allows dependencies restored from an external runner cache", async () => {
  const nodeModules = realpathSync("node_modules");
  const { default: config } = await import("./vite.config");
  expect(config.server?.fs?.allow).toContain(nodeModules);
});
