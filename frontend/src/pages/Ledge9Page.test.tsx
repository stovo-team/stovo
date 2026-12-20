import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "../i18n/LanguageContext";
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
    expect(memberTabs).toEqual(["Agents", "Call Notes & Recordings"]);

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
    expect(ownerTabs).toEqual(["Agents", "Call Notes & Recordings", "Platform & Connection"]);
    await act(async () => {
      ownerTabButtons[2]?.click();
    });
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
});
