import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import * as Y from "yjs";
import { ChevronDown, Forward, Pencil, Plus } from "lucide-react";

import { useAuth } from "../auth/AuthContext";
import { linkCanvas, renameCanvas } from "../api/canvas";
import { useCanvasDocumentSession, canvasRemoteOrigin as remoteOrigin } from "../features/canvas/useCanvasDocumentSession";
import { CanvasSelectionToolbar } from "../features/canvas/CanvasSelectionToolbar";
import { CanvasSlashMenu } from "../features/canvas/CanvasSlashMenu";
import { useCanvasFormattingPopups } from "../features/canvas/useCanvasFormattingPopups";
import type { Chat } from "../api/chats";
import { getChats } from "../api/chats";
import { ForwardChatDialog } from "../features/chats/conversation/MessageDialogs";
import { BackButton } from "../components/BackButton";
import { useStrings } from "../i18n/LanguageContext";
import {
  applyInlineMarkdownShortcutAtCaret,
  composerHtmlToMarkdown,
  currentListItem,
  ensureCurrentLineBlock,
  indentListItemInDom,
  markdownToComposerHtml,
  moveCaretToEnd,
  splitListItemAtCaret
} from "../features/chats/composer/composerMarkdownEditor";

const Excalidraw = lazy(() => import("../components/CanvasWhiteboardEditor"));


type BlockKind = "markdown" | "whiteboard";
type CanvasBlock = { id: string; kind: BlockKind; record: Y.Map<unknown> };
type ExcalidrawAPI = { updateScene: (scene: { elements: unknown[] }) => void };

function documentBlocks(doc: Y.Doc): CanvasBlock[] {
  const blocks = doc.getArray<Y.Map<unknown>>("blocks");
  return blocks.toArray().flatMap((record) => {
    const id = record.get("id");
    const kind = record.get("kind");
    return typeof id === "string" && (kind === "markdown" || kind === "whiteboard")
      ? [{ id, kind, record: record as Y.Map<unknown> }]
      : [];
  });
}

function createBlock(kind: BlockKind, markdownContent = ""): Y.Map<unknown> {
  const record = new Y.Map<unknown>();
  record.set("id", crypto.randomUUID());
  record.set("kind", kind);
  if (kind === "markdown") record.set("content", new Y.Text(markdownContent));
  if (kind === "whiteboard") record.set("scene", new Y.Text());
  return record;
}

function moveCaretToStart(element: HTMLElement) {
  const selection = window.getSelection();
  if (!selection) return;
  const range = window.document.createRange();
  if (
    element.firstChild &&
    element.firstChild.nodeType === Node.TEXT_NODE &&
    (element.firstChild.textContent?.length ?? 0) > 0
  ) {
    range.setStart(element.firstChild, 0);
  } else {
    range.setStart(element, 0);
  }
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
}

function isFullEditorSelection(editor: HTMLElement): boolean {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return false;
  const range = selection.getRangeAt(0);
  if (!editor.contains(range.commonAncestorContainer)) return false;
  const prefix = window.document.createRange();
  prefix.selectNodeContents(editor);
  prefix.setEnd(range.startContainer, range.startOffset);
  if (prefix.toString().replace(/\u200b/g, "") !== "") return false;
  const suffix = window.document.createRange();
  suffix.selectNodeContents(editor);
  suffix.setStart(range.endContainer, range.endOffset);
  return suffix.toString().replace(/\u200b/g, "") === "";
}

function isCaretAtStartOf(element: HTMLElement): boolean {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || !selection.isCollapsed) return false;
  const range = selection.getRangeAt(0);
  if (!element.contains(range.startContainer)) return false;
  const prefix = window.document.createRange();
  prefix.selectNodeContents(element);
  prefix.setEnd(range.startContainer, range.startOffset);
  return prefix.toString().replace(/\u200b/g, "") === "";
}

