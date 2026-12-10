import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { strings as russianStrings } from "../config/strings/russian";
const mocks = vi.hoisted(() => ({ platform: "android", scan: vi.fn(), accept: vi.fn(), login: vi.fn() }));
vi.mock("@capacitor/core", async (importOriginal) => ({ ...await importOriginal<typeof import("@capacitor/core")>(), Capacitor: { isNativePlatform: () => true, getPlatform: () => mocks.platform } }));
vi.mock("../native/androidQrScanner", async (importOriginal) => ({ ...await importOriginal<typeof import("../native/androidQrScanner")>(), scanAndroidLoginQR: mocks.scan }));
vi.mock("../auth/AuthContext", () => ({ useAuth: () => ({ currentUser: null, login: mocks.login, acceptAuthResponse: mocks.accept }) }));
import LoginPage from "./LoginPage";
import { getApiUrl } from "../api/client";
const code = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnop0";
const scannedUrl = "https://scanned.example/s/family";
const payload = `stovo://auth/android-login?version=1&apiUrl=${encodeURIComponent(scannedUrl)}&code=${code}`;
const response = { accessToken: "access", tokenType: "Bearer", expiresInSeconds: 900, refreshToken: "refresh", user: { id: "user", familyId: "family", username: "sam", displayName: "Sam", role: "member", isActive: true, publicKey: null, profilePhoto: null, profileVisibility: "family", lastSeenVisibility: "family", readReceiptsEnabled: true } };
(globalThis as typeof globalThis & {
    IS_REACT_ACT_ENVIRONMENT: boolean;
}).IS_REACT_ACT_ENVIRONMENT = true;
describe("Android QR login", () => {
    let container: HTMLDivElement;
    let root: Root;
    beforeEach(() => {
        localStorage.clear();
        mocks.platform = "android";
        mocks.scan.mockReset().mockResolvedValue(payload);
        mocks.accept.mockReset().mockImplementation(() => { expect(getApiUrl()).toBe(scannedUrl); });
        vi.stubGlobal("fetch", vi.fn(async (url: string) => new Response(JSON.stringify(url.endsWith("setup-status") ? { setupRequired: false } : response), { status: 200 })));
        container = document.createElement("div");
        document.body.append(container);
        root = createRoot(container);
    });
    afterEach(() => { act(() => root.unmount()); container.remove(); vi.unstubAllGlobals(); });
    async function render() { await act(async () => root.render(<MemoryRouter><LoginPage /></MemoryRouter>)); }
    async function click(text: string) { const button = [...container.querySelectorAll("button")].find(item => item.textContent?.includes(text)); expect(button, `Missing action: ${text}`).toBeTruthy(); await act(async () => button!.click()); }
    async function scan() { const button = container.querySelector<HTMLButtonElement>('[data-auth-method="scan-qr"]'); expect(button, "Missing QR scan action").toBeTruthy(); await act(async () => button!.click()); }
    function expectPassword() { expect(container.querySelector('input[autocomplete="current-password"]')).not.toBeNull(); }
    function expectNoRedemption() { expect(vi.mocked(fetch).mock.calls.filter(([url]) => String(url).endsWith("/redeem"))).toHaveLength(0); }
    it("shows host and waits for confirmation; rejection retains selection", async () => {
        await render();
        const selected = getApiUrl();
        await scan();
        expect(container.textContent).toContain("scanned.example");
        const confirmation = container.querySelector('[role="region"][aria-label="Confirm scanned server"]');
        expect(confirmation).not.toBeNull();
        expect(confirmation?.textContent).toContain(scannedUrl);
        expect(container.querySelector('input[autocomplete="current-password"]')).toBeNull();
        expect(container.querySelector('[data-auth-method="passkey"]')).toBeNull();
        expect(container.querySelector('[data-auth-method="scan-qr"]')).toBeNull();
        const actions = confirmation?.querySelector(".auth-action-row");
        expect(actions?.querySelectorAll("button")).toHaveLength(2);
        expect(actions?.textContent).toContain("Confirm sign-in");
        expect(actions?.textContent).toContain("Cancel");
        expectNoRedemption();
        expect(getApiUrl()).toBe(selected);
        await click("Cancel");
        expectNoRedemption();
        expect(getApiUrl()).toBe(selected);
        expectPassword();
    });
    it("uses short action labels on Android and keeps QR guide out of the login screen", async () => {
        Object.defineProperty(navigator, "language", { configurable: true, value: "en-US" });
        await render();
        const divider = container.querySelector('.auth-divider[role="separator"]');
        const grid = container.querySelector(".android-auth-methods .auth-method-grid");
        expect(divider?.textContent).toContain("or");
        expect(grid?.querySelector('[data-auth-method="passkey"]')?.textContent?.trim()).toBe("Passkey");
        expect(grid?.querySelector('[data-auth-method="scan-qr"]')?.textContent?.trim()).toBe("QR");
        expect(container.textContent).not.toContain("On your computer, open Stovo → Settings → Profile");
        expect(container.querySelector("#android-qr-find-guide")).toBeNull();
    });
    it("shows QR find guide inside the camera overlay while scanning and cancels cleanly", async () => {
        Object.defineProperty(navigator, "language", { configurable: true, value: "en-US" });
        mocks.scan.mockImplementationOnce((options?: { signal?: AbortSignal; onScannerVisibilityChange?: (visible: boolean) => void }) => {
            options?.onScannerVisibilityChange?.(true);
            return new Promise<null>((resolve) => {
                options?.signal?.addEventListener("abort", () => {
                    options?.onScannerVisibilityChange?.(false);
                    resolve(null);
                }, { once: true });
            });
        });
        await render();
        await scan();
        const dialog = container.querySelector('[role="dialog"]');
        expect(dialog).not.toBeNull();
        expect(dialog?.textContent).toContain("On your computer, open Stovo → Settings → Profile");
        expect(dialog?.textContent).toContain("Create Android sign-in QR");
        const cancelButton = dialog?.querySelector<HTMLButtonElement>('[data-testid="android-qr-scanner-cancel"]');
        expect(cancelButton).not.toBeNull();
        expect(cancelButton?.getAttribute("aria-label")).toBe("Cancel");
        expect(cancelButton?.textContent?.trim()).toBe("");
        await act(async () => cancelButton!.click());
        expect(container.querySelector('[role="dialog"]')).toBeNull();
        expectPassword();
    });
    it("adopts only after redemption and before accepting auth", async () => {
        await render();
        await scan();
        await click("Confirm sign-in");
        expect(fetch).toHaveBeenCalledWith(`${scannedUrl}/api/auth/android-qr-login/${code}/redeem`, expect.objectContaining({ method: "POST" }));
        expect(getApiUrl()).toBe(scannedUrl);
        expect(mocks.accept).toHaveBeenCalledWith(response);
    });
    it("retains selection and password when redemption fails", async () => {
        await render();
        const selected = getApiUrl();
        await scan();
        vi.mocked(fetch).mockResolvedValueOnce(new Response(JSON.stringify({ detail: "Expired grant" }), { status: 401 }));
        await click("Confirm sign-in");
        expect(getApiUrl()).toBe(selected);
        expect(mocks.accept).not.toHaveBeenCalled();
        expectPassword();
        expect(container.querySelector('[role="alert"]')).not.toBeNull();
    });
    it.each([null, new Error("Camera unavailable"), "invalid qr"])("recovers scan cancellation or failure: %s", async (result) => {
        if (result instanceof Error)
            mocks.scan.mockRejectedValueOnce(result);
        else
            mocks.scan.mockResolvedValueOnce(result);
        await render();
        const selected = getApiUrl();
        await scan();
        expectPassword();
        expectNoRedemption();
        expect(getApiUrl()).toBe(selected);
        expect(mocks.accept).not.toHaveBeenCalled();
        expect(container.querySelector('button[type="submit"]')?.hasAttribute("disabled")).toBe(false);
    });
    it("shows scanner installation guidance while retaining password sign-in", async () => {
        mocks.scan.mockRejectedValueOnce(new Error("QR scanner is being installed. Try again shortly or use your password."));
        await render();
        const selected = getApiUrl();
        await scan();
        expect(container.querySelector('[role="alert"]')?.textContent).toContain("QR scanner is being installed");
        expect(container.textContent).toContain("Try again shortly");
        expectPassword();
        expectNoRedemption();
        expect(getApiUrl()).toBe(selected);
        expect(container.querySelector('button[type="submit"]')?.hasAttribute("disabled")).toBe(false);
    });
    it("explains camera access failures and keeps password sign-in available", async () => {
        mocks.scan.mockRejectedValueOnce(new Error("Camera permission denied"));
        await render();
        await scan();
        expect(container.querySelector('[role="alert"]')?.textContent).toContain("could not access the camera");
        expect(container.querySelector('[role="alert"]')?.textContent).toContain("use your password");
        expect(container.querySelector('[role="alert"]')?.textContent).not.toContain("server address");
        expectPassword();
        expect(container.querySelector('button[type="submit"]')?.hasAttribute("disabled")).toBe(false);
    });
    it("keeps Russian camera guidance specific to login and setup", () => {
        expect(russianStrings.auth.qrLoginCameraUnavailable).toContain("парол");
        expect(russianStrings.auth.qrLoginCameraUnavailable).not.toContain("адрес сервера");
        expect(russianStrings.auth.qrSetupCameraUnavailable).toContain("вручную");
        expect(russianStrings.auth.qrSetupCameraUnavailable).not.toContain("парол");
    });
    it("hides scanner on iOS", async () => { mocks.platform = "ios"; await render(); expect(container.textContent).not.toContain("Scan desktop QR"); expectPassword(); });
});
