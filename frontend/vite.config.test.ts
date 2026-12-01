import { realpathSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });
it("uses threads and four workers for CI tests", async () => {
  vi.stubEnv("CI", "true");
  const { default: config } = await import("./vite.config");
  expect(config.test?.pool).toBe("threads");
  expect(config.test?.maxWorkers).toBe(4);
});
it("retains automatic local worker selection outside CI", async () => {
  vi.stubEnv("CI", undefined);
  const { default: config } = await import("./vite.config");
  expect(config.test?.pool).toBeUndefined();
  expect(config.test?.maxWorkers).toBeUndefined();
});
it("allows overriding CI workers via VITEST_MAX_WORKERS", async () => {
  vi.stubEnv("CI", "true");
  vi.stubEnv("VITEST_MAX_WORKERS", "2");
  const { default: config } = await import("./vite.config");
  expect(config.test?.maxWorkers).toBe(2);
});
it("runs Node-only TypeScript tests separately from the jsdom suite", async () => {
  const { default: config } = await import("./vite.config");
  const projects = config.test?.projects as Array<{
    test?: { name?: string; environment?: string; include?: string[]; exclude?: string[] };
  }>;
  const light = projects.find(({ test }) => test?.name === "frontend-light")?.test;
  const heavy = projects.find(({ test }) => test?.name === "frontend-heavy")?.test;

  expect(config.test?.environment).toBe("jsdom");
  expect(light).toMatchObject({ environment: "node" });
  expect(light?.include).toContain("src/design-system/*.test.ts");
  expect(light?.exclude).toContain("**/node_modules/**");
  expect(heavy?.environment).toBe("jsdom");
  expect(heavy?.include).toContain("**/*.test.ts");
  expect(heavy?.include).toContain("**/*.test.tsx");
  expect(heavy?.exclude).toContain("src/design-system/*.test.ts");
});
it("allows dependencies restored from an external runner cache", async () => {
  const nodeModules = realpathSync("node_modules");
  const { default: config } = await import("./vite.config");
  expect(config.server?.fs?.allow).toContain(nodeModules);
});
