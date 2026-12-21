import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authRequest: vi.fn(),
  currentUser: { role: "owner", permissions: ["manage_server", "manage_integrations"] as string[] },
  loadIntelligenceConnections: vi.fn(),
  revokeIntelligenceConnection: vi.fn(),
}));

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => ({ accessToken: "test-token", authRequest: mocks.authRequest, currentUser: mocks.currentUser })
}));
vi.mock("./AppNav", () => ({ default: () => null }));
vi.mock("../api/intelligence", () => ({
  loadIntelligenceConnections: (...args: unknown[]) => mocks.loadIntelligenceConnections(...args),
  revokeIntelligenceConnection: (...args: unknown[]) => mocks.revokeIntelligenceConnection(...args),
}));
vi.mock("../i18n/LanguageContext", async () => {
  const { getAppStrings } = await import("../config/strings");
  return { useStrings: () => getAppStrings("ru") };
});

import AdminInsightPage from "./AdminInsightPage";
import { readCssSource } from "../test/cssSource";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("AdminInsightPage", () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    mocks.currentUser = { role: "owner", permissions: ["manage_server", "manage_integrations"] };
    mocks.authRequest.mockImplementation(async (endpoint: string) => {
      if (endpoint === "/api/family") return { id: "fam-1", name: "Команда Stovo" };
      return {};
    });
    mocks.loadIntelligenceConnections.mockResolvedValue({ connections: [] });
    mocks.revokeIntelligenceConnection.mockResolvedValue({ revoked: true });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    if (root) act(() => root?.unmount());
    container?.remove();
    container = null;
    root = null;
    vi.clearAllMocks();
  });

  async function renderPage() {
    await act(async () => {
      root?.render(<MemoryRouter><AdminInsightPage /></MemoryRouter>);
    });
  }

  it("renders clean header without subtitle paragraph", async () => {
    mocks.loadIntelligenceConnections.mockResolvedValueOnce({ connections: [] });
    await renderPage();

    const header = container?.querySelector(".admin-detail-header");
    expect(header?.querySelector("p")).toBeNull();
  });

  it("renders not connected state when no active space connection exists", async () => {
    mocks.loadIntelligenceConnections.mockResolvedValueOnce({ connections: [] });
    await renderPage();

    expect(container?.textContent).toContain("ledge9");
    expect(container?.textContent).toContain("Подключение базы знаний");
    expect(container?.querySelector("h2#insight-knowledge-base-title")?.textContent).toBe("Подключение базы знаний");
    expect(container?.textContent).toContain("Согласие Source v2");
    expect(container?.textContent).toContain("Не подключено");
    expect(container?.querySelector(".mcp-status-pill")?.getAttribute("role")).toBe("status");
    expect(container?.textContent).toContain("Синхронизация сообщений");
    expect(container?.textContent).toContain("Отключена");
    expect(container?.querySelector(".insight-sync-status-row .mcp-status-pill")?.textContent).toBe("Отключена");
    expect(container?.querySelector(".insight-connect-button")?.textContent).toBe("Подключить Space");
  });

  it("renders connected state and disconnect button when active space connection exists", async () => {
    mocks.loadIntelligenceConnections.mockResolvedValueOnce({
      connections: [{
        id: "conn-123",
        scope_kind: "space",
        chat_title: "All chats",
        grants: { read: true, process: true, external_transfer: false, export: false, codex: true, reply: true },
        created_at: "2026-11-20T10:00:00Z",
        expires_at: "2026-12-20T10:00:00Z",
        revoked_at: null,
      }]
    });

    await renderPage();

    expect(container?.textContent).toContain("Подключено");
    expect(container?.textContent).toContain("Активна (фоновая синхронизация)");
    expect(container?.textContent).toContain("Все доступные чаты Space");
    expect(container?.querySelector(".danger-button")?.textContent).toBe("Отключить Space");
  });

  it("handles disconnect space action via confirmation dialog and revokes all active connections", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);
    mocks.loadIntelligenceConnections
      .mockResolvedValueOnce({
        connections: [
          {
            id: "conn-123",
            scope_kind: "space",
            chat_title: "All chats",
            grants: { read: true, process: true, external_transfer: false, export: false, codex: true, reply: true },
            created_at: "2026-11-20T10:00:00Z",
            expires_at: "2026-12-20T10:00:00Z",
            revoked_at: null,
          },
          {
            id: "conn-456",
            scope_kind: "chat",
            chat_id: "chat-1",
            chat_title: "General",
            grants: { read: true, process: true, external_transfer: false, export: false, codex: false, reply: false },
            created_at: "2026-11-21T10:00:00Z",
            expires_at: "2026-12-21T10:00:00Z",
            revoked_at: null,
          },
        ]
      })
      .mockResolvedValueOnce({ connections: [] });

    await renderPage();

    const disconnectBtn = container?.querySelector<HTMLButtonElement>(".danger-button");
    expect(disconnectBtn).toBeTruthy();

    await act(async () => {
      disconnectBtn?.click();
    });

    expect(confirmSpy).not.toHaveBeenCalled();
    const dialog = container?.querySelector(".insight-disconnect-modal");
    expect(dialog).toBeTruthy();

    const cancelBtn = dialog?.querySelector<HTMLButtonElement>(".popup-button--secondary");
    expect(cancelBtn).toBeTruthy();
    await act(async () => {
      cancelBtn?.click();
    });
    expect(container?.querySelector(".insight-disconnect-modal")).toBeNull();
    expect(mocks.revokeIntelligenceConnection).not.toHaveBeenCalled();

    await act(async () => {
      disconnectBtn?.click();
    });

    const confirmBtn = container?.querySelector<HTMLButtonElement>(".insight-disconnect-modal .popup-button--danger");
    expect(confirmBtn).toBeTruthy();

    await act(async () => {
      confirmBtn?.click();
    });

    expect(mocks.revokeIntelligenceConnection).toHaveBeenCalledTimes(2);
    expect(mocks.revokeIntelligenceConnection).toHaveBeenCalledWith(
      expect.anything(),
      "conn-123",
      "connection"
    );
    expect(mocks.revokeIntelligenceConnection).toHaveBeenCalledWith(
      expect.anything(),
      "conn-456",
      "connection"
    );
    expect(container?.textContent).toContain("Не подключено");
  });

  it("styles the Connect Space link as a filled primary button", () => {
    const styles = readCssSource("src/styles/mcp-connectors.css");

    expect(styles).toMatch(/\.insight-connect-button\s*\{[^}]*background:\s*var\(--accent-primary\);/);
    expect(styles).toMatch(/\.insight-connect-button\s*\{[^}]*border:\s*1px solid var\(--accent-primary\);/);
    expect(styles).toMatch(/\.insight-connect-button\s*\{[^}]*color:\s*var\(--text-on-accent,\s*var\(--color-palette-f2074b6cef37\)\);/);
    expect(styles).toMatch(/\.insight-connect-button\s*\{[^}]*text-decoration:\s*none;/);
    expect(styles).toMatch(/\.insight-connect-button\s*\{[^}]*border-radius:\s*var\(--radius-pill\);/);
    expect(styles).toContain(":is(.admin-page, .ledge9-page) .stovo-insight-panel");
  });
});
