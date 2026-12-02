import { readCssSource } from "../test/cssSource";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import postcss from "postcss";

const stylesheet = [
  readCssSource(resolve(process.cwd(), "src/design-system/tokens.css")),
  readCssSource(resolve(process.cwd(), "src/styles.css")),
  readCssSource(resolve(process.cwd(), "src/styles/storage-and-admin.css")),
  readCssSource(resolve(process.cwd(), "src/styles/storage-canvas-and-checklist-previews.css")),
  readCssSource(resolve(process.cwd(), "src/styles/mcp-connectors.css")),
].join("\n");

let styleElement: HTMLStyleElement | null = null;

afterEach(() => {
  styleElement?.remove();
  styleElement = null;
  document.body.replaceChildren();
});

describe("MCP connector settings button", () => {
  it("gives the connection settings dialog an opaque surface", () => {
    const root = postcss.parse(stylesheet);
    const declarationsFor = (targetSelector: string) => {
      const declarations: Record<string, string> = {};
      root.walkRules((rule) => {
        if (rule.selectors.includes(targetSelector)) {
          rule.walkDecls((declaration) => {
            declarations[declaration.prop] = declaration.value;
          });
        }
      });
      return declarations;
    };

    expect(declarationsFor(".admin-page .popup-dialog.mcp-edit-modal").background).toBe("var(--surface-card)");
    expect(declarationsFor(".admin-page .popup-dialog.mcp-revoke-modal").background).toBe("var(--surface-card)");
  });

  it("stays a square circle inside the admin connector actions", () => {
    styleElement = document.createElement("style");
    styleElement.textContent = stylesheet;
    document.head.appendChild(styleElement);

    const page = document.createElement("main");
    page.className = "app-shell app-frame admin-page admin-detail-page";
    page.innerHTML = `
      <section class="page-surface admin-surface">
        <section class="mcp-connectors-admin-section admin-panel">
          <section class="mcp-connectors-panel">
            <div class="public-access-actions">
              <button type="button" class="icon-button mcp-icon-button" aria-label="Configure connection"></button>
            </div>
          </section>
        </section>
      </section>
    `;
    document.body.appendChild(page);

    const button = page.querySelector("button");
    expect(button).toBeTruthy();
    const style = getComputedStyle(button!);
    const side = style.width;

    expect(side).toMatch(/^\d+px$/);
    expect(style.height).toBe(side);
    expect(style.minWidth).toBe(side);
    expect(style.minHeight).toBe(side);
    expect(style.maxWidth).toBe(side);
    expect(style.maxHeight).toBe(side);
    expect(style.paddingLeft).toBe("0px");
    expect(style.paddingRight).toBe("0px");
    expect(["50%", "var(--radius-circle)"]).toContain(style.borderRadius);
  }, 15_000); // Applying the full app stylesheet can exceed Vitest's default under Windows shard load.

  it("uses theme tokens for create and onboarding surfaces", () => {
    const root = postcss.parse(stylesheet);
    const declarationsFor = (selector: string) => {
      const declarations: Record<string, string> = {};
      root.walkRules(selector, (rule) => {
        rule.walkDecls((declaration) => {
          declarations[declaration.prop] = declaration.value;
        });
      });
      return declarations;
    };

    const create = declarationsFor(".admin-page .mcp-section-box");
    const onboarding = declarationsFor(".mcp-onboarding-step");
    const tag = declarationsFor(".mcp-tag");
    const selectedTag = declarationsFor(".mcp-tag.is-selected");
    const adminTag = declarationsFor(".admin-page .mcp-tag");
    const adminSelectedTag = declarationsFor(".admin-page .mcp-tag.is-selected");
    const checkbox: Record<string, string> = {};
    root.walkRules((rule) => {
      if (rule.selector.split(",").map((selector) => selector.trim()).includes('.mcp-tag input[type="checkbox"]')) {
        rule.walkDecls((declaration) => {
          checkbox[declaration.prop] = declaration.value;
        });
      }
    });
    expect(create.background).toBe("var(--surface-card)");
    expect(create.color).toBe("var(--text-primary)");
    expect(onboarding.background).toBe("var(--surface-hover, var(--surface-card))");
    expect(onboarding.color).toBe("var(--text-primary)");
    expect(tag.background).toBe("var(--surface-card)");
    expect(tag.border).toBe("1px solid var(--border-default)");
    expect(selectedTag.background).toBe("var(--surface-card)");
    expect(selectedTag["border-color"]).toBe("var(--text-secondary)");
    expect(adminTag.background).toBe("var(--surface-card)");
    expect(adminSelectedTag.background).toBe("var(--surface-card)");
    expect(adminSelectedTag["border-color"]).toBe("var(--text-secondary)");
    expect(checkbox["border-radius"]).toBe("var(--radius-small)");
  });

  it("defines gaps between provider tabs and an active/selected state", () => {
    const root = postcss.parse(stylesheet);
    const declarationsFor = (targetSelector: string) => {
      const declarations: Record<string, string> = {};
      root.walkRules((rule) => {
        const selectors = rule.selector.split(",").map((s) => s.trim());
        if (selectors.includes(targetSelector)) {
          rule.walkDecls((declaration) => {
            declarations[declaration.prop] = declaration.value;
          });
        }
      });
      return declarations;
    };

    const tabs = declarationsFor(".mcp-provider-tabs");
    expect(tabs.display).toBe("grid");
    expect(tabs.gap).toBeDefined();
    expect(Number.parseInt(tabs.gap || "0", 10)).toBeGreaterThan(0);

    const selectedTab = declarationsFor(".mcp-provider-tab.is-selected");
    expect(selectedTab["border-color"]).toBeDefined();
    expect(selectedTab.background).toBeDefined();
  });

  it("keeps the Stovo Insight toggle row display flex and aligns checkbox to the start", () => {
    styleElement = document.createElement("style");
    styleElement.textContent = stylesheet;
    document.head.appendChild(styleElement);

    const form = document.createElement("form");
    form.className = "mcp-connector-form mcp-section-box";
    form.innerHTML = `
      <div class="mcp-toggle-card">
        <label class="mcp-toggle-row">
          <input type="checkbox" checked />
          <span class="mcp-toggle-content">
            <strong class="mcp-toggle-title">Allow search in Stovo Insight</strong>
            <small class="muted-text">Allow this agent to search the knowledge base</small>
          </span>
        </label>
      </div>
    `;
    document.body.appendChild(form);

    const toggleRow = form.querySelector<HTMLElement>(".mcp-toggle-row");
    expect(toggleRow).toBeTruthy();
    const rowStyle = getComputedStyle(toggleRow!);
    expect(rowStyle.display).toBe("flex");
    expect(rowStyle.alignItems).toBe("flex-start");

    const checkbox = form.querySelector<HTMLInputElement>(".mcp-toggle-row input[type='checkbox']");
    expect(checkbox).toBeTruthy();
    const checkboxStyle = getComputedStyle(checkbox!);
    expect(checkboxStyle.width).toBe("18px");
    expect(checkboxStyle.height).toBe("18px");
    expect(checkboxStyle.flexShrink).toBe("0");
  });
});
