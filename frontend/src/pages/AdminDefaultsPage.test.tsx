import { readCssSource } from "../test/cssSource";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const styles = readCssSource(resolve(process.cwd(), "src/styles.css"));

const mocks = vi.hoisted(() => ({
  authRequest: vi.fn(),
  currentUser: { role: "owner" } as { role: string; permissions?: string[] }
}));

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => ({ accessToken: "owner-token", authRequest: mocks.authRequest, currentUser: mocks.currentUser })
}));
vi.mock("../components/BackButton", () => ({ BackButton: () => null }));
vi.mock("./AppNav", () => ({ default: () => null }));
vi.mock("../i18n/LanguageContext", () => ({
  useStrings: () => ({
    admin: { backToAdmin: "Back", defaults: {
      title: "Member defaults", ownerRequired: "Owner required", privacy: "Privacy", notifications: "Notifications",
      saved: "Saved", loadError: "Could not load member defaults", saveError: "Could not save member defaults"
    } },
    privacy: { profileVisibility: "Profile visibility", everyone: "Everyone", nobody: "Nobody", lastSeen: "Last seen", readReceipts: "Read receipts" },
    notifications: {
      messageNotifications: "Messages", messagePreview: "Preview", messageSound: "Sound", callNotifications: "Calls",
      ringtoneEnabled: "Ringtone", muteNotifications: "Mute", start: "Start", end: "End"
    }
  })
}));

import AdminDefaultsPage from "./AdminDefaultsPage";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("AdminDefaultsPage notification provider", () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    mocks.currentUser = { role: "owner" };
    mocks.authRequest.mockResolvedValue({ screenShareBitrateKbps: 5000 });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    if (root) act(() => root?.unmount());
    container?.remove();
    container = null;
    root = null;
    document.body.innerHTML = "";
    vi.clearAllMocks();
  });

  async function renderPage() {
    await act(async () => { root?.render(<AdminDefaultsPage />); });
  }

  it("keeps server-only settings off the member defaults page", async () => {
    await renderPage();
    expect(document.body.textContent).not.toContain("Notification delivery provider");
    expect(document.body.textContent).not.toContain("Guest meeting quality");
    expect(document.querySelector<HTMLSelectElement>('select:not([aria-label="Notification delivery provider"])')?.classList.contains("admin-defaults-control")).toBe(true);
  });

  it("keeps member privacy and notification defaults available to owners", async () => {
    await renderPage();
    expect(document.body.textContent).toContain("Profile visibility");
    expect(document.body.textContent).toContain("Messages");
  });

  it("shows a checkbox change while the save request is still pending", async () => {
    let resolveSave: ((family: { defaultReadReceiptsEnabled: boolean }) => void) | undefined;
    mocks.authRequest.mockImplementation((endpoint: string) => {
      if (endpoint === "/api/family" && !resolveSave) {
        return Promise.resolve({
          defaultProfileVisibility: "everyone",
          defaultLastSeenVisibility: "everyone",
          defaultReadReceiptsEnabled: false,
          defaultComposerToolbarEnabled: false,
          defaultNotificationSettings: "{}"
        });
      }
      return new Promise((resolve) => { resolveSave = resolve; });
    });

    await renderPage();
    const readReceipts = [...document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')]
      .find((input) => input.closest("label")?.textContent?.includes("Read receipts"));
    expect(readReceipts).toBeTruthy();
    expect(readReceipts?.checked).toBe(false);

    act(() => { readReceipts?.click(); });

    expect(mocks.authRequest).toHaveBeenCalledTimes(2);
    expect(mocks.authRequest).toHaveBeenLastCalledWith("/api/family", { method: "PATCH", body: { defaultReadReceiptsEnabled: true } });
    const updatedReadReceipts = [...document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')]
      .find((input) => input.closest("label")?.textContent?.includes("Read receipts"));
    expect(updatedReadReceipts?.checked).toBe(true);
    await act(async () => { resolveSave?.({ defaultReadReceiptsEnabled: true }); });
  });
});

describe("AdminDefaultsPage dropdown layout", () => {
  it("keeps member defaults controls compact while allowing them to shrink", () => {
    const desktopSizing = styles.match(/\.admin-page \.admin-panel \.admin-defaults-control\s*\{([^}]*)\}/)?.[1] ?? "";
    const mobileSizing = styles.match(/@media \(max-width: 600px\)[\s\S]*?\.admin-page \.admin-panel \.admin-defaults-control\s*\{([^}]*)\}/)?.[1] ?? "";

    expect(desktopSizing).toMatch(/width: 240px;/);
    expect(desktopSizing).toMatch(/max-width: 42%;/);
    expect(desktopSizing).toMatch(/flex: 0 1 240px;/);
    expect(mobileSizing).toMatch(/width: 180px;/);
    expect(mobileSizing).toMatch(/max-width: 55%;/);
  });

  it("ensures sections inside admin-panel have zero padding to prevent double inner padding", () => {
    const sectionRule = styles.match(/\.admin-page \.admin-panel > section[\s\S]*?\{([^}]*)\}/)?.[1] ?? "";
    expect(sectionRule).toMatch(/padding:\s*0/);
  });

  it("reduces admin-panel inner padding on mobile", () => {
    const mobileRule = styles.match(/@media \([^)]*max-width:[^)]*\)[\s\S]*?\.admin-page \.admin-panel[\s\S]*?\{([^}]*)\}/)?.[1] ?? "";
    expect(mobileRule).toMatch(/padding:\s*12px(\s+14px)?/);
  });

  it("renders with a single inner padding on the panel and zero padding on the inner section", () => {
    const styleEl = document.createElement("style");
    styleEl.textContent = styles;
    document.head.appendChild(styleEl);
    try {
      const container = document.createElement("div");
      container.className = "app-shell app-frame admin-page admin-detail-page";
      container.innerHTML = `
        <section class="page-surface admin-surface">
          <div class="settings-toggle-groups admin-panel">
            <section>
              <h2>Title</h2>
            </section>
          </div>
        </section>
      `;
      document.body.appendChild(container);
      const panel = container.querySelector<HTMLElement>(".admin-panel");
      const section = panel?.querySelector<HTMLElement>("section");
      expect(panel).toBeTruthy();
      expect(section).toBeTruthy();
      const panelStyle = getComputedStyle(panel!);
      const sectionStyle = getComputedStyle(section!);
      expect(panelStyle.paddingLeft).toBe("16px");
      expect(sectionStyle.paddingLeft).toBe("0px");
      expect(sectionStyle.paddingTop).toBe("0px");
    } finally {
      styleEl.remove();
      document.body.innerHTML = "";
    }
  }, 15_000);
});

