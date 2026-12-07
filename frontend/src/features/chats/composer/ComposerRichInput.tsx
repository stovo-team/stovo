import {
  forwardRef,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type ClipboardEvent as ReactClipboardEvent,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type MutableRefObject
} from "react";

import type { FormattingKind } from "../../../composerFormatting";
import {
  applyInlineMarkdownShortcutAtCaret,
  applyRichInlineFormatInDom,
  composerHtmlToMarkdown,
  currentComposerBlock,
  currentListItem,
  ensureCurrentLineBlock,
  getComposerSelectionOffsets,
  indentListItemInDom,
  markdownToComposerHtml,
  moveCaretToEnd,
  splitListItemAtCaret,
  toggleRichBlockInDom
} from "./composerMarkdownEditor";

export type ComposerRichActions = {
  applyFormat: (kind: FormattingKind) => void;
  togglePrefix: (prefix: string) => void;
  indent: (outdent: boolean) => void;
};

export type ComposerRichInputProps = {
  value: string;
  placeholder: string;
  disabled?: boolean;
  maxLength?: number;
  sendOnEnter?: boolean;
  richActionsRef?: MutableRefObject<ComposerRichActions | null>;
  onChange: (value: string) => void;
  onKeyDown: (event: ReactKeyboardEvent<HTMLTextAreaElement>) => void;
  onFocus?: () => void;
  onSelectionUpdate?: () => void;
  onContextMenu?: (event: ReactMouseEvent<HTMLTextAreaElement>) => void;
};

