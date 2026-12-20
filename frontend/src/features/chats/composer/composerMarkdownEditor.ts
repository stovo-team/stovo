import { parseStovoMarkdown, type StovoMarkdownNode } from "../../../messageMarkdown";
import type { FormattingKind } from "../../../composerFormatting";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[char] ?? char
  ));
}

function renderInlineNodesToHtml(nodes: StovoMarkdownNode[]): string {
  return nodes.map((node) => {
    switch (node.type) {
      case "text":
        return escapeHtml(node.value);
      case "bold":
        return `<strong>${renderInlineNodesToHtml(node.children)}</strong>`;
      case "italic":
        return `<em>${renderInlineNodesToHtml(node.children)}</em>`;
      case "underline":
        return `<u>${renderInlineNodesToHtml(node.children)}</u>`;
      case "strikethrough":
        return `<s>${renderInlineNodesToHtml(node.children)}</s>`;
      case "code":
        return `<code class="message-inline-code">${renderInlineNodesToHtml(node.children)}</code>`;
      case "spoiler":
        return `<span class="message-spoiler" data-spoiler="true">${renderInlineNodesToHtml(node.children)}</span>`;
      case "link":
        return `<a href="${escapeHtml(node.href)}">${renderInlineNodesToHtml(node.children)}</a>`;
      case "mention":
        return escapeHtml(`@${node.username}`);
      default:
        return "";
    }
  }).join("");
}

function renderBlockNodesToHtml(nodes: StovoMarkdownNode[]): string {
  return nodes.map((node) => {
    switch (node.type) {
      case "heading": {
        const level = Math.min(Math.max(node.level ?? 1, 1), 6);
        const inner = renderInlineNodesToHtml(node.children) || "<br>";
        return `<h${level} class="message-heading message-heading-${level}">${inner}</h${level}>`;
      }
      case "quote": {
        const inner = renderInlineNodesToHtml(node.children).replace(/\n/g, "<br>") || "<br>";
        return `<blockquote class="message-quote">${inner}</blockquote>`;
      }
      case "codeBlock": {
        const text = node.children.map((child) => (child.type === "text" ? child.value : "")).join("");
        const langAttr = node.language ? ` data-language="${escapeHtml(node.language)}"` : "";
        return `<pre class="message-code-block"${langAttr}><code>${escapeHtml(text) || "<br>"}</code></pre>`;
      }
      case "list": {
        const tag = node.ordered ? "ol" : "ul";
        const cls = node.ordered ? "message-list message-list-ordered" : "message-list message-list-unordered";
        return `<${tag} class="${cls}">${renderBlockNodesToHtml(node.children)}</${tag}>`;
      }
      case "listItem": {
        const inlineChildren = node.children.filter((child) => child.type !== "list");
        const nestedLists = node.children.filter((child) => child.type === "list");
        const inlineHtml = renderInlineNodesToHtml(inlineChildren) || (nestedLists.length === 0 ? "<br>" : "");
        const nestedHtml = renderBlockNodesToHtml(nestedLists);
        if (typeof node.checked === "boolean") {
          return `<li class="message-list-item message-task-item" data-task="true" data-checked="${node.checked ? "true" : "false"}">${inlineHtml}${nestedHtml}</li>`;
        }
        return `<li class="message-list-item">${inlineHtml}${nestedHtml}</li>`;
      }
      case "paragraph": {
        const inner = renderInlineNodesToHtml(node.children).replace(/\n/g, "<br>") || "<br>";
        return `<p>${inner}</p>`;
      }
      default:
        return "";
    }
  }).join("");
}

const BLOCK_NODE_TYPES = new Set<StovoMarkdownNode["type"]>([
  "heading",
  "quote",
  "codeBlock",
  "list",
  "paragraph"
]);

export function markdownToComposerHtml(markdown: string): string {
  if (!markdown) return "";
  const nodes = parseStovoMarkdown(markdown);
  const hasBlocks = nodes.some((node) => BLOCK_NODE_TYPES.has(node.type));
  if (hasBlocks) {
    return renderBlockNodesToHtml(nodes);
  }
  return markdown.split("\n").map((line) => {
    if (!line) return "<p><br></p>";
    const inlineNodes = parseStovoMarkdown(line);
    return `<p>${renderInlineNodesToHtml(inlineNodes) || "<br>"}</p>`;
  }).join("");
}

function serializeInlineNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent ?? "").replace(/\u00a0/g, " ").replace(/\u200b/g, "");
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return "";
  const el = node as HTMLElement;
  const tag = el.tagName;
  if (tag === "BR") return "\n";
  if (tag === "UL" || tag === "OL") return "";

  const inner = Array.from(el.childNodes).map(serializeInlineNode).join("");
  if (tag === "STRONG" || tag === "B") return inner ? `**${inner}**` : "";
  if (tag === "EM" || tag === "I") return inner ? `_${inner}_` : "";
  if (tag === "U") return inner ? `__${inner}__` : "";
  if (tag === "S" || tag === "DEL" || tag === "STRIKE") return inner ? `~~${inner}~~` : "";
  if (tag === "CODE") return inner ? `\`${inner}\`` : "";
  if (el.dataset.spoiler === "true" || el.classList.contains("message-spoiler")) {
    return inner ? `||${inner}||` : "";
  }
  if (tag === "A") {
    const href = el.getAttribute("href");
    if (href && inner && href !== inner) {
      return `[${inner}](${href})`;
    }
    return inner;
  }
  return inner;
}

function serializeListElement(listEl: HTMLElement, depth: number): string {
  const ordered = listEl.tagName === "OL";
  const indent = "\t".repeat(depth);
  const items = Array.from(listEl.children).filter((child): child is HTMLElement => child.tagName === "LI");
  return items.map((li, index) => {
    const inlineParts: string[] = [];
    const sublists: HTMLElement[] = [];
    for (const child of Array.from(li.childNodes)) {
      if (child.nodeType === Node.ELEMENT_NODE && ((child as HTMLElement).tagName === "UL" || (child as HTMLElement).tagName === "OL")) {
        sublists.push(child as HTMLElement);
      } else {
        inlineParts.push(serializeInlineNode(child));
      }
    }
    const text = inlineParts.join("").replace(/\n+$/g, "");
    let marker = ordered ? `${index + 1}. ` : "- ";
    if (!ordered && li.dataset.task === "true") {
      marker = li.dataset.checked === "true" ? "- [x] " : "- [ ] ";
    }
    const line = `${indent}${marker}${text}`;
    if (sublists.length === 0) return line;
    const nested = sublists.map((sub) => serializeListElement(sub, depth + 1)).join("\n");
    return `${line}\n${nested}`;
  }).join("\n");
}

