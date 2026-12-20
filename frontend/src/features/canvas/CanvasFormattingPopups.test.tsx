import { act, useRef } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LanguageProvider } from "../../i18n/LanguageContext";
import { CanvasSelectionToolbar } from "./CanvasSelectionToolbar";
import { CanvasSlashMenu } from "./CanvasSlashMenu";
import { useCanvasFormattingPopups } from "./useCanvasFormattingPopups";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function TestCanvasEditor({
  initialHtml = "<p><br></p>",
  onSave = vi.fn()
}: {
  initialHtml?: string;
  onSave?: (editor: HTMLElement) => void;
}) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const popups = useCanvasFormattingPopups(editorRef, onSave);

  return (
    <div>
      <div
        ref={editorRef}
        data-testid="canvas-editor"
        contentEditable
        suppressContentEditableWarning
        dangerouslySetInnerHTML={{ __html: initialHtml }}
        onKeyDown={(e) => {
          popups.handleKeyDown(e);
        }}
        onInput={(e) => popups.handleInput(e.currentTarget)}
        onBlur={popups.handleBlur}
      />
      {popups.slashState && (
        <CanvasSlashMenu
          commands={popups.filteredCommands}
          selectedIndex={popups.selectedIndex}
          position={{ top: popups.slashState.top, left: popups.slashState.left }}
          onHoverIndex={popups.setSelectedIndex}
          onSelect={popups.selectSlashCommand}
        />
      )}
      {popups.selectionState && (
        <CanvasSelectionToolbar
          position={{ top: popups.selectionState.top, left: popups.selectionState.left }}
          activeFormats={popups.selectionState.activeFormats}
          onFormat={popups.applyInlineFormat}
        />
      )}
    </div>
  );
}

function setCaretAtEndOfText(textNode: Text) {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.setStart(textNode, textNode.length);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
}

let container: HTMLDivElement | null = null;

afterEach(() => {
  container?.remove();
  container = null;
});

function renderEditor(initialHtml: string, onSave = vi.fn()) {
  container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(
      <LanguageProvider>
        <TestCanvasEditor initialHtml={initialHtml} onSave={onSave} />
      </LanguageProvider>
    );
  });
  return {
    container,
    editor: container.querySelector('[data-testid="canvas-editor"]') as HTMLDivElement
  };
}

describe("Canvas formatting popups", () => {
  it("opens slash menu on '/', filters by query, and applies command on Enter", () => {
    const onSave = vi.fn();
    const { container: rootEl, editor } = renderEditor("<p>/</p>", onSave);
    const textNode = editor.querySelector("p")!.firstChild as Text;
    setCaretAtEndOfText(textNode);

    act(() => {
      editor.dispatchEvent(new InputEvent("input", { bubbles: true }));
    });
    expect(rootEl.querySelector('[role="listbox"]')).not.toBeNull();

    textNode.textContent = "/list";
    setCaretAtEndOfText(textNode);
    act(() => {
      editor.dispatchEvent(new InputEvent("input", { bubbles: true }));
    });

    const options = Array.from(rootEl.querySelectorAll('[role="option"]'));
    expect(options.map((el) => el.textContent)).toEqual([
      expect.stringContaining("Bullet list"),
      expect.stringContaining("Numbered list"),
      expect.stringContaining("Checklist")
    ]);

    act(() => {
      editor.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    });
    act(() => {
      editor.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });

    expect(rootEl.querySelector('[role="listbox"]')).toBeNull();
    expect(editor.querySelector("ol")).not.toBeNull();
    expect(onSave).toHaveBeenCalled();
  });

  it("closes slash menu on Escape", () => {
    const { container: rootEl, editor } = renderEditor("<p>/</p>");
    const textNode = editor.querySelector("p")!.firstChild as Text;
    setCaretAtEndOfText(textNode);

    act(() => {
      editor.dispatchEvent(new InputEvent("input", { bubbles: true }));
    });
    expect(rootEl.querySelector('[role="listbox"]')).not.toBeNull();

    act(() => {
      editor.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(rootEl.querySelector('[role="listbox"]')).toBeNull();
  });

  it("shows selection formatting bubble on non-collapsed selection and applies bold", () => {
    const onSave = vi.fn();
    const { container: rootEl, editor } = renderEditor("<p>Hello world</p>", onSave);
    const textNode = editor.querySelector("p")!.firstChild as Text;
    const range = document.createRange();
    range.setStart(textNode, 0);
    range.setEnd(textNode, 5);
    const origGetBoundingClientRect = Range.prototype.getBoundingClientRect;
    Range.prototype.getBoundingClientRect = () =>
      ({ top: 100, left: 100, width: 50, height: 20, right: 150, bottom: 120, x: 100, y: 100, toJSON: () => ({}) } as DOMRect);

    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);

    act(() => {
      document.dispatchEvent(new Event("selectionchange"));
    });

    Range.prototype.getBoundingClientRect = origGetBoundingClientRect;

    const toolbar = rootEl.querySelector('[role="toolbar"]');
    expect(toolbar).not.toBeNull();

    const boldButton = rootEl.querySelector('[role="toolbar"] button') as HTMLButtonElement;
    act(() => {
      boldButton.click();
    });
    expect(editor.querySelector("strong")).not.toBeNull();
    expect(onSave).toHaveBeenCalled();
  });
});
