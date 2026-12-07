import { beforeEach, describe, expect, it, vi } from "vitest";
import { redeemAndroidQRLogin } from "../api/auth";
import { parseAndroidLoginQR } from "./androidQrLogin";
import { isAndroidQrCameraUnavailable, scanAndroidLoginQR } from "./androidQrScanner";
import { apiRequest, getApiUrl, setApiUrlOverride } from "../api/client";
import { getActiveServer, upsertServer } from "../api/serverRegistry";
import { clearApiResponseCache, peekApiResponseCache, saveApiResponseCache } from "../api/apiResponseCache";
const code = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnop0";
const payload = (apiUrl = "https://space.example/s/family/") => `stovo://auth/android-login?version=1&apiUrl=${encodeURIComponent(apiUrl)}&code=${code}`;
describe("Android QR parser", () => {
    it.each([["https://space.example/s/family/", "https://space.example/s/family"], ["http://localhost:8000/", "http://localhost:8000"], ["http://127.0.0.1:8000", "http://127.0.0.1:8000"], ["http://[::1]:8000", "http://[::1]:8000"]])("normalizes %s", (input, expected) => {
        expect(parseAndroidLoginQR).toBeTypeOf("function");
        expect(parseAndroidLoginQR(payload(input))).toEqual({ apiUrl: expected, requestId: code });
    });
    it.each([payload().replace("stovo:", "https:"), payload().replace("auth/", "other/"), payload().replace("android-login?", "qr?"), payload().replace("version=1", "version=2"), payload().replace(code, "bad-code"), payload().replace(code, "a".repeat(44)), payload("http://space.example"), payload("file:///tmp/login"), payload("ftp://space.example"), payload("https://user:password@space.example"), payload("http://localhost.example"), payload() + "&code=" + code, payload() + "#fragment"])("rejects %s", value => {
        expect(parseAndroidLoginQR).toBeTypeOf("function");
        expect(() => parseAndroidLoginQR(value)).toThrow();
    });
});
describe("explicit API server", () => {
    beforeEach(() => { localStorage.clear(); vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ accessToken: "access" }), { status: 200 }))); });
    it("uses normalized per-call base without adopting it or forwarding it to fetch", async () => {
        const selected = getApiUrl();
        await apiRequest("/api/probe", { apiBaseUrl: "https://scanned.example/s/family/", method: "POST" });
        expect(fetch).toHaveBeenCalledWith("https://scanned.example/s/family/api/probe", expect.not.objectContaining({ apiBaseUrl: expect.anything() }));
        expect(getApiUrl()).toBe(selected);
    });
    it("redeems on the scanned server without adopting it", async () => {
        const selected = getApiUrl();
        expect(redeemAndroidQRLogin).toBeTypeOf("function");
        expect(await redeemAndroidQRLogin("https://scanned.example", code)).toEqual({ accessToken: "access" });
        expect(fetch).toHaveBeenCalledWith(`https://scanned.example/api/auth/android-qr-login/${code}/redeem`, expect.objectContaining({ method: "POST" }));
        expect(getApiUrl()).toBe(selected);
    });
});
const scannerMocks = vi.hoisted(() => ({
    startScan: vi.fn(),
    stopScan: vi.fn(),
    checkPermissions: vi.fn(),
    requestPermissions: vi.fn(),
    addListener: vi.fn(),
    platform: "android",
    listeners: new Map<string, (event: unknown) => void>(),
}));
vi.mock("@capacitor/core", async (importOriginal) => ({ ...await importOriginal<typeof import("@capacitor/core")>(), Capacitor: { isNativePlatform: () => true, getPlatform: () => scannerMocks.platform } }));
vi.mock("@capacitor-mlkit/barcode-scanning", async (importOriginal) => ({
    ...await importOriginal<typeof import("@capacitor-mlkit/barcode-scanning")>(),
    BarcodeScanner: {
        startScan: scannerMocks.startScan,
        stopScan: scannerMocks.stopScan,
        checkPermissions: scannerMocks.checkPermissions,
        requestPermissions: scannerMocks.requestPermissions,
        addListener: scannerMocks.addListener,
    },
}));
describe("Android scanner boundary", () => {
    beforeEach(() => {
        document.documentElement.classList.remove("android-qr-scanner-active");
        document.body.classList.remove("android-qr-scanner-active");
        scannerMocks.platform = "android";
        scannerMocks.listeners.clear();
        scannerMocks.checkPermissions.mockReset().mockResolvedValue({ camera: "granted" });
        scannerMocks.requestPermissions.mockReset().mockResolvedValue({ camera: "granted" });
        scannerMocks.stopScan.mockReset().mockResolvedValue(undefined);
        scannerMocks.addListener.mockReset().mockImplementation(async (eventName: string, cb: (event: unknown) => void) => {
            scannerMocks.listeners.set(eventName, cb);
            return { remove: vi.fn(async () => { scannerMocks.listeners.delete(eventName); }) };
        });
        scannerMocks.startScan.mockReset().mockImplementation(async () => {
            scannerMocks.listeners.get("barcodesScanned")?.({ barcodes: [{ rawValue: payload() }] });
        });
    });
    it("scans a single QR code with the custom camera scanner", async () => {
        const visibility: boolean[] = [];
        expect(scanAndroidLoginQR).toBeTypeOf("function");
        expect(await scanAndroidLoginQR({ onScannerVisibilityChange: (visible) => visibility.push(visible) })).toBe(payload());
        expect(scannerMocks.startScan).toHaveBeenCalledWith({ formats: ["QR_CODE"] });
        expect(scannerMocks.stopScan).toHaveBeenCalledOnce();
        expect(visibility).toEqual([true, false]);
        expect(document.body.classList.contains("android-qr-scanner-active")).toBe(false);
    });
    it("returns null when cancelled via AbortSignal", async () => {
        const controller = new AbortController();
        scannerMocks.startScan.mockImplementationOnce(async () => {
            expect(document.body.classList.contains("android-qr-scanner-active")).toBe(true);
            expect(document.documentElement.style.getPropertyValue("background")).toBe("transparent");
            controller.abort();
        });
        expect(await scanAndroidLoginQR({ signal: controller.signal })).toBeNull();
        expect(scannerMocks.stopScan).toHaveBeenCalledOnce();
        expect(document.body.classList.contains("android-qr-scanner-active")).toBe(false);
        expect(document.documentElement.style.getPropertyValue("background")).toBe("");
    });
    it("propagates real scanner failures", async () => {
        scannerMocks.startScan.mockRejectedValueOnce(new Error("camera error"));
        await expect(scanAndroidLoginQR()).rejects.toThrow("camera error");
        expect(document.body.classList.contains("android-qr-scanner-active")).toBe(false);
    });
    it("propagates scanError events from the native scanner", async () => {
        scannerMocks.startScan.mockImplementationOnce(async () => {
            scannerMocks.listeners.get("scanError")?.({ message: "camera unavailable" });
        });
        await expect(scanAndroidLoginQR()).rejects.toThrow("camera unavailable");
        expect(scannerMocks.stopScan).toHaveBeenCalledOnce();
    });
    it("requests camera permission when not granted and rejects if denied", async () => {
        scannerMocks.checkPermissions.mockResolvedValueOnce({ camera: "prompt" });
        scannerMocks.requestPermissions.mockResolvedValueOnce({ camera: "denied" });
        await expect(scanAndroidLoginQR()).rejects.toThrow("Camera permission denied");
        expect(scannerMocks.requestPermissions).toHaveBeenCalledOnce();
        expect(scannerMocks.startScan).not.toHaveBeenCalled();
    });
    it("recognizes camera access failures without changing scanner permissions", () => {
        expect(isAndroidQrCameraUnavailable(new Error("Camera permission denied"))).toBe(true);
        expect(isAndroidQrCameraUnavailable(new Error("network unavailable"))).toBe(false);
    });
    it("does not invoke scanning on iOS", async () => {
        scannerMocks.platform = "ios";
        expect(await scanAndroidLoginQR()).toBeNull();
        expect(scannerMocks.startScan).not.toHaveBeenCalled();
    });
});


