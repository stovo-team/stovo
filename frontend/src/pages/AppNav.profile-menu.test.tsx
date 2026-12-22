// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { resolve } from "node:path";
import { MemoryRouter } from "react-router-dom";
import { readCssSource } from "../test/cssSource";
import AppNav from "./AppNav";

const mockNavigate = vi.fn();
const mockLogout = vi.fn();

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => ({
    accessToken: "test-token",
    authRequest: vi.fn().mockResolvedValue([]),
    currentUser: {
      id: "user-1",
      username: "alex",
      displayName: "Alex Mercer",
      role: "member",
    },
    logout: mockLogout,
  }),
}));

vi.mock("../i18n/LanguageContext", () => ({
  useStrings: () => ({
    nav: {
      chats: "Chats",
      storage: "Files",
      plans: "Plans",
      settings: "Settings",
      admin: "Admin",
      logOut: "Log out",
      profileMenu: "Profile menu",
      ariaLabel: "Application navigation",
      unreadMessages: (count: number) => `${count} unread messages`,
    },
  }),
}));

describe("AppNav profile avatar menu", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    mockNavigate.mockReset();
    mockLogout.mockReset();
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

  it("opens the profile menu on avatar click and navigates to Settings", () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/app/chats"]}>
          <AppNav unreadTotalOverride={0} navTabsOverride={{ chats: true, storage: true, plans: true }} />
        </MemoryRouter>
      );
    });

    const trigger = container.querySelector('button[aria-label="Profile menu"]') as HTMLButtonElement;
    expect(trigger).toBeTruthy();
    expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");

    act(() => {
      trigger.click();
    });
    expect(trigger.getAttribute("aria-expanded")).toBe("true");

    const menuItems = Array.from(container.querySelectorAll('[role="menuitem"]')) as HTMLButtonElement[];
    const settingsItem = menuItems.find((item) => item.textContent?.includes("Settings"));
    expect(settingsItem).toBeTruthy();

    act(() => {
      settingsItem!.click();
    });
    expect(mockNavigate).toHaveBeenCalledWith("/app/settings");
    expect(container.querySelector('[role="menu"]')).toBeNull();
  });

  it("triggers logout from the profile menu", () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/app/chats"]}>
          <AppNav unreadTotalOverride={0} navTabsOverride={{ chats: true, storage: true, plans: true }} />
        </MemoryRouter>
      );
    });

    const trigger = container.querySelector('button[aria-label="Profile menu"]') as HTMLButtonElement;
    act(() => {
      trigger.click();
    });

    const menuItems = Array.from(container.querySelectorAll('[role="menuitem"]')) as HTMLButtonElement[];
    const logoutItem = menuItems.find((item) => item.textContent?.includes("Log out"));
    expect(logoutItem).toBeTruthy();

    act(() => {
      logoutItem!.click();
    });
    expect(mockLogout).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[role="menu"]')).toBeNull();
  });

  it("closes on Escape and outside click", () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/app/chats"]}>
          <div>
            <div data-testid="outside">Outside</div>
            <AppNav unreadTotalOverride={0} navTabsOverride={{ chats: true, storage: true, plans: true }} />
          </div>
        </MemoryRouter>
      );
    });

    const trigger = container.querySelector('button[aria-label="Profile menu"]') as HTMLButtonElement;
    act(() => {
      trigger.click();
    });
    expect(container.querySelector('[role="menu"]')).toBeTruthy();

    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(container.querySelector('[role="menu"]')).toBeNull();

    act(() => {
      trigger.click();
    });
    expect(container.querySelector('[role="menu"]')).toBeTruthy();

    const outside = container.querySelector('[data-testid="outside"]') as HTMLElement;
    act(() => {
      outside.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    });
    expect(container.querySelector('[role="menu"]')).toBeNull();
  });

  it("highlights the profile avatar button when on /app/settings", () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/app/settings"]}>
          <AppNav unreadTotalOverride={0} navTabsOverride={{ chats: true, storage: true, plans: true }} />
        </MemoryRouter>
      );
    });

    const trigger = container.querySelector('button[aria-label="Profile menu"]') as HTMLButtonElement;
    expect(trigger.className).toContain("active");
  });

  it("centers avatar initials and left-aligns profile menu items in CSS", () => {
    const css = readCssSource(resolve(process.cwd(), "src/styles/app-nav-profile.css"));
    const initialsRule = css.match(/\.app-nav-profile-avatar \.avatar-initials\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(initialsRule).toContain("display: inline-flex;");
    expect(initialsRule).toContain("align-items: center;");
    expect(initialsRule).toContain("justify-content: center;");
    expect(initialsRule).not.toContain("height: 36px;");
    expect(initialsRule).not.toContain("width: 36px;");

    const menuItemRule = css.match(/\.app-nav-profile-menu-item\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(menuItemRule).toContain("justify-content: flex-start;");
    expect(menuItemRule).toContain("text-align: left;");
  });
});
