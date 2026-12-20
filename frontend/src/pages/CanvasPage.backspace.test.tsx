import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getCanvas: vi.fn(), getDocument: vi.fn() }));
vi.mock("../api/canvas", () => ({
  getCanvas: mocks.getCanvas,
  getCanvasDocument: mocks.getDocument,
  appendCanvasDocumentUpdate: vi.fn().mockResolvedValue({}),
  renameCanvas: vi.fn(),
  linkCanvas: vi.fn(),
}));
vi.mock("@excalidraw/excalidraw", () => ({ Excalidraw: () => <div>Drawing editor</div> }));
vi.mock("react-router-dom", () => ({ useParams: () => ({ canvasId: "canvas-1" }), useNavigate: () => vi.fn() }));
vi.mock("socket.io-client", () => ({ io: () => ({ on: vi.fn(), emit: vi.fn(), disconnect: vi.fn() }) }));
vi.mock("../auth/AuthContext", () => ({ useAuth: () => ({ accessToken: "token", currentUser: { id: "owner" } }) }));
vi.mock("../components/BackButton", () => ({ BackButton: () => null }));
vi.mock("../features/chats/conversation/MessageDialogs", () => ({ ForwardChatDialog: () => null }));
vi.mock("../i18n/LanguageContext", () => ({
  useStrings: () => ({
    auditUi: {
      openingCanvas: "Opening canvas",
      canvasUnavailable: "Unavailable",
      canvasName: "Canvas name",
      insertIntoCanvas: "Insert into canvas",
      whiteboard: "Whiteboard",
      canvasDocument: "Canvas document",
    },
  }),
}));

import CanvasPage from "./CanvasPage";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | undefined;
let container: HTMLDivElement;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  mocks.getCanvas.mockReset();
  mocks.getDocument.mockReset();
});

async function mountEditor(): Promise<HTMLDivElement> {
  mocks.getCanvas.mockResolvedValue({ id: "canvas-1", title: "Planning board", canManage: true });
  mocks.getDocument.mockResolvedValue({ updates: [] });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(<CanvasPage />);
  });
  const editor = container.querySelector<HTMLDivElement>(".canvas-markdown-editor");
  expect(editor).not.toBeNull();
  return editor!;
}

function selectAllIn(element: HTMLElement) {
  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(element);
  selection?.removeAllRanges();
  selection?.addRange(range);
}

it("clears all selected content on Backspace after Ctrl+A when starting with a heading", async () => {
  const editor = await mountEditor();
  editor.innerHTML = '<h1 class="message-heading message-heading-1">Planning Notes</h1><p>Body</p>';
  selectAllIn(editor);

  await act(async () => {
    editor.dispatchEvent(new KeyboardEvent("keydown", { key: "Backspace", bubbles: true, cancelable: true }));
  });

  expect(editor.innerHTML).toBe("<p><br></p>");
  const selection = window.getSelection();
  expect(selection?.isCollapsed).toBe(true);
  expect(selection?.anchorNode?.nodeName).toBe("P");
});

it("clears all selected content on Delete after Ctrl+A when starting with a list", async () => {
  const editor = await mountEditor();
  editor.innerHTML = '<ul class="message-list message-list-unordered"><li class="message-list-item">Item 1</li></ul><p>Body</p>';
  selectAllIn(editor);

  await act(async () => {
    editor.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true, cancelable: true }));
  });

  expect(editor.innerHTML).toBe("<p><br></p>");
  const selection = window.getSelection();
  expect(selection?.isCollapsed).toBe(true);
  expect(selection?.anchorNode?.nodeName).toBe("P");
});

it("removes a trailing empty paragraph on Backspace and places caret on the first line", async () => {
  const editor = await mountEditor();
  editor.innerHTML = "<p><br></p><p><br></p>";
  const secondP = editor.children[1] as HTMLElement;
  const selection = window.getSelection();
  const range = document.createRange();
  range.setStart(secondP, 0);
  range.collapse(true);
  selection?.removeAllRanges();
  selection?.addRange(range);

  await act(async () => {
    editor.dispatchEvent(new KeyboardEvent("keydown", { key: "Backspace", bubbles: true, cancelable: true }));
  });

  expect(editor.innerHTML).toBe("<p><br></p>");
  expect(window.getSelection()?.isCollapsed).toBe(true);
  expect(editor.firstElementChild?.contains(window.getSelection()?.anchorNode ?? null)).toBe(true);
});

it("clears all selected content on Backspace when Ctrl+A selects inner text nodes", async () => {
  const editor = await mountEditor();
  editor.innerHTML = '<h1 class="message-heading message-heading-1">Title</h1><p>Body</p>';
  const firstText = editor.firstElementChild!.firstChild!;
  const lastText = editor.lastElementChild!.firstChild!;
  const selection = window.getSelection();
  const range = document.createRange();
  range.setStart(firstText, 0);
  range.setEnd(lastText, lastText.textContent!.length);
  selection?.removeAllRanges();
  selection?.addRange(range);

  await act(async () => {
    editor.dispatchEvent(new KeyboardEvent("keydown", { key: "Backspace", bubbles: true, cancelable: true }));
  });

  expect(editor.innerHTML).toBe("<p><br></p>");
  expect(window.getSelection()?.isCollapsed).toBe(true);
  expect(window.getSelection()?.anchorNode?.nodeName).toBe("P");
});