function exitListItemToParagraph(li: HTMLLIElement, preserveContent: boolean) {
  const parentList = li.parentElement;
  if (!parentList) return;
  const p = window.document.createElement("p");
  if (preserveContent) {
    const sublists: HTMLElement[] = [];
    for (const child of Array.from(li.childNodes)) {
      if (child.nodeType === Node.ELEMENT_NODE && ((child as HTMLElement).tagName === "UL" || (child as HTMLElement).tagName === "OL")) {
        sublists.push(child as HTMLElement);
      } else {
        p.append(child);
      }
    }
    if (!(p.textContent ?? "").replace(/\u200b/g, "") && !p.querySelector("br")) {
      p.append(window.document.createElement("br"));
    }
    for (const sublist of sublists) li.append(sublist);
  } else {
    p.append(window.document.createElement("br"));
  }

  const children = Array.from(parentList.children);
  const index = children.indexOf(li);
  if (children.length === 1) {
    parentList.replaceWith(p);
  } else if (index === 0) {
    li.remove();
    parentList.insertAdjacentElement("beforebegin", p);
  } else if (index === children.length - 1) {
    li.remove();
    parentList.insertAdjacentElement("afterend", p);
  } else {
    const trailingList = window.document.createElement(parentList.tagName.toLowerCase());
    trailingList.className = parentList.className;
    for (const sibling of children.slice(index + 1)) trailingList.append(sibling);
    li.remove();
    parentList.insertAdjacentElement("afterend", p);
    p.insertAdjacentElement("afterend", trailingList);
  }
  moveCaretToStart(p);
}

function replaceWithHeading(block: HTMLElement, level: number, content: string) {
  const replacement = window.document.createElement(`h${level}`);
  replacement.className = `message-heading message-heading-${level}`;
  replacement.textContent = content;
  if (!content) replacement.append(window.document.createElement("br"));
  block.replaceWith(replacement);
  moveCaretToEnd(replacement);
}

