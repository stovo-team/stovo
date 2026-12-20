import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import FeedPage from "./FeedPage";
import { LanguageProvider } from "../i18n/LanguageContext";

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

  it("renders accessible activity items, supports filtering, and navigates on click", async () => {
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
        lastMessageContent: "Lunch at noon?",
        lastMessageCreatedAt: "2026-12-20T09:00:00.000Z",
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

    expect(container.textContent).toContain("Hey @alex please review the PR");
    expect(container.textContent).toContain("Lunch at noon?");

    const tabs = Array.from(container.querySelectorAll('[role="tab"]'));
    const mentionsTab = tabs.find((el) => el.textContent === "Mentions") as HTMLButtonElement;
    await act(async () => {
      mentionsTab.click();
    });
    expect(container.textContent).toContain("Hey @alex please review the PR");
    expect(container.textContent).not.toContain("Lunch at noon?");

    const unreadTab = tabs.find((el) => el.textContent === "Unread") as HTMLButtonElement;
    await act(async () => {
      unreadTab.click();
    });
    expect(container.textContent).toContain("Hey @alex please review the PR");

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
});
