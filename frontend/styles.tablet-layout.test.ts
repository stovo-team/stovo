import { readCssSource } from "./src/test/cssSource";
import { describe, expect, it, vi } from "vitest";
import { isMobileCallViewport } from "./src/features/chats/shared/callLifecycle";

vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => false } }));

describe("tablet app layout", () => {
  it.each([768, 820, 960, 1024, 1165, 1199])("uses mobile interaction state at %ipx", (width) => {
    vi.stubGlobal("window", { matchMedia: (query: string) => ({ matches: width <= Number(query.match(/max-width: (\d+)px/)?.[1]) }) });
    try { expect(isMobileCallViewport()).toBe(true); } finally { vi.unstubAllGlobals(); }
  });

  it.each([1200, 1201])("uses desktop interaction state at %ipx", (width) => {
    vi.stubGlobal("window", { matchMedia: (query: string) => ({ matches: width <= Number(query.match(/max-width: (\d+)px/)?.[1]) }) });
    try { expect(isMobileCallViewport()).toBe(false); } finally { vi.unstubAllGlobals(); }
  });

  it("starts desktop layout after the tablet boundary with no overlapping range", () => {
    const styles = readCssSource("src/styles.css");
    expect(styles.includes("@media (max-width: 1199px)")).toBe(true);
    expect(styles.includes("@media (min-width: 1200px)")).toBe(true);
    expect(styles.includes("@media (max-width: 1200px)")).toBe(false);
    expect(styles.includes("@media (min-width: 1199px)")).toBe(false);
  });

  it("uses the bottom navigation pill through the tablet viewport range", () => {
    const styles = readCssSource("src/styles.css");
    const tabletRules = styles.slice(styles.lastIndexOf("@media (min-width: 769px) and (max-width: 1199px)"));
    const mobileNavRule = tabletRules.match(/\.app-frame > \.app-nav\.app-nav--active-variant-a\s*\{([^}]*)\}/)?.[1] ?? "";

    expect(mobileNavRule).toMatch(/bottom: var\(--nav-pill-inset-bottom\)/);
    expect(mobileNavRule).toMatch(/position: fixed/);
    expect(mobileNavRule).toMatch(/flex-direction: row/);
    expect(mobileNavRule).toMatch(/left: var\(--nav-pill-inset-x\)/);
    expect(mobileNavRule).toMatch(/right: var\(--nav-pill-inset-x\)/);
    expect(tabletRules).toMatch(/\.app-frame > :not\(\.app-nav\)\s*\{\s*grid-column:\s*1 \/ -1/);
  });
});