function MarkdownBlock({ record }: { record: Y.Map<unknown> }) {
  const copy = useStrings().auditUi;
  const text = record.get("content") as Y.Text;
  const [value, setValue] = useState(() => text?.toString() ?? "");
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastSavedRef = useRef<string>(value);

  useEffect(() => {
    const update = () => setValue(text?.toString() ?? "");
    text?.observe(update);
    return () => text?.unobserve(update);
  }, [text]);

  useLayoutEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    if (value === lastSavedRef.current && editor.innerHTML !== "") return;
    lastSavedRef.current = value;
    editor.innerHTML = markdownToComposerHtml(value);
    popups.updateEmptyState(editor);
  }, [value]);

  const saveEditor = (editor: HTMLDivElement) => {
    const next = composerHtmlToMarkdown(editor);
    lastSavedRef.current = next;
    text.doc?.transact(() => { text.delete(0, text.length); text.insert(0, next); });
  };

  const popups = useCanvasFormattingPopups(editorRef, saveEditor);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (popups.handleKeyDown(event)) return;
    const editor = event.currentTarget;

    if (event.key === "Tab" && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (currentListItem(editor)) {
        event.preventDefault();
        if (indentListItemInDom(editor, event.shiftKey)) saveEditor(editor);
      }
      return;
    }

    if (event.key === " " && !event.nativeEvent.isComposing) {
      const block = ensureCurrentLineBlock(editor);
      if (block && ["P", "DIV"].includes(block.tagName)) {
        const textBeforeSpace = (block.textContent ?? "").replace(/\u200b/g, "");
        const heading = /^(#{1,6})$/u.exec(textBeforeSpace);
        if (heading) {
          event.preventDefault();
          replaceWithHeading(block, heading[1].length, "");
          saveEditor(editor);
          return;
        }
        if (/^[-*+]$/u.test(textBeforeSpace)) {
          event.preventDefault();
          const list = window.document.createElement("ul");
          list.className = "message-list message-list-unordered";
          const item = window.document.createElement("li");
          item.className = "message-list-item";
          item.append(window.document.createElement("br"));
          list.append(item);
          block.replaceWith(list);
          moveCaretToEnd(item);
          saveEditor(editor);
          return;
        }
        if (/^1[.)]$/u.test(textBeforeSpace)) {
          event.preventDefault();
          const list = window.document.createElement("ol");
          list.className = "message-list message-list-ordered";
          const item = window.document.createElement("li");
          item.className = "message-list-item";
          item.append(window.document.createElement("br"));
          list.append(item);
          block.replaceWith(list);
          moveCaretToEnd(item);
          saveEditor(editor);
          return;
        }
        if (textBeforeSpace === ">") {
          event.preventDefault();
          const quote = window.document.createElement("blockquote");
          quote.className = "message-quote";
          quote.append(window.document.createElement("br"));
          block.replaceWith(quote);
          moveCaretToEnd(quote);
          saveEditor(editor);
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
          li.append(window.document.createElement("br"));
          moveCaretToEnd(li);
          saveEditor(editor);
        }
      }
      return;
    }

    if (event.key === "Enter" && !event.nativeEvent.isComposing && !event.shiftKey && !event.ctrlKey && !event.metaKey) {
      const block = ensureCurrentLineBlock(editor);
      if (block && ["P", "DIV"].includes(block.tagName)) {
        const fenceMatch = /^```([a-zA-Z0-9_+-]*)$/u.exec((block.textContent ?? "").replace(/\u200b/g, "").trim());
        if (fenceMatch) {
          event.preventDefault();
          const pre = window.document.createElement("pre");
          pre.className = "message-code-block";
          if (fenceMatch[1]) pre.dataset.language = fenceMatch[1];
          const code = window.document.createElement("code");
          code.append(window.document.createElement("br"));
          pre.append(code);
          block.replaceWith(pre);
          moveCaretToEnd(code);
          saveEditor(editor);
          return;
        }
      }

      if (block && block.tagName === "PRE") {
        event.preventDefault();
        const selection = window.getSelection();
        if (selection && selection.rangeCount > 0) {
          const range = selection.getRangeAt(0);
          range.deleteContents();
          const newlineNode = window.document.createTextNode("\n");
          range.insertNode(newlineNode);
          range.setStartAfter(newlineNode);
          range.collapse(true);
          selection.removeAllRanges();
          selection.addRange(range);
        }
        saveEditor(editor);
        return;
      }

      if (block && /^H[1-6]$/.test(block.tagName)) {
        const selection = window.getSelection();
        if (selection && selection.rangeCount > 0 && block.contains(selection.anchorNode)) {
          event.preventDefault();
          const range = selection.getRangeAt(0);
          const tailRange = window.document.createRange();
          tailRange.setStart(range.endContainer, range.endOffset);
          tailRange.setEnd(block, block.childNodes.length);
          const trailing = tailRange.extractContents();
          const p = window.document.createElement("p");
          p.append(trailing);
          if (!(p.textContent ?? "").replace(/\u200b/g, "") && !p.querySelector("br")) {
            p.append(window.document.createElement("br"));
          }
          if (!(block.textContent ?? "").replace(/\u200b/g, "") && !block.querySelector("br")) {
            block.append(window.document.createElement("br"));
          }
          block.insertAdjacentElement("afterend", p);
          moveCaretToStart(p);
          saveEditor(editor);
          return;
        }
      }

      const li = currentListItem(editor);
      if (li) {
        const liText = (li.textContent ?? "").replace(/\u200b/g, "").trim();
        const hasSublist = Boolean(li.querySelector("ul, ol"));
        event.preventDefault();
        if (!liText && !hasSublist) {
          if (!indentListItemInDom(editor, true)) {
            exitListItemToParagraph(li, false);
          }
          saveEditor(editor);
          return;
        }
        if (splitListItemAtCaret(editor, li)) {
          saveEditor(editor);
        }
        return;
      }
      return;
    }

    if ((event.key === "Backspace" || event.key === "Delete") && !event.nativeEvent.isComposing && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (isFullEditorSelection(editor)) {
        event.preventDefault();
        const p = window.document.createElement("p");
        p.append(window.document.createElement("br"));
        editor.replaceChildren(p);
        moveCaretToStart(p);
        saveEditor(editor);
        return;
      }
    }

    if (event.key === "Backspace" && !event.nativeEvent.isComposing && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const li = currentListItem(editor);
      if (li && isCaretAtStartOf(li)) {
        event.preventDefault();
        if (!indentListItemInDom(editor, true)) {
          exitListItemToParagraph(li, true);
        }
        saveEditor(editor);
        return;
      }

      const block = ensureCurrentLineBlock(editor);
      if (block && (/^H[1-6]$/.test(block.tagName) || block.tagName === "BLOCKQUOTE") && isCaretAtStartOf(block)) {
        event.preventDefault();
        const p = window.document.createElement("p");
        while (block.firstChild) p.append(block.firstChild);
        if (!(p.textContent ?? "").replace(/\u200b/g, "") && !p.querySelector("br")) {
          p.append(window.document.createElement("br"));
        }
        block.replaceWith(p);
        moveCaretToStart(p);
        saveEditor(editor);
        return;
      }

      if (
        block &&
        block.tagName === "P" &&
        isCaretAtStartOf(block) &&
        !(block.textContent ?? "").replace(/\u200b/g, "") &&
        block.previousElementSibling instanceof HTMLElement
      ) {
        event.preventDefault();
        const prev = block.previousElementSibling;
        block.remove();
        if (!(prev.textContent ?? "").replace(/\u200b/g, "")) {
          moveCaretToStart(prev);
        } else {
          moveCaretToEnd(prev);
        }
        saveEditor(editor);
      }
    }
  };

  const handleInput = (event: React.FormEvent<HTMLDivElement>) => {
    const editor = event.currentTarget;
    applyInlineMarkdownShortcutAtCaret(editor);
    const block = ensureCurrentLineBlock(editor);
    const heading = block && /^(#{1,6})\s+(.*)$/u.exec((block.textContent ?? "").replace(/\u200b/g, ""));
    if (block && heading && ["P", "DIV"].includes(block.tagName)) {
      replaceWithHeading(block, heading[1].length, heading[2]);
    }
    saveEditor(editor);
    popups.handleInput(editor);
  };

  if (!text) return null;
  return (
    <section className="canvas-markdown-block">
      <div
        ref={editorRef}
        className="canvas-markdown-editor"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-label={copy.canvasDocument}
        aria-multiline="true"
        data-empty={popups.isEmpty ? "true" : "false"}
        data-placeholder={copy.canvasSlashPlaceholder}
        onKeyDown={handleKeyDown}
        onInput={handleInput}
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
    </section>
  );
}

function WhiteboardBlock({ record }: { record: Y.Map<unknown> }) {
  const copy = useStrings().auditUi;
  const key = "scene";
  const [revision, setRevision] = useState(0);
  const apiRef = useRef<ExcalidrawAPI | null>(null);
  const sceneText = record.get(key) as Y.Text | undefined;

  useEffect(() => {
    if (!sceneText) return;
    const update = (_event: Y.YTextEvent, transaction: Y.Transaction) => {
      // Local changes already exist in Excalidraw. Applying them back through
      // updateScene interrupts an active pointer stroke and can reset it.
      if (transaction.origin !== remoteOrigin) return;
      setRevision((current) => current + 1);
      try { apiRef.current?.updateScene({ elements: JSON.parse(sceneText.toString()) }); } catch { /* keep the editor usable if a stale scene is received */ }
    };
    sceneText.observe(update);
    return () => sceneText.unobserve(update);
  }, [sceneText]);

  const elements = useMemo(() => {
    try { return sceneText?.toString() ? JSON.parse(sceneText.toString()) : []; } catch { return []; }
  }, [sceneText, revision]);

  if (!sceneText) return null;

  return (
    <section className="canvas-block canvas-whiteboard-block">
      <header><Pencil size={17} /> <strong>{copy.whiteboard}</strong><small>{copy.liveDrawing}</small></header>
      <div className="canvas-excalidraw">
        <Suspense fallback={<p role="status">{copy.openingCanvas}</p>}>
        <Excalidraw
          excalidrawAPI={(api) => { apiRef.current = api as unknown as ExcalidrawAPI; }}
          initialData={{ elements }}
          onChange={(nextElements) => {
            const next = JSON.stringify(nextElements);
            if (sceneText.toString() === next) return;
            sceneText.doc?.transact(() => { sceneText.delete(0, sceneText.length); sceneText.insert(0, next); });
          }}
        />
        </Suspense>
      </div>
    </section>
  );
}

export default function CanvasPage() {
  const strings = useStrings();
  const copy = strings.auditUi;
  const { canvasId = "" } = useParams();
  const navigate = useNavigate();
  const { accessToken, currentUser } = useAuth();
  const { canvas, setCanvas, document, blocksRevision, error, setError, draftError, retryDraft } = useCanvasDocumentSession(canvasId, accessToken, currentUser?.id, navigate);
  const [shareOpen, setShareOpen] = useState(false);
  const [forwardChatIds, setForwardChatIds] = useState<string[]>([]);
  const [insertOpen, setInsertOpen] = useState(false);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [chats, setChats] = useState<Chat[]>([]);
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const titleEditActiveRef = useRef(false);
  useEffect(() => {
    if (!accessToken || !shareOpen) return;
    void getChats(accessToken).then(setChats).catch(() => undefined);
  }, [accessToken, shareOpen]);

  const blocks = useMemo(() => document ? documentBlocks(document) : [], [document, blocksRevision]);
  const addWhiteboard = () => {
    document?.transact(() => document.getArray<Y.Map<unknown>>("blocks").push([createBlock("whiteboard")]));
    setInsertOpen(false);
  };
  const startTitleEdit = () => {
    if (!canvas?.canManage) return;
    setTitleDraft(canvas.title);
    titleEditActiveRef.current = true;
    setIsEditingTitle(true);
  };
  const focusBodyTopLine = () => {
    const editor = workspaceRef.current?.querySelector<HTMLDivElement>(".canvas-markdown-editor");
    if (!editor) return;
    editor.focus();
    const first = editor.firstElementChild as HTMLElement | null;
    if (first && first.tagName === "P" && !(first.textContent ?? "").replace(/\u200b/g, "").trim()) {
      moveCaretToStart(first);
      return;
    }
    const p = window.document.createElement("p");
    p.append(window.document.createElement("br"));
    editor.prepend(p);
    moveCaretToStart(p);
    editor.dispatchEvent(new InputEvent("input", { bubbles: true }));
  };
  const saveTitle = async (focusBody = false) => {
    if (!titleEditActiveRef.current) return;
    titleEditActiveRef.current = false;
    setIsEditingTitle(false);
    if (focusBody) focusBodyTopLine();
    if (!canvas || !accessToken) return;
    const title = titleDraft.trim();
    if (!title || title === canvas.title) return;
    setCanvas(await renameCanvas(accessToken, canvas.id, title));
  };
  const toggleForwardChat = (chatId: string) => {
    setForwardChatIds((current) => current.includes(chatId) ? current.filter((id) => id !== chatId) : [...current, chatId]);
  };
  const forwardCanvas = async () => {
    if (!accessToken || !canvas || !forwardChatIds.length) return;
    try {
      let updatedCanvas = canvas;
      for (const chatId of forwardChatIds) updatedCanvas = await linkCanvas(accessToken, canvas.id, chatId);
      const destination = forwardChatIds.length === 1 ? forwardChatIds[0] : null;
      setCanvas(updatedCanvas);
      setForwardChatIds([]);
      setShareOpen(false);
      if (destination) navigate(`/app/chats/${destination}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not forward Canvas");
    }
  };

  if (error && !document) return <main className="canvas-page canvas-page--error"><h1>{copy.canvasUnavailable}</h1><p>{error}</p><BackButton ariaLabel={copy.back} title={copy.back} onClick={() => navigate(-1)} /></main>;
  if (!canvas) return <main className="canvas-page canvas-page--loading">{copy.openingCanvas}</main>;

  return (
    <main className="canvas-page">
      <header className="canvas-page-header">
        <BackButton ariaLabel={copy.back} title={copy.back} onClick={() => navigate(-1)} />
        <div className="canvas-title-group">
          {isEditingTitle ? <input className="canvas-title-input" aria-label={copy.canvasName} autoFocus maxLength={160} value={titleDraft} onChange={(event) => setTitleDraft(event.target.value)} onBlur={() => void saveTitle()} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void saveTitle(true); } if (event.key === "Escape") { titleEditActiveRef.current = false; setIsEditingTitle(false); } }} /> : <h1 onClick={startTitleEdit}>{canvas.title}</h1>}
          {canvas.canManage && !isEditingTitle && <button type="button" className="canvas-title-edit" aria-label={copy.editCanvasName} title={copy.editCanvasName} onClick={startTitleEdit}><Pencil size={13} /></button>}
        </div>
        <div className="canvas-page-actions">
          {canvas.canManage && <button type="button" className="canvas-icon-action" aria-label={copy.forwardCanvas} title={copy.forwardCanvas} onClick={() => { setForwardChatIds([]); setShareOpen((current) => !current); }}><Forward size={18} /></button>}
          <div className="canvas-insert-menu">
            <button type="button" className="canvas-add-button" aria-label={copy.insertIntoCanvas} disabled={!document} aria-expanded={insertOpen} onClick={() => setInsertOpen((current) => !current)}><Plus size={18} /><ChevronDown size={15} /></button>
            {insertOpen && <div className="canvas-insert-dropdown" role="menu"><button type="button" role="menuitem" onClick={addWhiteboard}><Pencil size={16} /><span><strong>{copy.whiteboard}</strong><small>{copy.insertLiveBoard}</small></span></button></div>}
          </div>
        </div>
      </header>
      {shareOpen && canvas.canManage && <ForwardChatDialog title={copy.forwardCanvas} accessToken={accessToken} currentUserId={currentUser?.id} chats={chats} selectedChatIds={forwardChatIds} onToggle={toggleForwardChat} onForward={() => void forwardCanvas()} onClose={() => { setForwardChatIds([]); setShareOpen(false); }} />}
      <div ref={workspaceRef} className="canvas-workspace">
        {(draftError || error) && <p role="alert">{draftError || error} {draftError && retryDraft && <button type="button" data-canvas-retry onClick={retryDraft}>{strings.audioPlayer.retry}</button>}</p>}
        {!document && <p role="status">{copy.openingCanvas}</p>}
        {blocks.map((block) => block.kind === "markdown" ? <MarkdownBlock key={block.id} record={block.record} /> : <WhiteboardBlock key={block.id} record={block.record} />)}
      </div>
    </main>
  );
}