export function composerHtmlToMarkdown(root: HTMLElement): string {
  const blocks: string[] = [];
  let inlineBuffer: string[] = [];

  const flushInlineBuffer = () => {
    if (inlineBuffer.length === 0) return;
    const joined = inlineBuffer.join("").replace(/\n+$/g, "");
    if (joined) blocks.push(joined);
    inlineBuffer = [];
  };

  for (const child of Array.from(root.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      const val = (child.textContent ?? "").replace(/\u00a0/g, " ").replace(/\u200b/g, "");
      if (val) inlineBuffer.push(val);
      continue;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue;
    const el = child as HTMLElement;
    const tag = el.tagName;

    const headingMatch = /^H([1-6])$/.exec(tag);
    if (headingMatch) {
      flushInlineBuffer();
      const text = Array.from(el.childNodes).map(serializeInlineNode).join("").replace(/\n+$/g, "");
      blocks.push(`${"#".repeat(Number(headingMatch[1]))} ${text}`);
      continue;
    }
    if (tag === "UL" || tag === "OL") {
      flushInlineBuffer();
      blocks.push(serializeListElement(el, 0));
      continue;
    }
    if (tag === "BLOCKQUOTE") {
      flushInlineBuffer();
      const text = Array.from(el.childNodes).map(serializeInlineNode).join("").replace(/\n+$/g, "");
      blocks.push(text.split("\n").map((line) => (line ? `> ${line}` : ">")).join("\n"));
      continue;
    }
    if (tag === "PRE") {
      flushInlineBuffer();
      const lang = el.dataset.language ?? "";
      const codeEl = el.querySelector("code");
      const raw = ((codeEl ?? el).textContent ?? "").replace(/\u00a0/g, " ").replace(/\u200b/g, "").replace(/\n+$/g, "");
      blocks.push(`\`\`\`${lang}\n${raw}\n\`\`\``);
      continue;
    }
    if (tag === "P" || tag === "DIV") {
      flushInlineBuffer();
      const text = Array.from(el.childNodes).map(serializeInlineNode).join("").replace(/\n+$/g, "");
      blocks.push(text);
      continue;
    }
    if (tag === "BR") {
      flushInlineBuffer();
      continue;
    }
    inlineBuffer.push(serializeInlineNode(el));
  }

  flushInlineBuffer();
  return blocks.join("\n").replace(/\n+$/g, "");
}

export function moveCaretToEnd(element: HTMLElement): void {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  const isPlaceholderOnly =
    element.childNodes.length === 1 &&
    element.firstChild?.nodeType === Node.ELEMENT_NODE &&
    (element.firstChild as HTMLElement).tagName === "BR";
  if (isPlaceholderOnly) {
    range.setStart(element, 0);
    range.collapse(true);
  } else {
    range.selectNodeContents(element);
    range.collapse(false);
  }
  selection.removeAllRanges();
  selection.addRange(range);
}

export function currentComposerBlock(editor: HTMLElement): HTMLElement | null {
  const node = window.getSelection()?.anchorNode;
  let element = node?.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node?.parentElement ?? null;
  while (element && element.parentElement !== editor) {
    element = element.parentElement;
  }
  return element?.parentElement === editor ? element : null;
}

export function currentListItem(editor: HTMLElement): HTMLLIElement | null {
  const node = window.getSelection()?.anchorNode;
  let element = node?.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node?.parentElement ?? null;
  while (element && element !== editor) {
    if (element.tagName === "LI") return element as HTMLLIElement;
    element = element.parentElement;
  }
  return null;
}

function stripTrailingListBreakNodes(container: Element, beforeNode: Node | null = null): void {
  let cursor = beforeNode ? beforeNode.previousSibling : container.lastChild;
  while (cursor) {
    const prev = cursor.previousSibling;
    if (cursor.nodeType === Node.ELEMENT_NODE && (cursor as HTMLElement).tagName === "BR") {
      cursor.remove();
      cursor = prev;
      continue;
    }
    if (cursor.nodeType === Node.TEXT_NODE) {
      const cleaned = (cursor.textContent ?? "").replace(/\u200b/g, "").replace(/\n+$/g, "");
      if (!cleaned) {
        cursor.remove();
        cursor = prev;
        continue;
      }
      if (cleaned !== cursor.textContent) {
        cursor.textContent = cleaned;
      }
    }
    break;
  }
}

export function indentListItemInDom(editor: HTMLElement, outdent: boolean): boolean {
  const li = currentListItem(editor);
  if (!li) return false;
  const parentList = li.parentElement;
  if (!parentList || (parentList.tagName !== "UL" && parentList.tagName !== "OL")) return false;

  const selection = window.getSelection();
  const savedOffset = selection?.anchorOffset ?? 0;
  const savedNode = selection?.anchorNode ?? null;

  if (!outdent) {
    const prevLi = li.previousElementSibling;
    if (!prevLi || prevLi.tagName !== "LI") return false;
    let sublist = Array.from(prevLi.children).find(
      (child): child is HTMLElement => child.tagName === parentList.tagName
    );
    if (!sublist) {
      sublist = document.createElement(parentList.tagName.toLowerCase());
      sublist.className = parentList.className;
      stripTrailingListBreakNodes(prevLi);
      prevLi.append(sublist);
    } else {
      stripTrailingListBreakNodes(prevLi, sublist);
    }
    sublist.append(li);
  } else {
    const outerLi = parentList.parentElement;
    if (!outerLi || outerLi.tagName !== "LI") return false;
    const outerList = outerLi.parentElement;
    if (!outerList) return false;
    outerList.insertBefore(li, outerLi.nextSibling);
    if (parentList.children.length === 0) {
      parentList.remove();
    }
  }

  if (selection && savedNode && editor.contains(savedNode)) {
    try {
      const range = document.createRange();
      range.setStart(savedNode, Math.min(savedOffset, savedNode.textContent?.length ?? 0));
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
    } catch {
      moveCaretToEnd(li);
    }
  } else {
    moveCaretToEnd(li);
  }
  return true;
}

const INLINE_SHORTCUT_PATTERNS: Array<{
  regex: RegExp;
  create: (text: string) => HTMLElement;
}> = [
  {
    regex: /\*\*([^*]+)\*\*$/,
    create: (text) => {
      const el = document.createElement("strong");
      el.textContent = text;
      return el;
    }
  },
  {
    regex: /(?<!\*)\*([^*]+)\*$/,
    create: (text) => {
      const el = document.createElement("em");
      el.textContent = text;
      return el;
    }
  },
  {
    regex: /__([^_]+)__$/,
    create: (text) => {
      const el = document.createElement("u");
      el.textContent = text;
      return el;
    }
  },
  {
    regex: /~~([^~]+)~~$/,
    create: (text) => {
      const el = document.createElement("s");
      el.textContent = text;
      return el;
    }
  },
  {
    regex: /\|\|([^|]+)\|\|$/,
    create: (text) => {
      const el = document.createElement("span");
      el.className = "message-spoiler";
      el.dataset.spoiler = "true";
      el.textContent = text;
      return el;
    }
  },
  {
    regex: /`([^`]+)`$/,
    create: (text) => {
      const el = document.createElement("code");
      el.className = "message-inline-code";
      el.textContent = text;
      return el;
    }
  }
];

export function applyInlineMarkdownShortcutAtCaret(editor: HTMLElement): boolean {
  const selection = window.getSelection();
  if (!selection || !selection.isCollapsed) return false;
  const anchorNode = selection.anchorNode;
  if (!anchorNode || anchorNode.nodeType !== Node.TEXT_NODE || !editor.contains(anchorNode)) {
    return false;
  }
  let parent = anchorNode.parentElement;
  while (parent && parent !== editor) {
    if (parent.tagName === "PRE" || parent.tagName === "CODE") return false;
    parent = parent.parentElement;
  }

  const text = anchorNode.textContent ?? "";
  const offset = selection.anchorOffset;
  const beforeCaret = text.slice(0, offset);
  const afterCaret = text.slice(offset);

  for (const pattern of INLINE_SHORTCUT_PATTERNS) {
    const match = pattern.regex.exec(beforeCaret);
    if (!match || !match[1]) continue;

    const prefixText = beforeCaret.slice(0, match.index);
    const formattedEl = pattern.create(match[1]);
    const parentNode = anchorNode.parentNode;
    if (!parentNode) return false;

    const beforeNode = prefixText ? document.createTextNode(prefixText) : null;

    if (beforeNode) parentNode.insertBefore(beforeNode, anchorNode);
    parentNode.insertBefore(formattedEl, anchorNode);

    let afterNode: Text;
    let caretOffset: number;
    if (afterCaret) {
      afterNode = document.createTextNode(afterCaret);
      parentNode.insertBefore(afterNode, anchorNode);
      caretOffset = 0;
    } else {
      const exitSpan = document.createElement("span");
      exitSpan.setAttribute("data-inline-exit", "true");
      afterNode = document.createTextNode("\u200b");
      exitSpan.append(afterNode);
      parentNode.insertBefore(exitSpan, anchorNode);
      caretOffset = 1;
    }
    parentNode.removeChild(anchorNode);

    const range = document.createRange();
    range.setStart(afterNode, caretOffset);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    return true;
  }
  return false;
}

export function getComposerSelectionOffsets(
  root: HTMLElement
): { start: number; end: number } | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) {
    return null;
  }

  const measureOffset = (container: Node, offset: number): number => {
    const preRange = document.createRange();
    preRange.selectNodeContents(root);
    preRange.setEnd(container, offset);
    const fragment = preRange.cloneContents();
    const temp = document.createElement("div");
    temp.append(fragment);
    return composerHtmlToMarkdown(temp).length;
  };

  return {
    start: measureOffset(range.startContainer, range.startOffset),
    end: measureOffset(range.endContainer, range.endOffset)
  };
}

export function ensureCurrentLineBlock(editor: HTMLElement): HTMLElement | null {
  const existing = currentComposerBlock(editor);
  if (existing) return existing;
  const selection = window.getSelection();
  const anchorNode = selection?.anchorNode;
  if (!anchorNode) {
    const p = document.createElement("p");
    p.append(document.createElement("br"));
    editor.append(p);
    moveCaretToEnd(p);
    return p;
  }
  if (anchorNode === editor) {
    const p = document.createElement("p");
    p.append(document.createElement("br"));
    editor.append(p);
    moveCaretToEnd(p);
    return p;
  }
  if (anchorNode.nodeType === Node.TEXT_NODE && anchorNode.parentElement === editor) {
    const offset = selection?.anchorOffset ?? 0;
    const p = document.createElement("p");
    editor.insertBefore(p, anchorNode);
    p.append(anchorNode);
    if (selection) {
      const range = document.createRange();
      range.setStart(anchorNode, Math.min(offset, anchorNode.textContent?.length ?? 0));
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
    }
    return p;
  }
  return null;
}

export function splitListItemAtCaret(editor: HTMLElement, li: HTMLLIElement): boolean {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return false;
  const range = selection.getRangeAt(0);
  if (!li.contains(range.startContainer)) return false;

  const tailRange = document.createRange();
  tailRange.setStart(range.endContainer, range.endOffset);
  tailRange.setEnd(li, li.childNodes.length);
  const trailing = tailRange.extractContents();

  // Keep any nested sublist attached to the original item if trailing was empty,
  // otherwise move non-list trailing content into the new sibling list item.
  const newLi = document.createElement("li");
  newLi.className = li.className;
  if (li.dataset.task === "true") {
    newLi.dataset.task = "true";
    newLi.dataset.checked = "false";
  }

  newLi.append(trailing);
  if (!newLi.textContent?.replace(/\u200b/g, "") && !newLi.querySelector("br")) {
    newLi.append(document.createElement("br"));
  }
  if ((li.textContent ?? "").replace(/\u200b/g, "").length > 0) {
    stripTrailingListBreakNodes(li);
  }
  if (!li.textContent?.replace(/\u200b/g, "") && !li.querySelector("br, ul, ol")) {
    li.append(document.createElement("br"));
  }

  li.insertAdjacentElement("afterend", newLi);

  const nextRange = document.createRange();
  if (
    newLi.firstChild &&
    newLi.firstChild.nodeType === Node.TEXT_NODE &&
    (newLi.firstChild.textContent?.length ?? 0) > 0
  ) {
    nextRange.setStart(newLi.firstChild, 0);
  } else {
    nextRange.selectNodeContents(newLi);
    nextRange.collapse(true);
  }
  selection.removeAllRanges();
  selection.addRange(nextRange);
  editor.focus();
  return true;
}

function createInlineElementForKind(kind: FormattingKind): HTMLElement | null {
  switch (kind) {
    case "bold":
      return document.createElement("strong");
    case "italic":
      return document.createElement("em");
    case "underline":
      return document.createElement("u");
    case "strikethrough":
      return document.createElement("s");
    case "code": {
      const code = document.createElement("code");
      code.className = "message-inline-code";
      return code;
    }
    case "spoiler": {
      const span = document.createElement("span");
      span.className = "message-spoiler";
      span.dataset.spoiler = "true";
      return span;
    }
    default:
      return null;
  }
}

function matchesInlineKind(el: HTMLElement, kind: FormattingKind): boolean {
  const tag = el.tagName;
  if (kind === "bold") return tag === "STRONG" || tag === "B";
  if (kind === "italic") return tag === "EM" || tag === "I";
  if (kind === "underline") return tag === "U";
  if (kind === "strikethrough") return tag === "S" || tag === "DEL" || tag === "STRIKE";
  if (kind === "code") return tag === "CODE" && el.parentElement?.tagName !== "PRE";
  if (kind === "spoiler") return el.dataset.spoiler === "true" || el.classList.contains("message-spoiler");
  return false;
}

export function applyRichInlineFormatInDom(editor: HTMLElement, kind: FormattingKind): boolean {
  if (kind === "codeBlock") {
    return toggleRichBlockInDom(editor, "```");
  }
  if (kind === "quote") {
    return toggleRichBlockInDom(editor, "> ");
  }

  editor.focus();
  const selection = window.getSelection();
  if (!selection) return false;
  if (selection.rangeCount === 0 || !editor.contains(selection.anchorNode)) {
    moveCaretToEnd(editor);
  }
  const activeSelection = window.getSelection();
  if (!activeSelection || activeSelection.rangeCount === 0) return false;
  const range = activeSelection.getRangeAt(0);
  if (!editor.contains(range.commonAncestorContainer)) return false;

  // Toggle off if already inside a matching inline tag
  let ancestor: HTMLElement | null =
    range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
      ? (range.commonAncestorContainer as HTMLElement)
      : range.commonAncestorContainer.parentElement;
  while (ancestor && ancestor !== editor) {
    if (matchesInlineKind(ancestor, kind)) {
      const parent = ancestor.parentNode;
      if (!parent) break;
      const firstMoved = ancestor.firstChild;
      const lastMoved = ancestor.lastChild;
      while (ancestor.firstChild) {
        parent.insertBefore(ancestor.firstChild, ancestor);
      }
      parent.removeChild(ancestor);
      if (firstMoved && lastMoved) {
        const nextRange = document.createRange();
        nextRange.setStartBefore(firstMoved);
        nextRange.setEndAfter(lastMoved);
        activeSelection.removeAllRanges();
        activeSelection.addRange(nextRange);
      }
      return true;
    }
    ancestor = ancestor.parentElement;
  }

  const wrapper = createInlineElementForKind(kind);
  if (!wrapper) return false;

  if (range.collapsed) {
    const placeholder = document.createTextNode("\u200b");
    wrapper.append(placeholder);
    range.insertNode(wrapper);
    const nextRange = document.createRange();
    nextRange.setStart(placeholder, 1);
    nextRange.collapse(true);
    activeSelection.removeAllRanges();
    activeSelection.addRange(nextRange);
    return true;
  }

  const extracted = range.extractContents();
  wrapper.append(extracted);
  range.insertNode(wrapper);
  const nextRange = document.createRange();
  nextRange.selectNodeContents(wrapper);
  activeSelection.removeAllRanges();
  activeSelection.addRange(nextRange);
  return true;
}

