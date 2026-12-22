import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resolve } from "node:path";
import FeedPage from "./FeedPage";
import { LanguageProvider } from "../i18n/LanguageContext";
import { readCssSource } from "../test/cssSource";

const mocks = vi.hoisted(() => ({
  authRequest: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock("./AppNav", () => ({
  default: () => <nav className="app-nav" />,
}));

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => ({
    accessToken: "test-token",
    authRequest: mocks.authRequest,
    currentUser: {
      id: "user-1",
      username: "alex",
      displayName: "Alex",
      role: "member",
    },
  }),
}));

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return {
    ...actual,
    useNavigate: () => mocks.navigate,
  };
});

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("FeedPage", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    mocks.authRequest.mockReset();
    mocks.navigate.mockReset();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it("renders boxed activity items, stats, search, type filters, and navigates on click", async () => {
    mocks.authRequest.mockResolvedValue([
      {
        id: "chat-1",
        title: "Engineering",
        unreadCount: 2,
        lastMessageId: "msg-1",
        lastMessageSenderId: "user-2",
        lastMessageSenderDisplayName: "Sam",
        lastMessageContent: "Hey @alex please review the PR",
        lastMessageCreatedAt: "2026-12-20T10:00:00.000Z",
      },
      {
        id: "chat-2",
        title: "General",
        unreadCount: 0,
        lastMessageId: "msg-2",
        lastMessageSenderId: "user-3",
        lastMessageSenderDisplayName: "Taylor",
        lastMessageContent: "Missed call from design sync",
        lastMessageCreatedAt: "2026-12-20T09:00:00.000Z",
      },
      {
        id: "chat-3",
        title: "Docs",
        unreadCount: 0,
        lastMessageId: "msg-3",
        lastMessageSenderId: "user-4",
        lastMessageSenderDisplayName: "Maya",
        lastMessageContent: "Shared quarterly report.pdf attachment",
        lastMessageCreatedAt: "2026-12-20T08:00:00.000Z",
      },
    ]);

    await act(async () => {
      root.render(
        <MemoryRouter>
          <LanguageProvider>
            <FeedPage />
          </LanguageProvider>
        </MemoryRouter>,
      );
    });
    await flush();

    // Boxed items and unread status badge
    expect(container.querySelectorAll(".feed-item")).toHaveLength(3);
    expect(container.querySelectorAll(".feed-item-unread-badge")).toHaveLength(1);
    expect(container.querySelector(".feed-title")).toBeNull();
    expect(container.querySelector(".feed-subtitle")).toBeNull();
    expect(container.querySelector(".feed-item-type-badge--call")).not.toBeNull();
    expect(container.querySelector(".feed-item-type-badge--file")).not.toBeNull();
    expect(container.querySelector(".feed-item-type-badge--canvas")).toBeNull();

    expect(container.querySelector(".feed-stats")).toBeNull();
    const toolbar = container.querySelector(".feed-toolbar") as HTMLElement;
    expect(toolbar.querySelector(".feed-filters")).not.toBeNull();
    expect(toolbar.querySelector(".feed-search")).not.toBeNull();

    // Primary segmented filters
    const tabs = Array.from(container.querySelectorAll('[role="tab"]'));
    const mentionsTab = tabs.find((el) => el.textContent === "Mentions") as HTMLButtonElement;
    await act(async () => {
      mentionsTab.click();
    });
    expect(container.querySelectorAll(".feed-item")).toHaveLength(1);
    expect(container.textContent).toContain("Hey @alex please review the PR");
    expect(container.querySelector(".feed-stats")).toBeNull();

    const allTab = tabs.find((el) => el.textContent === "All") as HTMLButtonElement;
    await act(async () => {
      allTab.click();
    });
    expect(container.querySelectorAll(".feed-item")).toHaveLength(3);

    // Activity type filter chips
    const typeChips = Array.from(container.querySelectorAll(".feed-type-chip"));
    const callsChip = typeChips.find((el) => el.textContent === "Calls") as HTMLButtonElement;
    await act(async () => {
      callsChip.click();
    });
    expect(container.querySelectorAll(".feed-item")).toHaveLength(1);
    expect(container.textContent).toContain("Missed call from design sync");

    const allTypesChip = typeChips.find((el) => el.textContent === "All types") as HTMLButtonElement;
    await act(async () => {
      allTypesChip.click();
    });
    expect(container.querySelectorAll(".feed-item")).toHaveLength(3);

    // Search filtering
    const searchInput = container.querySelector('.feed-search input[type="search"]') as HTMLInputElement;
    await act(async () => {
      setInputValue(searchInput, "report.pdf");
    });
    expect(container.querySelectorAll(".feed-item")).toHaveLength(1);
    expect(container.textContent).toContain("Shared quarterly report.pdf attachment");

    await act(async () => {
      setInputValue(searchInput, "nonexistent-query");
    });
    expect(container.querySelectorAll(".feed-item")).toHaveLength(0);
    expect(container.textContent).toContain("No matching activity found");

    // Clear search and click item to navigate
    await act(async () => {
      setInputValue(searchInput, "");
    });
    const feedItem = container.querySelector(".feed-item") as HTMLButtonElement;
    await act(async () => {
      feedItem.click();
    });
    expect(mocks.navigate).toHaveBeenCalledWith("/app/chats/chat-1");
  });

  it("shows error state and retries loading", async () => {
    mocks.authRequest.mockRejectedValueOnce(new Error("Network error")).mockResolvedValueOnce([]);

    await act(async () => {
      root.render(
        <MemoryRouter>
          <LanguageProvider>
            <FeedPage />
          </LanguageProvider>
        </MemoryRouter>,
      );
    });
    await flush();

    expect(container.textContent).toContain("Failed to load activity");
    const retryBtn = container.querySelector(".feed-retry-btn") as HTMLButtonElement;
    await act(async () => {
      retryBtn.click();
    });
    await flush();
    expect(container.textContent).toContain("No recent activity yet");
  });

  it("keeps mobile filters and search on one row with primary text", () => {
    const css = readCssSource(resolve(process.cwd(), "src/styles/feed-page.css"));
    expect(css).toContain("@media (max-width: 520px)");
    expect(css).toContain("flex-wrap: nowrap;");
    expect(css).toContain("flex: 1 1 0;");
    expect(css).toContain("color: var(--color-text-primary);");
  });
});
