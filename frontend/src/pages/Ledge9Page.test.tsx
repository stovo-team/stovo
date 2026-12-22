import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "../i18n/LanguageContext";
import { readCssSource } from "../test/cssSource";
import Ledge9Page from "./Ledge9Page";
import AppNav from "./AppNav";

const mocks = vi.hoisted(() => ({
  currentUser: {
    id: "user-1",
    role: "member",
    permissions: [] as string[],
  },
  authRequest: vi.fn(async () => ({
    id: "fam-1",
    name: "Test Space",
    members: [],
  })),
}));

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => ({
    accessToken: "token",
    currentUser: mocks.currentUser,
    authRequest: mocks.authRequest,
    logout: vi.fn(),
  }),
}));

vi.mock("../components/MCPConnectorsPanel", () => ({
  default: () => <div data-testid="mcp-connectors-panel">MCP Connectors</div>,
}));

vi.mock("./AdminInsightPage", () => ({
  default: () => <div data-testid="admin-insight-panel">Admin Insight</div>,
}));

describe("Ledge9Page and AppNav", () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    mocks.currentUser = { id: "user-1", role: "member", permissions: [] };
    container = document.createElement("div");
    document.body.appendChild(container);
  });

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root?.unmount();
      });
      root = null;
    }
    container?.remove();
    container = null;
  });

  it("shows the ledge9 tab in AppNav for regular Space members", async () => {
    root = createRoot(container!);
    await act(async () => {
      root!.render(
        <LanguageProvider>
          <MemoryRouter initialEntries={["/app/chats"]}>
            <AppNav />
          </MemoryRouter>
        </LanguageProvider>
      );
    });

    const ledge9Link = container?.querySelector('a[href="/app/ledge9"]');
    expect(ledge9Link).not.toBeNull();
    expect(ledge9Link?.textContent).toContain("ledge9");
  });

  it("hides Platform & Connection tab for regular members and shows it for admins", async () => {
    root = createRoot(container!);
    await act(async () => {
      root!.render(
        <LanguageProvider>
          <MemoryRouter initialEntries={["/app/ledge9"]}>
            <Ledge9Page />
          </MemoryRouter>
        </LanguageProvider>
      );
    });

    const memberTabs = [...(container?.querySelectorAll('[role="tab"]') ?? [])].map((el) =>
      el.textContent?.trim()
    );
    expect(memberTabs).toEqual(["ledge9", "Agents", "Call Notes & Recordings"]);

    mocks.currentUser = { id: "owner-1", role: "owner", permissions: [] };
    await act(async () => {
      root!.render(
        <LanguageProvider>
          <MemoryRouter initialEntries={["/app/ledge9"]}>
            <Ledge9Page />
          </MemoryRouter>
        </LanguageProvider>
      );
    });

    const ownerTabButtons = [...(container?.querySelectorAll<HTMLButtonElement>('[role="tab"]') ?? [])];
    const ownerTabs = ownerTabButtons.map((el) => el.textContent?.trim());
    expect(ownerTabs).toEqual(["ledge9", "Agents", "Call Notes & Recordings"]);
    expect(container?.querySelector('[data-testid="admin-insight-panel"]')).not.toBeNull();
  });

  it("strictly scopes Call Notes & Recordings to calls accessible to the current user", async () => {
    const callItems = [
      {
        id: "call-1",
        title: "My 1:1 Sync",
        dateLabel: "Today",
        ownerId: "user-1",
        participantIds: ["user-1", "user-2"],
        hasNotes: true,
        hasRecording: true,
      },
      {
        id: "call-2",
        title: "Private Other Call",
        dateLabel: "Yesterday",
        ownerId: "user-2",
        participantIds: ["user-2", "user-3"],
        hasNotes: true,
        hasRecording: true,
      },
    ];

    root = createRoot(container!);
    await act(async () => {
      root!.render(
        <LanguageProvider>
          <MemoryRouter initialEntries={["/app/ledge9?tab=call-notes"]}>
            <Ledge9Page initialCallItems={callItems} />
          </MemoryRouter>
        </LanguageProvider>
      );
    });

    expect(container?.textContent).toContain("My 1:1 Sync");
    expect(container?.textContent).not.toContain("Private Other Call");
  });

  it("uses the ledge9 SVG icon on the ledge9 tab, disables tab hover, and uses pill buttons", async () => {
    root = createRoot(container!);
    await act(async () => {
      root!.render(
        <LanguageProvider>
          <MemoryRouter initialEntries={["/app/ledge9"]}>
            <Ledge9Page />
          </MemoryRouter>
        </LanguageProvider>
      );
    });

    const firstTab = container?.querySelector<HTMLButtonElement>('[role="tab"]');
    const svgPath = firstTab?.querySelector("svg path")?.getAttribute("d") ?? "";
    expect(svgPath.startsWith("M 16.318 2.000")).toBe(true);

    const styles = readCssSource("src/features/ledge9/ledge9.css");
    expect(styles).toMatch(/\.ledge9-tab-btn:hover\s*\{[^}]*background:\s*transparent;/);
    expect(styles).toMatch(/\.ledge9-tab-btn:hover\s*\{[^}]*transform:\s*none;/);
    expect(styles).toMatch(/\.ledge9-btn\s*\{[^}]*border-radius:\s*var\(--radius-pill\);/);
    expect(styles).toMatch(/\.ledge9-tabs\s*\{[^}]*flex-wrap:\s*nowrap;/);
    expect(styles).toMatch(/\.ledge9-tabs\s*\{[^}]*overflow-x:\s*auto;/);
    expect(styles).toMatch(/\.ledge9-empty-state\s*\{[^}]*border:\s*0;/);
  });

  it("scrolls the selected Ledge9 tab into view when the tab row overflows", async () => {
    root = createRoot(container!);
    await act(async () => {
      root!.render(
        <LanguageProvider>
          <MemoryRouter initialEntries={["/app/ledge9?tab=agents"]}>
            <Ledge9Page />
          </MemoryRouter>
        </LanguageProvider>
      );
    });

    const tabs = container?.querySelector<HTMLElement>(".ledge9-tabs");
    const callNotes = container?.querySelector<HTMLButtonElement>('[role="tab"][aria-selected="false"]:last-child');
    const scrollTo = vi.fn();
    if (!tabs || !callNotes) throw new Error("Ledge9 tabs were not rendered");
    Object.defineProperty(tabs, "clientWidth", { configurable: true, value: 200 });
    Object.defineProperty(callNotes, "offsetLeft", { configurable: true, value: 350 });
    Object.defineProperty(callNotes, "offsetWidth", { configurable: true, value: 120 });
    tabs.scrollTo = scrollTo;

    await act(async () => callNotes.click());

    expect(scrollTo).toHaveBeenCalledWith({ left: 270, behavior: "smooth" });
  });
});