export const ComposerRichInput = forwardRef<HTMLTextAreaElement | null, ComposerRichInputProps>(
  function ComposerRichInput(
    {
      value,
      placeholder,
      disabled = false,
      maxLength = 4000,
      sendOnEnter = true,
      richActionsRef,
      onChange,
      onKeyDown,
      onFocus,
      onSelectionUpdate,
      onContextMenu
    },
    ref
  ) {
    const editorRef = useRef<HTMLDivElement | null>(null);
    const lastEmittedRef = useRef<string>(value);
    const valueRef = useRef<string>(value);
    valueRef.current = value;

    const emitFromDom = (editor: HTMLDivElement) => {
      const next = composerHtmlToMarkdown(editor).slice(0, maxLength);
      if (next === "" && editor.innerHTML !== "") {
        editor.innerHTML = "";
        if (document.activeElement === editor) {
          moveCaretToEnd(editor);
        }
      }
      lastEmittedRef.current = next;
      if (next !== valueRef.current) {
        onChange(next);
      }
    };

    useLayoutEffect(() => {
      const editor = editorRef.current;
      if (!editor) return;
      if (value === "") {
        if (editor.innerHTML !== "") {
          editor.innerHTML = "";
        }
        lastEmittedRef.current = "";
        return;
      }
      if (value === lastEmittedRef.current && editor.innerHTML !== "") {
        return;
      }
      lastEmittedRef.current = value;
      editor.innerHTML = markdownToComposerHtml(value);
      if (document.activeElement === editor && value) {
        moveCaretToEnd(editor);
      }
    }, [value]);

    const maxLengthRef = useRef(maxLength);
    maxLengthRef.current = maxLength;
    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;

    useLayoutEffect(() => {
      const editor = editorRef.current;
      if (!editor) return;
      if (!("setRangeText" in editor)) {
        Object.defineProperties(editor, {
          value: {
            configurable: true,
            get: () => valueRef.current,
            set: (next: string) => {
              lastEmittedRef.current = next;
              editor.innerHTML = markdownToComposerHtml(next);
            }
          },
          selectionStart: {
            configurable: true,
            get: () => getComposerSelectionOffsets(editor)?.start ?? valueRef.current.length
          },
          selectionEnd: {
            configurable: true,
            get: () => getComposerSelectionOffsets(editor)?.end ?? valueRef.current.length
          },
          form: {
            configurable: true,
            get: () => editor.closest("form")
          },
          setSelectionRange: {
            configurable: true,
            value: () => {
              if (document.activeElement === editor) {
                moveCaretToEnd(editor);
              }
            }
          },
          setRangeText: {
            configurable: true,
            value: (replacement: string, start: number, end: number) => {
              const current = valueRef.current;
              const next = (current.slice(0, start) + replacement + current.slice(end)).slice(0, maxLengthRef.current);
              lastEmittedRef.current = next;
              editor.innerHTML = markdownToComposerHtml(next);
              moveCaretToEnd(editor);
              onChangeRef.current(next);
            }
          }
        });
      }
      if (typeof ref === "function") {
        ref(editor as unknown as HTMLTextAreaElement);
      } else if (ref) {
        ref.current = editor as unknown as HTMLTextAreaElement;
      }
    }, [ref]);

    useImperativeHandle(ref, () => editorRef.current as unknown as HTMLTextAreaElement, []);

    useLayoutEffect(() => {
      if (!richActionsRef) return;
      richActionsRef.current = {
        applyFormat(kind: FormattingKind) {
          const editor = editorRef.current;
          if (!editor) return;
          if (applyRichInlineFormatInDom(editor, kind)) {
            emitFromDom(editor);
            onSelectionUpdate?.();
          }
        },
        togglePrefix(prefix: string) {
          const editor = editorRef.current;
          if (!editor) return;
          if (toggleRichBlockInDom(editor, prefix)) {
            emitFromDom(editor);
            onSelectionUpdate?.();
          }
        },
        indent(outdent: boolean) {
          const editor = editorRef.current;
          if (!editor) return;
          if (indentListItemInDom(editor, outdent)) {
            emitFromDom(editor);
            onSelectionUpdate?.();
          }
        }
      };
      return () => {
        richActionsRef.current = null;
      };
    });

    const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
      const editor = event.currentTarget;
      const syntheticEvent = event as unknown as ReactKeyboardEvent<HTMLTextAreaElement>;
      Object.defineProperty(syntheticEvent, "currentTarget", {
        value: {
          form: editor.closest("form"),
          value: valueRef.current,
          closest: (selector: string) => editor.closest(selector)
        },
        configurable: true
      });

      onKeyDown(syntheticEvent);
      if (event.defaultPrevented) return;

      if (event.key === "Tab" && !event.ctrlKey && !event.metaKey && !event.altKey) {
        if (currentListItem(editor)) {
          event.preventDefault();
          if (indentListItemInDom(editor, event.shiftKey)) {
            emitFromDom(editor);
          }
          return;
        }
      }

      if (event.key === " " && !event.nativeEvent.isComposing) {
        const block = ensureCurrentLineBlock(editor);
        if (block && ["P", "DIV"].includes(block.tagName)) {
          const textBeforeSpace = (block.textContent ?? "").replace(/\u200b/g, "");
          const heading = /^(#{1,6})$/u.exec(textBeforeSpace);
          if (heading) {
            event.preventDefault();
            const h = document.createElement(`h${heading[1].length}`);
            h.className = `message-heading message-heading-${heading[1].length}`;
            h.append(document.createElement("br"));
            block.replaceWith(h);
            moveCaretToEnd(h);
            emitFromDom(editor);
            return;
          }
          if (/^[-*+]$/u.test(textBeforeSpace)) {
            event.preventDefault();
            const list = document.createElement("ul");
            list.className = "message-list message-list-unordered";
            const item = document.createElement("li");
            item.className = "message-list-item";
            item.append(document.createElement("br"));
            list.append(item);
            block.replaceWith(list);
            moveCaretToEnd(item);
            emitFromDom(editor);
            return;
          }
          if (/^1[.)]$/u.test(textBeforeSpace)) {
            event.preventDefault();
            const list = document.createElement("ol");
            list.className = "message-list message-list-ordered";
            const item = document.createElement("li");
            item.className = "message-list-item";
            item.append(document.createElement("br"));
            list.append(item);
            block.replaceWith(list);
            moveCaretToEnd(item);
            emitFromDom(editor);
            return;
          }
          if (textBeforeSpace === ">") {
            event.preventDefault();
            const quote = document.createElement("blockquote");
            quote.className = "message-quote";
            quote.append(document.createElement("br"));
            block.replaceWith(quote);
            moveCaretToEnd(quote);
            emitFromDom(editor);
            return;
          }
        }
        const li = currentListItem(editor);
        if (li && li.dataset.task !== "true") {
          const liText = (li.textContent ?? "").replace(/\u200b/g, "");
          if (liText === "[ ]" || liText === "[x]" || liText === "[X]") {
            event.preventDefault();
            li.dataset.task = "true";
            li.dataset.checked = liText.toLowerCase() === "[x]" ? "true" : "false";
            li.className = "message-list-item message-task-item";
            li.textContent = "";
            li.append(document.createElement("br"));
            moveCaretToEnd(li);
            emitFromDom(editor);
            return;
          }
        }
      }

      if (event.key === "Enter" && !event.nativeEvent.isComposing) {
        const isSendTrigger = sendOnEnter
          ? !event.shiftKey && !event.ctrlKey && !event.metaKey
          : event.ctrlKey || event.metaKey;
        if (isSendTrigger) return;

        const block = ensureCurrentLineBlock(editor);
        if (block && ["P", "DIV"].includes(block.tagName)) {
          const fenceMatch = /^```([a-zA-Z0-9_+-]*)$/u.exec((block.textContent ?? "").replace(/\u200b/g, "").trim());
          if (fenceMatch) {
            event.preventDefault();
            const pre = document.createElement("pre");
            pre.className = "message-code-block";
            if (fenceMatch[1]) pre.dataset.language = fenceMatch[1];
            const code = document.createElement("code");
            code.append(document.createElement("br"));
            pre.append(code);
            block.replaceWith(pre);
            moveCaretToEnd(code);
            emitFromDom(editor);
            return;
          }
        }

        if (block && block.tagName === "PRE") {
          event.preventDefault();
          const selection = window.getSelection();
          if (selection && selection.rangeCount > 0) {
            const range = selection.getRangeAt(0);
            range.deleteContents();
            const newlineNode = document.createTextNode("\n");
            range.insertNode(newlineNode);
            range.setStartAfter(newlineNode);
            range.collapse(true);
            selection.removeAllRanges();
            selection.addRange(range);
          }
          emitFromDom(editor);
          return;
        }

        const li = currentListItem(editor);
        if (li) {
          const liText = (li.textContent ?? "").replace(/\u200b/g, "").trim();
          const hasSublist = Boolean(li.querySelector("ul, ol"));
          event.preventDefault();
          if (!liText && !hasSublist) {
            if (!indentListItemInDom(editor, true)) {
              const parentList = li.parentElement;
              const p = document.createElement("p");
              p.append(document.createElement("br"));
              if (parentList && parentList.children.length === 1) {
                parentList.replaceWith(p);
              } else if (parentList) {
                li.remove();
                parentList.insertAdjacentElement("afterend", p);
              }
              moveCaretToEnd(p);
            }
            emitFromDom(editor);
            return;
          }
          if (splitListItemAtCaret(editor, li)) {
            emitFromDom(editor);
          }
          return;
        }
      }
    };

    const handleInput = (event: FormEvent<HTMLDivElement>) => {
      const editor = event.currentTarget;
      applyInlineMarkdownShortcutAtCaret(editor);
      const block = ensureCurrentLineBlock(editor);
      if (block && ["P", "DIV"].includes(block.tagName)) {
        const heading = /^(#{1,6})\s+(.+)$/u.exec((block.textContent ?? "").replace(/\u200b/g, ""));
        if (heading) {
          const h = document.createElement(`h${heading[1].length}`);
          h.className = `message-heading message-heading-${heading[1].length}`;
          h.textContent = heading[2];
          block.replaceWith(h);
          moveCaretToEnd(h);
        }
      }
      emitFromDom(editor);
      onSelectionUpdate?.();
    };

    const handlePaste = (event: ReactClipboardEvent<HTMLDivElement>) => {
      const text = event.clipboardData?.getData("text/plain");
      if (!text) return;
      event.preventDefault();
      const editor = event.currentTarget;
      const start = getComposerSelectionOffsets(editor)?.start ?? valueRef.current.length;
      const end = getComposerSelectionOffsets(editor)?.end ?? valueRef.current.length;
      const current = valueRef.current;
      const next = (current.slice(0, start) + text.replace(/\r\n/g, "\n") + current.slice(end)).slice(0, maxLengthRef.current);
      lastEmittedRef.current = next;
      editor.innerHTML = markdownToComposerHtml(next);
      moveCaretToEnd(editor);
      onChangeRef.current(next);
      onSelectionUpdate?.();
    };

    return (
      <div
        ref={editorRef}
        className={`composer-rich-input${disabled ? " is-disabled" : ""}`}
        contentEditable={!disabled}
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={placeholder}
        data-placeholder={placeholder}
        onFocus={onFocus}
        onKeyDown={handleKeyDown}
        onInput={handleInput}
        onPaste={handlePaste}
        onKeyUp={() => onSelectionUpdate?.()}
        onPointerUp={() => onSelectionUpdate?.()}
        onSelect={() => onSelectionUpdate?.()}
        onContextMenu={(event) => {
          const selection = window.getSelection();
          if (selection && !selection.isCollapsed) {
            event.preventDefault();
            onSelectionUpdate?.();
          }
          onContextMenu?.(event as unknown as ReactMouseEvent<HTMLTextAreaElement>);
        }}
      />
    );
  }
);
