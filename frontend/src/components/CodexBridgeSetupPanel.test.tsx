import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import CodexBridgeSetupPanel, { CodexBridgeSetupPrompt } from "./CodexBridgeSetupPanel";
import { englishStrings, russianStrings } from "../config/strings";

vi.mock("../i18n/LanguageContext", () => ({ useStrings: () => englishStrings }));

const roots: Root[] = [];
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  while (roots.length > 0) act(() => roots.pop()?.unmount());
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

function renderPage() {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  roots.push(root);
  act(() => root.render(<><CodexBridgeSetupPrompt /><CodexBridgeSetupPanel /></>));
  return container;
}

describe("CodexBridgeSetupPanel", () => {
  it("styles the setup text with readable theme-aware surfaces", async () => {
    const { readTextFile } = await import("../testUtils/readTextFile");
    const css = readTextFile("src/components/CodexBridgeSetupPanel.css");
    expect(css).toMatch(/\.mcp-local-codex-panel\s*\{[^}]*background:\s*var\(--surface-card\)/);
    expect(css).toMatch(/\.mcp-local-codex-panel\s*\{[^}]*padding:\s*18px/);
    expect(css).toMatch(/\.mcp-local-codex-prompt\s*\{[^}]*background:\s*var\(--surface-card\)/);
    expect(css).toMatch(/\.mcp-local-codex-prompt\s*\{[^}]*border-radius:\s*var\(--radius-panel\)/);
    expect(css).toMatch(/\.mcp-local-codex-prompt \.mcp-setup-prompt\s*\{[^}]*font-family:\s*var\(--font-family-ui\)/);
    expect(css).toMatch(/\.mcp-local-codex-prompt \.mcp-setup-prompt\s*\{[^}]*background:\s*var\(--surface-hover,\s*var\(--surface-card\)\)/);
    expect(css).toMatch(/\.mcp-local-codex-prompt \.mcp-setup-prompt\s*\{[^}]*border-radius:\s*var\(--radius-control\)/);
  });

  it("offers a copyable direct Messenger setup prompt and safety boundaries", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    const page = renderPage();
    const prompt = page.querySelector<HTMLTextAreaElement>("textarea");

    expect(prompt?.value).toContain("connects directly to Stovo Messenger using Messenger REST and Socket.IO");
    expect(prompt?.value).toContain("does not use Stovo Insight, an Insight relay, or MCP pairing");
    expect(prompt?.value).toContain("published Messenger-only source branch `ao/stovo-mcp-setup/messenger-only-bridge`");
    expect(prompt?.value).toContain("git clone --branch ao/stovo-mcp-setup/messenger-only-bridge --single-branch");
    expect(prompt?.value).toContain("copy its own `config.example.json` to `config.json`");
    expect(prompt?.value).toContain("Never download config from the repository's `main` branch");
    expect(prompt?.value).toContain("Never download config from the repository's `main` branch, install or invoke the published `@stovo-team/stovo-connector` npm package");
    expect(prompt?.value).toContain("run its local start script there with `npm start -- ./config.json`");
    expect(prompt?.value).toContain("dedicated Messenger account");
    expect(prompt?.value).toContain("botUserId");
    expect(prompt?.value).toContain("accessToken and refreshToken");
    expect(prompt?.value).toContain("Do not reuse the stovo-messenger MCP bearer token for the bridge");
    expect(prompt?.value).toContain("never ask me to paste these credentials into this Codex conversation");
    expect(prompt?.value).toContain("If I cannot provision the Messenger session tokens locally, stop");
    expect(prompt?.value).toContain("Do not use sudo or edit the system policy automatically");
    expect(page.querySelector(".mcp-local-codex-prompt")?.nextElementSibling?.classList.contains("mcp-local-codex-panel")).toBe(true);
    expect(page.querySelector("button")?.textContent?.trim()).toBe("");
    expect(page.querySelector("button")?.getAttribute("aria-label")).toBe(englishStrings.codexBridgeSetup.copy);
    expect(page.textContent).toContain(englishStrings.codexBridgeSetup.limits);
    expect(page.textContent).toContain(englishStrings.codexBridgeSetup.failure);
    expect(englishStrings.codexBridgeSetup.safety).toContain("Read-only turns do not trigger approval checkpoints");
    expect(russianStrings.codexBridgeSetup.safety).toContain("Для операций только на чтение этап подтверждения не запускается");

    await act(async () => page.querySelector("button")?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(writeText).toHaveBeenCalledWith(prompt?.value);
    expect(page.querySelector("button")?.getAttribute("aria-label")).toBe(englishStrings.codexBridgeSetup.copied);
  });

  it("keeps the prompt available when clipboard access fails", async () => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
    const page = renderPage();
    await act(async () => page.querySelector("button")?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(page.querySelector("textarea")?.value.length).toBeGreaterThan(500);
    expect(page.textContent).toContain(englishStrings.codexBridgeSetup.copyError);
  });
});
