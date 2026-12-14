import { readCssSource } from "../test/cssSource";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const page = readFileSync(resolve(process.cwd(), "src/pages/ServerSetupPage.tsx"), "utf8");
const styles = readCssSource(resolve(process.cwd(), "src/styles.css"))
  .replace(/^\uFEFF/, "")
  .replace(/\r\n/g, "\n");

describe("space setup responsive heading", () => {
  it("uses the login page shell and background without a separate panel", () => {
    expect(page).toContain('className="app-shell login-page-shell"');
    expect(page).toContain('className="login-page-lines"');
    expect(page).toContain('viewBox="0 0 1440 1024"');
    expect(page).toMatch(/className="login-brand-lockup"[\s\S]*?<StovoLogo className="auth-brand-logo"[\s\S]*?<h1 className="auth-brand-title">\{copy\.title\}<\/h1>/);
    expect(styles).toMatch(/\.login-page-shell\s+\.auth-panel\s*\{[^}]*background:\s*transparent/);
    expect(styles).toMatch(/\.login-brand-lockup\s*\{[^}]*left:\s*40px/);
    expect(styles).toMatch(/\.server-setup-panel\s*\{[^}]*border:\s*0/);
    expect(styles).toMatch(/\.server-setup-panel\s*\{[^}]*background:\s*transparent/);
    expect(styles).toMatch(/\.server-setup-panel\s*\{[^}]*border-radius:\s*0/);
    expect(styles).toMatch(/\.server-setup-panel\s*\{[^}]*box-shadow:\s*none/);
  });

  it("keeps the address title with the logo in the login lockup and spaces the URL label", () => {
    expect(page).toMatch(/className="login-brand-lockup"[\s\S]*?<StovoLogo className="auth-brand-logo"[\s\S]*?<h1 className="auth-brand-title">\{copy\.title\}<\/h1>/);
    expect(styles).toMatch(/\.server-setup-form\s+label\s*\{[^}]*padding-top:\s*12px/);
    expect(styles).toMatch(/\.auth-panel\s+\.server-setup-form\s*>\s*button:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--focus-ring\)/);
    expect(styles).toMatch(/:root\[data-brand-gradient="custom"\][\s\S]*?\.server-setup-form\s*>\s*button[\s\S]*?background:\s*var\(--color-brand-gradient\)/);
  });
});
