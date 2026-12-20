import type { LucideIcon } from "lucide-react";
import {
  Code2,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  ListTodo,
  Minus,
  Quote
} from "lucide-react";

import {
  ensureCurrentLineBlock,
  moveCaretToEnd,
  toggleRichBlockInDom
} from "../chats/composer/composerMarkdownEditor";

export type CanvasSlashCommandId =
  | "h1"
  | "h2"
  | "h3"
  | "bulletList"
  | "numberedList"
  | "checklist"
  | "quote"
  | "codeBlock"
  | "divider";

export type CanvasSlashCommand = {
  id: CanvasSlashCommandId;
  labelKey:
    | "canvasSlashHeading1"
    | "canvasSlashHeading2"
    | "canvasSlashHeading3"
    | "canvasSlashBulletList"
    | "canvasSlashNumberedList"
    | "canvasSlashChecklist"
    | "canvasSlashQuote"
    | "canvasSlashCodeBlock"
    | "canvasSlashDivider";
  shortcut: string;
  keywords: string[];
  icon: LucideIcon;
  prefix?: string;
};

export const CANVAS_SLASH_COMMANDS: CanvasSlashCommand[] = [
  {
    id: "h1",
    labelKey: "canvasSlashHeading1",
    shortcut: "#",
    keywords: ["h1", "heading", "title", "заголовок"],
    icon: Heading1,
    prefix: "# "
  },
  {
    id: "h2",
    labelKey: "canvasSlashHeading2",
    shortcut: "##",
    keywords: ["h2", "heading", "subtitle", "заголовок"],
    icon: Heading2,
    prefix: "## "
  },
  {
    id: "h3",
    labelKey: "canvasSlashHeading3",
    shortcut: "###",
    keywords: ["h3", "heading", "заголовок"],
    icon: Heading3,
    prefix: "### "
  },
  {
    id: "bulletList",
    labelKey: "canvasSlashBulletList",
    shortcut: "-",
    keywords: ["list", "bullet", "ul", "список"],
    icon: List,
    prefix: "- "
  },
  {
    id: "numberedList",
    labelKey: "canvasSlashNumberedList",
    shortcut: "1.",
    keywords: ["list", "numbered", "ordered", "ol", "нумерованный"],
    icon: ListOrdered,
    prefix: "1. "
  },
  {
    id: "checklist",
    labelKey: "canvasSlashChecklist",
    shortcut: "- [ ]",
    keywords: ["todo", "check", "checklist", "task", "задачи"],
    icon: ListTodo,
    prefix: "- [ ] "
  },
  {
    id: "quote",
    labelKey: "canvasSlashQuote",
    shortcut: ">",
    keywords: ["quote", "blockquote", "цитата"],
    icon: Quote,
    prefix: "> "
  },
  {
    id: "codeBlock",
    labelKey: "canvasSlashCodeBlock",
    shortcut: "```",
    keywords: ["code", "pre", "snippet", "код"],
    icon: Code2,
    prefix: "```"
  },
  {
    id: "divider",
    labelKey: "canvasSlashDivider",
    shortcut: "---",
    keywords: ["divider", "hr", "line", "separator", "разделитель"],
    icon: Minus
  }
];

export type SlashTriggerState = {
  query: string;
  range: Range;
  top: number;
  left: number;
};

export function detectSlashTrigger(editor: HTMLElement): SlashTriggerState | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || !selection.isCollapsed) return null;

  const caretRange = selection.getRangeAt(0);
  if (!editor.contains(caretRange.startContainer)) return null;

  const container = caretRange.startContainer;
  if (container.nodeType !== Node.TEXT_NODE) return null;

  const parentElement = container.parentElement;
  if (parentElement?.closest("pre, code")) return null;

  const textBeforeCaret = (container.textContent ?? "").slice(0, caretRange.startOffset);
  const match = /(?:^|\s)(\/([^\s/]*))$/u.exec(textBeforeCaret);
  if (!match) return null;

  const fullSlashToken = match[1];
  const query = match[2];
  const slashStartOffset = caretRange.startOffset - fullSlashToken.length;

  const triggerRange = window.document.createRange();
  triggerRange.setStart(container, slashStartOffset);
  triggerRange.setEnd(container, caretRange.startOffset);

  const rect =
    typeof triggerRange.getBoundingClientRect === "function"
      ? triggerRange.getBoundingClientRect()
      : new DOMRect();
  const fallbackRect = editor.getBoundingClientRect();
  const top = rect.height > 0 ? rect.bottom + 6 : fallbackRect.top + 36;
  const left = rect.width > 0 || rect.left > 0 ? rect.left : fallbackRect.left + 16;

  return { query, range: triggerRange, top, left };
}

export function filterSlashCommands(
  query: string,
  labels: Record<CanvasSlashCommand["labelKey"], string>
): CanvasSlashCommand[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return CANVAS_SLASH_COMMANDS;

  return CANVAS_SLASH_COMMANDS.filter((cmd) => {
    const label = labels[cmd.labelKey].toLowerCase();
    return (
      label.includes(normalized) ||
      cmd.shortcut.toLowerCase().includes(normalized) ||
      cmd.keywords.some((kw) => kw.includes(normalized))
    );
  });
}

function insertDividerAtCaret(editor: HTMLElement) {
  const block = ensureCurrentLineBlock(editor);
  const hr = window.document.createElement("hr");
  const nextParagraph = window.document.createElement("p");
  nextParagraph.append(window.document.createElement("br"));

  if (block && block !== editor) {
    const isEmptyBlock = !(block.textContent ?? "").replace(/\u200b/g, "").trim();
    if (isEmptyBlock) {
      block.replaceWith(hr, nextParagraph);
    } else {
      block.insertAdjacentElement("afterend", nextParagraph);
      block.insertAdjacentElement("afterend", hr);
    }
  } else {
    editor.append(hr, nextParagraph);
  }
  moveCaretToEnd(nextParagraph);
}

export function applySlashCommand(
  editor: HTMLElement,
  command: CanvasSlashCommand,
  triggerRange: Range
): void {
  const selection = window.getSelection();
  if (selection) {
    triggerRange.deleteContents();
    triggerRange.collapse(true);
    selection.removeAllRanges();
    selection.addRange(triggerRange);
  }

  editor.focus();

  if (command.id === "divider") {
    insertDividerAtCaret(editor);
    return;
  }

  if (command.prefix) {
    toggleRichBlockInDom(editor, command.prefix);
  }
}
