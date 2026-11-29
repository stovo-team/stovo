import { readCssSource } from "../test/cssSource";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const page = readFileSync(resolve(process.cwd(), "src/pages/FilesPage.tsx"), "utf8");
const styles = readCssSource(resolve(process.cwd(), "src/styles.css"));

describe("Storage mobile source dropdown", () => {
  it("renders a mobile-only source selector with grouped source choices and opens closed by default", () => {
    expect(page).toContain('className="storage-mobile-source-picker"');
    expect(page).toContain('aria-haspopup="listbox"');
    expect(page).toContain('className="storage-mobile-source-menu"');
    expect(page).toContain('useState(false)');
    expect(page).toContain('setIsSourceMenuOpen(false)');
    expect(styles).toMatch(/@media \(max-width:\s*1024px\)[\s\S]*\.storage-mobile-source-picker/);
  });

  it("hides the desktop chat source list on mobile so only the dropdown remains", () => {
    expect(styles).toMatch(
      /@media \(max-width:\s*1024px\)[\s\S]*\.storage-page \.storage-source-scroll > \.storage-source[\s\S]*display:\s*none/
    );
    expect(styles).toMatch(
      /@media \(max-width:\s*1024px\)[\s\S]*\.storage-page \.storage-source-scroll > \.storage-source-group[\s\S]*display:\s*none/
    );
  });

  it("keeps file-details close in the header, not over the preview image", () => {
    expect(page).toContain("closeLabel={strings.files.closeDetails}");
    expect(page).not.toContain('className="storage-preview-close"');
    expect(page).not.toContain('aria-label="Close file preview"');
    expect(styles).toMatch(
      /@media \(max-width:\s*1024px\)[\s\S]*\.storage-mobile-detail-header \.mobile-back-button[\s\S]*border-radius:\s*var\(--radius-pill\)/
    );
    expect(styles).toMatch(
      /@media \(max-width:\s*1024px\)[\s\S]*\.storage-page\.has-storage-selection \.storage-details-panel[\s\S]*width:\s*90%/
    );
  });

  it("shows the selected wallpaper (AMOLED black for plain) and a pill source trigger after selection", () => {
    expect(styles).toMatch(/\[data-wallpaper="plain"\]\s*\{[^}]*--messages-panel-background:\s*var\(--canvas-amoled\)/);
    expect(styles).toMatch(/\.app-frame\s*\{[^}]*background:\s*var\(--messages-panel-background\)/);
    expect(styles).toMatch(
      /@media \(max-width:\s*1024px\)[\s\S]*\.storage-mobile-source-trigger[\s\S]*border-radius:\s*var\(--radius-pill\)/
    );
  });

  it("removes browser-row press motion and matches selected item radius to the menu", () => {
    expect(styles).toMatch(
      /\.storage-mobile-source-trigger:active:not\(:disabled\)[\s\S]*?transform:\s*none/
    );
    expect(styles).toMatch(
      /\.storage-mobile-source-menu button \{[\s\S]*?border-radius:\s*var\(--radius-panel\)/
    );
  });

  it("renders chat name, file count, and leading avatar with comfortable trigger height and body font", () => {
    expect(page).toMatch(
      /className="storage-mobile-source-trigger"[\s\S]*?storage-mobile-source-trigger-main[\s\S]*?storage-source-avatar/
    );
    expect(page).toMatch(
      /className="storage-mobile-source-copy"[\s\S]*?<strong[\s\S]*?<span[^>]*class(?:Name)?="[^"]*storage-mobile-source-divider[^"]*"[^>]*>•<\/span>[\s\S]*?<small>/
    );
    expect(page).toMatch(
      /className="storage-mobile-source-option-copy"[\s\S]*?<strong[\s\S]*?<span[^>]*class(?:Name)?="[^"]*storage-mobile-source-divider[^"]*"[^>]*>•<\/span>[\s\S]*?<small>/
    );
    expect(styles).toMatch(
      /@media \(max-width:\s*1024px\)[\s\S]*\.storage-mobile-source-trigger[\s\S]*min-height:\s*50px/
    );
    expect(styles).toMatch(
      /\.storage-mobile-source-trigger \.storage-mobile-source-copy strong\s*\{[^}]*font-size:\s*var\(--font-size-body\)/
    );
    expect(styles).toMatch(
      /\.storage-mobile-source-trigger \.storage-source-avatar[\s\S]*?height:\s*32px;[\s\S]*?width:\s*32px/
    );
    expect(styles).toMatch(
      /\.storage-page \.storage-source-avatar \.entity-avatar[\s\S]*?height:\s*100%;[\s\S]*?width:\s*100%/
    );
    expect(styles).toMatch(
      /\.storage-mobile-source-copy[^{]*\{[^}]*display:\s*flex/
    );
    expect(styles).toMatch(
      /\.storage-mobile-source-copy[^{]*\{[^}]*align-items:\s*center/
    );
  });

  it("limits minimized-layout 16px avatars to desktop source rows", () => {
    expect(styles).toMatch(
      /\.storage-page\.storage-page--minimized-layout \.storage-source \.storage-source-avatar\s*\{[^}]*height:\s*16px;[^}]*width:\s*16px/
    );
    expect(styles).not.toMatch(
      /\.storage-page\.storage-page--minimized-layout \.storage-source-avatar\s*\{/
    );
  });
});

