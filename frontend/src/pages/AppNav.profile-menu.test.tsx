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
      feed: "Feed",
      notes: "Notes",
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

  it("keeps Feed and Notes available from the profile menu for the compact mobile navigation", () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/app/chats"]}>
          <AppNav unreadTotalOverride={0} navTabsOverride={{ chats: true, feed: true, notes: true, storage: true, plans: true }} />
        </MemoryRouter>
      );
    });

    act(() => {
      (container.querySelector('button[aria-label="Profile menu"]') as HTMLButtonElement).click();
    });

    const menu = container.querySelector('[role="menu"]');
    expect(menu?.querySelector('[role="menuitem"].app-nav-profile-menu-item--mobile[href="/app/feed"]')?.textContent).toContain("Feed");
    expect(menu?.querySelector('[role="menuitem"].app-nav-profile-menu-item--mobile[href="/app/notes"]')?.textContent).toContain("Notes");

    const css = readCssSource(resolve(process.cwd(), "src/styles/app-nav-profile.css"));
    expect(css).toContain('a[href$="/app/feed"]');
    expect(css).toContain('a[href$="/app/notes"]');
    expect(css).toContain("@media (max-width: 768px)");
  });

  it("adds Feed and Notes to the bottom bar as viewport width allows", () => {
    const css = readCssSource(resolve(process.cwd(), "src/styles/app-nav-profile.css"));
    expect(css).toContain("@media (max-width: 480px)");
    expect(css).toContain("@media (min-width: 481px) and (max-width: 768px)");
    expect(css).toMatch(/@media \(min-width: 481px\) and \(max-width: 768px\)[\s\S]*?a\[href\$="\/app\/feed"\][\s\S]*?a\[href\$="\/app\/notes"\]\s*\{\s*display: none !important;/);
  });

  it("centers avatar initials and left-aligns profile menu items in CSS", () => {
    const css = readCssSource(resolve(process.cwd(), "src/styles/app-nav-profile.css"));
    const initialsRule = css.match(/\.app-nav-profile-avatar \.avatar-initials\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(initialsRule).toContain("display: inline-flex;");
    expect(initialsRule).toContain("align-items: center;");
    expect(initialsRule).toContain("justify-content: center;");
    expect(initialsRule).toContain("text-align: center;");

    const profileButtonRule = css.match(/\.app-nav-profile-btn\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(profileButtonRule).toContain("border: none;");
    expect(profileButtonRule).toContain("justify-content: center;");
    expect(profileButtonRule).toContain("margin-inline: auto;");
    const profileRule = css.match(/\.app-frame > \.app-nav \.app-nav-profile\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(profileRule).toContain("align-items: center;");

    const menuItemRule = css.match(/\.app-nav-profile-menu-item\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(menuItemRule).toContain("justify-content: flex-start;");
    expect(menuItemRule).toContain("text-align: left;");
    const mobileMenuRule = [...css.matchAll(/\.app-frame > \.app-nav \.app-nav-profile-menu \.app-nav-profile-menu-item--mobile\s*\{([^}]*)\}/g)].at(-1)?.[1] ?? "";
    expect(mobileMenuRule).toContain("display: flex !important;");
    expect(mobileMenuRule).toContain("flex-direction: row !important;");
    expect(mobileMenuRule).toContain("font-family: var(--font-family-ui);");
    expect(mobileMenuRule).toContain("font-weight: var(--font-weight-medium) !important;");
    expect(mobileMenuRule).toContain("color: var(--text-primary);");
    const mobileMenuTextRule = css.match(/\.app-frame > \.app-nav \.app-nav-profile-menu \.app-nav-profile-menu-item--mobile > span\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(mobileMenuTextRule).toContain("font-size: var(--font-size-small) !important;");
    expect(mobileMenuTextRule).toContain("font-weight: var(--font-weight-medium) !important;");
    expect(mobileMenuTextRule).toContain("text-align: left !important;");
    const activeMenuRule = css.match(/\.app-frame > \.app-nav \.app-nav-profile-menu \.app-nav-profile-menu-item--mobile\.active\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(activeMenuRule).toContain("border-radius: var(--radius-pill) !important;");
    expect(activeMenuRule).toContain("color: var(--stovo-primary) !important;");
    const activeMenuTextRule = css.match(/\.app-frame > \.app-nav \.app-nav-profile-menu \.app-nav-profile-menu-item--mobile\.active > span\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(activeMenuTextRule).toContain("color: var(--stovo-primary) !important;");
    expect(activeMenuTextRule).toContain("display: inline-block !important;");
    expect(activeMenuTextRule).toContain("position: static !important;");
    expect(activeMenuTextRule).toContain("opacity: 1 !important;");
    expect(activeMenuTextRule).toContain("visibility: visible !important;");
    const activeMenuIconRule = css.match(/\.app-frame > \.app-nav \.app-nav-profile-menu \.app-nav-profile-menu-item--mobile\.active > svg\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(activeMenuIconRule).toContain("color: var(--stovo-primary) !important;");
    const menuHoverRule = css.match(/\.app-nav-profile-menu-item:hover:not\(:disabled\)\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(menuHoverRule).toContain("background: transparent;");
  });

  it("keeps the unread badge next to the Chats icon on compact navigation", () => {
    const css = readCssSource(resolve(process.cwd(), "src/styles/chat-responsive.css"));
    const compactRule = css.match(/\.app-frame > \.app-nav \.nav-badge\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(compactRule).toContain("left: calc(50% + 10px);");
    expect(compactRule).toContain("right: auto;");
    expect(compactRule).toContain("top: 1px;");
    expect(compactRule).toContain("min-height: 18px;");
    expect(compactRule).toContain("min-width: 18px;");
    const appShellCss = readCssSource(resolve(process.cwd(), "src/styles/app-shell.css"));
    const badgeRule = appShellCss.match(/\.nav-badge\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(badgeRule).toContain("border: none;");
  });
});
