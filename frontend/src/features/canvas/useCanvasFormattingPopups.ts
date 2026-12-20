import { useCallback, useEffect, useMemo, useState } from "react";

import type { FormattingKind } from "../../composerFormatting";
import { useStrings } from "../../i18n/LanguageContext";
import { applyRichInlineFormatInDom } from "../chats/composer/composerMarkdownEditor";
import {
  applySlashCommand,
  detectSlashTrigger,
  filterSlashCommands,
  type CanvasSlashCommand,
  type SlashTriggerState
} from "./canvasSlashCommands";

export type SelectionToolbarState = {
  top: number;
  left: number;
  activeFormats: Set<FormattingKind>;
};

function getActiveFormatsForSelection(editor: HTMLElement): Set<FormattingKind> {
  const active = new Set<FormattingKind>();
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return active;

  let node: Node | null = selection.getRangeAt(0).commonAncestorContainer;
  if (node.nodeType === Node.TEXT_NODE) {
    node = node.parentElement;
  }

  while (node && node !== editor) {
    if (node instanceof HTMLElement) {
      const tag = node.tagName;
      if (tag === "STRONG" || tag === "B") active.add("bold");
      if (tag === "EM" || tag === "I") active.add("italic");
      if (tag === "U") active.add("underline");
      if (tag === "S" || tag === "DEL" || tag === "STRIKE") active.add("strikethrough");
      if (tag === "CODE" && !node.closest("pre")) active.add("code");
    }
    node = node.parentElement;
  }

  return active;
}

function isEditorEmpty(editor: HTMLElement | null): boolean {
  if (!editor) return false;
  const text = (editor.textContent ?? "").replace(/\u200b/g, "").trim();
  if (text.length > 0) return false;
  return !editor.querySelector("hr, pre, ul, ol, blockquote, h1, h2, h3");
}

export function useCanvasFormattingPopups(
  editorRef: React.RefObject<HTMLDivElement | null>,
  onSave: (editor: HTMLDivElement) => void
) {
  const copy = useStrings().auditUi;
  const [isEmpty, setIsEmpty] = useState(false);
  const [slashState, setSlashState] = useState<SlashTriggerState | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [selectionState, setSelectionState] = useState<SelectionToolbarState | null>(null);

  const filteredCommands = useMemo(() => {
    if (!slashState) return [];
    return filterSlashCommands(slashState.query, copy);
  }, [slashState, copy]);

  const updateEmptyState = useCallback((editor: HTMLElement | null) => {
    setIsEmpty(isEditorEmpty(editor));
  }, []);

  const refreshSelectionToolbar = useCallback(() => {
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection || selection.rangeCount === 0 || selection.isCollapsed) {
      setSelectionState(null);
      return;
    }

    const range = selection.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer)) {
      setSelectionState(null);
      return;
    }

    const selectedText = selection.toString().trim();
    if (!selectedText) {
      setSelectionState(null);
      return;
    }

    const rect =
      typeof range.getBoundingClientRect === "function"
        ? range.getBoundingClientRect()
        : new DOMRect();
    if (rect.width === 0 && rect.height === 0) {
      setSelectionState(null);
      return;
    }

    setSelectionState({
      top: Math.max(8, rect.top - 46),
      left: Math.max(12, rect.left + rect.width / 2),
      activeFormats: getActiveFormatsForSelection(editor)
    });
  }, [editorRef]);

  useEffect(() => {
    const handleSelectionChange = () => {
      refreshSelectionToolbar();
    };
    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest(".canvas-slash-menu, .canvas-selection-toolbar")) return;
      setSlashState(null);
    };

    window.document.addEventListener("selectionchange", handleSelectionChange);
    window.document.addEventListener("mousedown", handleMouseDown);
    return () => {
      window.document.removeEventListener("selectionchange", handleSelectionChange);
      window.document.removeEventListener("mousedown", handleMouseDown);
    };
  }, [refreshSelectionToolbar]);

  const selectSlashCommand = useCallback(
    (command: CanvasSlashCommand) => {
      const editor = editorRef.current;
      if (!editor || !slashState) return;
      applySlashCommand(editor, command, slashState.range);
      setSlashState(null);
      setSelectedIndex(0);
      updateEmptyState(editor);
      onSave(editor);
    },
    [editorRef, slashState, onSave, updateEmptyState]
  );

  const applyInlineFormat = useCallback(
    (kind: FormattingKind) => {
      const editor = editorRef.current;
      if (!editor) return;
      if (applyRichInlineFormatInDom(editor, kind)) {
        onSave(editor);
        refreshSelectionToolbar();
      }
    },
    [editorRef, onSave, refreshSelectionToolbar]
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>): boolean => {
      if (!slashState) return false;

      if (event.key === "Escape") {
        event.preventDefault();
        setSlashState(null);
        return true;
      }

      if (filteredCommands.length === 0) return false;

      if (event.key === "ArrowDown") {
        event.preventDefault();
        setSelectedIndex((current) => (current + 1) % filteredCommands.length);
        return true;
      }

      if (event.key === "ArrowUp") {
        event.preventDefault();
        setSelectedIndex((current) => (current - 1 + filteredCommands.length) % filteredCommands.length);
        return true;
      }

      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        const chosen = filteredCommands[selectedIndex] ?? filteredCommands[0];
        if (chosen) selectSlashCommand(chosen);
        return true;
      }

      return false;
    },
    [slashState, filteredCommands, selectedIndex, selectSlashCommand]
  );

  const handleInput = useCallback(
    (editor: HTMLElement) => {
      updateEmptyState(editor);
      const nextSlash = detectSlashTrigger(editor);
      setSlashState(nextSlash);
      setSelectedIndex(0);
    },
    [updateEmptyState]
  );

  const handleBlur = useCallback(() => {
    setSelectionState(null);
  }, []);

  return {
    isEmpty,
    slashState,
    filteredCommands,
    selectedIndex,
    setSelectedIndex,
    selectionState,
    handleKeyDown,
    handleInput,
    handleBlur,
    updateEmptyState,
    selectSlashCommand,
    applyInlineFormat
  };
}