describe("explicit API server cache isolation", () => {
    const profileId = "cache-isolation-user";
    beforeEach(async () => {
        localStorage.clear();
        await clearApiResponseCache(profileId);
        setApiUrlOverride("https://selected.example");
        upsertServer({ ...getActiveServer()!, user: {
            id: profileId, familyId: "family", username: "sam", displayName: "Sam",
            role: "member", isActive: true, publicKey: null, profilePhoto: null,
            profileVisibility: "family", lastSeenVisibility: "family", readReceiptsEnabled: true,
        } });
        vi.stubGlobal("fetch", vi.fn());
    });
    it("does not return the selected server cache when an explicit-server GET fails", async () => {
        await saveApiResponseCache(profileId, "/api/family", { name: "Selected family" });
        vi.mocked(fetch).mockRejectedValueOnce(new Error("Scanned server offline"));
        await expect(apiRequest("/api/family", { accessToken: "scanned-access", apiBaseUrl: "https://scanned.example" })).rejects.toThrow("Scanned server offline");
    });
    it("does not replace the selected server cache after a successful explicit-server GET", async () => {
        await saveApiResponseCache(profileId, "/api/family", { name: "Selected family" });
        vi.mocked(fetch).mockResolvedValueOnce(new Response(JSON.stringify({ name: "Scanned family" }), { status: 200 }));
        expect(await apiRequest("/api/family", { accessToken: "scanned-access", apiBaseUrl: "https://scanned.example" })).toEqual({ name: "Scanned family" });
        expect(peekApiResponseCache(profileId, "/api/family")).toEqual({ name: "Selected family" });
    });
    it("does not share an in-flight selected-server GET with an explicit-server GET", async () => {
        let resolveSelected!: (response: Response) => void;
        vi.mocked(fetch).mockReturnValueOnce(new Promise<Response>(resolve => { resolveSelected = resolve; }))
            .mockResolvedValueOnce(new Response(JSON.stringify({ name: "Scanned family" }), { status: 200 }));
        const selected = apiRequest("/api/family", { accessToken: "selected-access" });
        const scanned = apiRequest("/api/family", { accessToken: "scanned-access", apiBaseUrl: "https://scanned.example" });
        resolveSelected(new Response(JSON.stringify({ name: "Selected family" }), { status: 200 }));
        expect(await Promise.all([selected, scanned])).toEqual([{ name: "Selected family" }, { name: "Scanned family" }]);
        expect(fetch).toHaveBeenCalledTimes(2);
    });
});