export function toggleRichBlockInDom(editor: HTMLElement, prefix: string): boolean {
  editor.focus();
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || !editor.contains(selection.anchorNode)) {
    moveCaretToEnd(editor);
  }

  const li = currentListItem(editor);
  const block = ensureCurrentLineBlock(editor);
  const targetElement = li ?? block;
  if (!targetElement) return false;

  const currentText = (targetElement.textContent ?? "").replace(/\u200b/g, "").replace(/\n+$/g, "");
  const setContent = (el: HTMLElement, text: string) => {
    if (text) {
      el.textContent = text;
    } else {
      el.textContent = "";
      el.append(document.createElement("br"));
    }
  };

  if (prefix === "# " || prefix === "## ") {
    const level = prefix === "# " ? 1 : 2;
    const targetTag = `H${level}`;
    if (block && block.tagName === targetTag) {
      const p = document.createElement("p");
      setContent(p, currentText);
      block.replaceWith(p);
      moveCaretToEnd(p);
      return true;
    }
    const h = document.createElement(`h${level}`);
    h.className = `message-heading message-heading-${level}`;
    setContent(h, currentText);
    if (li && block && (block.tagName === "UL" || block.tagName === "OL")) {
      if (block.children.length === 1) {
        block.replaceWith(h);
      } else {
        li.remove();
        block.insertAdjacentElement("afterend", h);
      }
    } else {
      targetElement.replaceWith(h);
    }
    moveCaretToEnd(h);
    return true;
  }

  if (prefix === "> ") {
    if (block && block.tagName === "BLOCKQUOTE") {
      const p = document.createElement("p");
      setContent(p, currentText);
      block.replaceWith(p);
      moveCaretToEnd(p);
      return true;
    }
    const quote = document.createElement("blockquote");
    quote.className = "message-quote";
    setContent(quote, currentText);
    targetElement.replaceWith(quote);
    moveCaretToEnd(quote);
    return true;
  }

  if (prefix === "```") {
    if (block && block.tagName === "PRE") {
      const p = document.createElement("p");
      setContent(p, currentText);
      block.replaceWith(p);
      moveCaretToEnd(p);
      return true;
    }
    const pre = document.createElement("pre");
    pre.className = "message-code-block";
    const code = document.createElement("code");
    setContent(code, currentText);
    pre.append(code);
    targetElement.replaceWith(pre);
    moveCaretToEnd(code);
    return true;
  }

  if (prefix === "- " || prefix === "1. " || prefix === "- [ ] ") {
    const wantOrdered = prefix === "1. ";
    const wantTask = prefix === "- [ ] ";
    if (li) {
      const parentList = li.parentElement;
      const isSameKind =
        parentList &&
        ((wantOrdered && parentList.tagName === "OL") ||
          (!wantOrdered && parentList.tagName === "UL" && wantTask === (li.dataset.task === "true")));
      if (isSameKind) {
        const p = document.createElement("p");
        setContent(p, currentText);
        if (parentList.children.length === 1) {
          parentList.replaceWith(p);
        } else {
          li.remove();
          parentList.insertAdjacentElement("afterend", p);
        }
        moveCaretToEnd(p);
        return true;
      }
    }
    const list = document.createElement(wantOrdered ? "ol" : "ul");
    list.className = wantOrdered ? "message-list message-list-ordered" : "message-list message-list-unordered";
    const newLi = document.createElement("li");
    newLi.className = wantTask ? "message-list-item message-task-item" : "message-list-item";
    if (wantTask) {
      newLi.dataset.task = "true";
      newLi.dataset.checked = "false";
    }
    setContent(newLi, currentText);
    list.append(newLi);
    targetElement.replaceWith(list);
    moveCaretToEnd(newLi);
    return true;
  }

  return false;
}
