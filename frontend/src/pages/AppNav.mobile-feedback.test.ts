import { readCssSource } from "../test/cssSource";
import { describe, expect, it } from "vitest";

const styles = readCssSource("src/styles.css").replace(/\r\n/g, "\n");

describe("mobile app navigation feedback", () => {
  it("shows the selected destination in native layouts at any WebView width", () => {
    expect(styles).toContain(
      ':root[data-platform="native"] .app-frame:not(.has-active-chat) > .app-nav.app-nav--active-variant-a > .app-nav-links > a.active::before'
    );
    expect(styles).toMatch(
      /:root\[data-platform="native"\]\s*\.app-frame:not\(\.has-active-chat\) > \.app-nav\.app-nav--active-variant-a > \.app-nav-links > a\.active::before\s*\{[^}]*display:\s*block;/s
    );
    expect(styles).toContain(
      ':root[data-platform="native"] .app-frame:not(.has-active-chat) > .app-nav.app-nav--active-variant-a > .app-nav-links > a.active'
    );
  });

  it("does not hide the active navigation highlight on mobile viewports", () => {
    expect(styles).not.toMatch(
      /\.app-frame\s*>\s*\.app-nav\.app-nav--active-variant-a\s*>\s*\.app-nav-links\s*>\s*a\.active::before[^}]*display:\s*none;/s
    );
    expect(styles).not.toMatch(
      /\.app-frame\s*>\s*\.app-nav\.app-nav--active-variant-a\s*>\s*\.app-nav-links\s*>\s*a\.active::before[^}]*content:\s*none;/s
    );
  });

  it("clears touch hover and tap flashes while keeping keyboard focus visible", () => {
    expect(styles).toContain(".app-frame > .app-nav > .app-nav-links > a");
    expect(styles).toMatch(/\.app-frame[^{}]*\.app-nav[^{}]*\.app-nav-links > a[^{}]*\{[^}]*-webkit-tap-highlight-color:\s*transparent;/);
    expect(styles).toMatch(/@media\s*\(hover:\s*none\)[\s\S]*?\.app-frame[^{}]*\.app-nav[^{}]*\.app-nav-links > a:not\(\.active\):is\(:hover,\s*:active\)\s*\{[^}]*background:\s*transparent;/);
    expect(styles).toMatch(/\.app-frame[^{}]*\.app-nav[^{}]*\.app-nav-links > a:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--accent-primary\);/);
  });

  it("keeps unread badges round and legible at mobile sizes", () => {
    expect(styles).toMatch(/\.nav-badge\s*\{[^}]*height:\s*18px;[^}]*min-width:\s*18px;[^}]*padding:\s*0 3px;/s);
    expect(styles).toMatch(/@media\s*\(max-width:\s*768px\)[\s\S]*?\.app-frame > \.app-nav \.nav-badge\s*\{[^}]*height:\s*18px;[^}]*min-width:\s*18px;[^}]*padding:\s*0 3px;/s);
  });
});
