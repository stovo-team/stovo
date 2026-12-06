import { parseStovoMarkdown, type StovoMarkdownNode } from "../../../messageMarkdown";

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
  range.selectNodeContents(element);
  range.collapse(false);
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
      prevLi.append(sublist);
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
    const afterNode = document.createTextNode(afterCaret || "\u200b");

    if (beforeNode) parentNode.insertBefore(beforeNode, anchorNode);
    parentNode.insertBefore(formattedEl, anchorNode);
    parentNode.insertBefore(afterNode, anchorNode);
    parentNode.removeChild(anchorNode);

    const range = document.createRange();
    range.setStart(afterNode, afterCaret ? 0 : 1);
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
