import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { readCssSource } from "../test/cssSource";
import NotesPage from "./NotesPage";
import { LanguageProvider } from "../i18n/LanguageContext";

const mockNavigate = vi.fn();

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

const mockAuthRequest = vi.fn();

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => ({
    accessToken: "test-token",
    authRequest: mockAuthRequest,
  }),
}));

const mockGetStorageCanvases = vi.fn();
const mockCreateCanvas = vi.fn();
vi.mock("../api/canvas", () => ({
  getStorageCanvases: (...args: unknown[]) => mockGetStorageCanvases(...args),
  createCanvas: (...args: unknown[]) => mockCreateCanvas(...args),
}));

const mockGetStorageChecklists = vi.fn();
const mockCreateChecklist = vi.fn();
vi.mock("../api/checklist", () => ({
  getStorageChecklists: (...args: unknown[]) => mockGetStorageChecklists(...args),
  createChecklist: (...args: unknown[]) => mockCreateChecklist(...args),
}));

vi.mock("./AppNav", () => ({
  default: () => <nav data-testid="app-nav" />,
}));

let container: HTMLDivElement;
let root: Root;

async function renderNotesPage() {
  await act(async () => {
    root.render(
      <LanguageProvider>
        <MemoryRouter initialEntries={["/app/notes"]}>
          <NotesPage />
        </MemoryRouter>
      </LanguageProvider>
    );
  });
  await act(async () => {
    await Promise.resolve();
  });
}

describe("NotesPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    mockAuthRequest.mockResolvedValue([
      { id: "chat-1", title: "Planning Team" },
    ]);
    mockGetStorageCanvases.mockResolvedValue([
      {
        id: "canvas-1",
        familyId: "fam-1",
        originChatId: "chat-1",
        createdBy: "u-1",
        title: "Kickoff Notes",
        linkedChatIds: ["chat-1"],
        canManage: true,
        createdAt: "2026-10-08T09:00:00.000Z",
        updatedAt: "2026-10-09T14:30:00.000Z",
      },
    ]);
    mockGetStorageChecklists.mockResolvedValue([
      {
        id: "checklist-1",
        familyId: "fam-1",
        originChatId: "chat-1",
        createdBy: "u-1",
        title: "Launch Checklist",
        category: "general",
        linkedChatIds: ["chat-1"],
        canManage: true,
        items: [],
        totalItems: 4,
        completedItems: 2,
        createdAt: "2026-10-08T10:00:00.000Z",
        updatedAt: "2026-10-09T15:00:00.000Z",
      },
    ]);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("renders canvases and checklists and supports filtering", async () => {
    await renderNotesPage();

    expect(container.textContent).toContain("Kickoff Notes");
    expect(container.textContent).toContain("Launch Checklist");
    expect(container.textContent).toContain("2/4 done");

    const tabs = Array.from(container.querySelectorAll('[role="tab"]')) as HTMLButtonElement[];
    const canvasesTab = tabs.find((t) => t.textContent === "Canvases")!;
    const todosTab = tabs.find((t) => t.textContent === "To-Dos")!;

    await act(async () => {
      canvasesTab.click();
    });
    expect(container.textContent).toContain("Kickoff Notes");
    expect(container.textContent).not.toContain("Launch Checklist");

    await act(async () => {
      todosTab.click();
    });
    expect(container.textContent).not.toContain("Kickoff Notes");
    expect(container.textContent).toContain("Launch Checklist");
  });

  it("navigates to canvas or checklist when clicked", async () => {
    await renderNotesPage();

    const cards = Array.from(container.querySelectorAll(".notes-card")) as HTMLButtonElement[];
    const canvasCard = cards.find((c) => c.textContent?.includes("Kickoff Notes"))!;
    const todoCard = cards.find((c) => c.textContent?.includes("Launch Checklist"))!;

    await act(async () => {
      canvasCard.click();
    });
    expect(mockNavigate).toHaveBeenCalledWith("/app/canvas/canvas-1");

    await act(async () => {
      todoCard.click();
    });
    expect(mockNavigate).toHaveBeenCalledWith("/app/checklist/checklist-1");
  });

  it("creates a new canvas and navigates to it", async () => {
    mockCreateCanvas.mockResolvedValue({ id: "canvas-new" });
    await renderNotesPage();

    const triggerBtn = container.querySelector(".notes-create-trigger") as HTMLButtonElement;
    await act(async () => {
      triggerBtn.click();
    });

    const newCanvasBtn = Array.from(container.querySelectorAll('[role="menuitem"]')).find((b) =>
      b.textContent?.includes("New Canvas")
    ) as HTMLButtonElement;

    await act(async () => {
      newCanvasBtn.click();
    });
    expect(mockCreateCanvas).toHaveBeenCalledWith("test-token", "chat-1", "Untitled canvas");
    expect(mockNavigate).toHaveBeenCalledWith("/app/canvas/canvas-new");
  });

  it("shows error state and retries on failure", async () => {
    mockGetStorageCanvases.mockRejectedValueOnce(new Error("Network error"));
    await renderNotesPage();

    expect(container.textContent).toContain("Failed to load notes");

    mockGetStorageCanvases.mockResolvedValueOnce([]);
    const retryBtn = container.querySelector(".notes-retry-btn") as HTMLButtonElement;
    await act(async () => {
      retryBtn.click();
    });
    expect(container.textContent).toContain("Launch Checklist");
  });

  it("aligns toolbar controls to 40px, left-aligns create menu items, and disables create button hover shift", () => {
    const css = readCssSource(resolve(process.cwd(), "src/styles/notes-page.css"));

    const filtersRule = css.match(/\.notes-filters\s*\{([^}]*)\}/)?.[1] ?? "";
    const searchRule = css.match(/\.notes-search\s*\{([^}]*)\}/)?.[1] ?? "";
    const triggerRule = css.match(/\.notes-create-trigger\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(filtersRule).toContain("height: 40px;");
    expect(searchRule).toContain("height: 40px;");
    expect(triggerRule).toContain("height: 40px;");

    const triggerHoverRule = css.match(/\.notes-create-trigger:hover:not\(:disabled\)\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(triggerHoverRule).toContain("background: var(--accent-primary);");
    expect(triggerHoverRule).toContain("opacity: 1;");
    expect(triggerHoverRule).toContain("transform: none;");

    const triggerFocusRule = css.match(/\.notes-create-trigger:focus-visible\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(triggerFocusRule).toContain("outline:");

    const menuItemRule = css.match(/\.notes-create-menu-item\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(menuItemRule).toContain("justify-content: flex-start;");
    expect(menuItemRule).toContain("text-align: left;");
  });

  it("keeps the mobile create button on the far right beside a flexible search field", () => {
    const css = readCssSource(resolve(process.cwd(), "src/styles/notes-page.css"));
    const mobileToolbarRightRule = css.match(/@media \(max-width: 768px\)[\s\S]*?\.notes-toolbar-right\s*\{([^}]*)\}/)?.[1] ?? "";
    const mobileSearchRule = css.match(/@media \(max-width: 768px\)[\s\S]*?\.notes-search\s*\{([^}]*)\}/)?.[1] ?? "";
    const mobileCreateRule = css.match(/@media \(max-width: 768px\)[\s\S]*?\.notes-create-dropdown\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(mobileToolbarRightRule).toContain("grid-template-columns: minmax(0, 1fr) auto;");
    expect(mobileToolbarRightRule).toContain("width: 100%;");
    expect(mobileSearchRule).toContain("min-width: 0;");
    expect(mobileCreateRule).toContain("justify-self: end;");
  });
});
