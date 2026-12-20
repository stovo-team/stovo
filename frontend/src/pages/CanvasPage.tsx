import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import * as Y from "yjs";
import { ChevronDown, Forward, Pencil, Plus } from "lucide-react";

import { useAuth } from "../auth/AuthContext";
import { linkCanvas, renameCanvas } from "../api/canvas";
import { useCanvasDocumentSession, canvasRemoteOrigin as remoteOrigin } from "../features/canvas/useCanvasDocumentSession";
import type { Chat } from "../api/chats";
import { getChats } from "../api/chats";
import { ForwardChatDialog } from "../features/chats/conversation/MessageDialogs";
import { BackButton } from "../components/BackButton";
import { useStrings } from "../i18n/LanguageContext";
import { applyInlineMarkdownShortcutAtCaret, composerHtmlToMarkdown, markdownToComposerHtml } from "../features/chats/composer/composerMarkdownEditor";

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

function moveCursorToEnd(element: HTMLElement) {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.selectNodeContents(element);
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
}

function currentEditorBlock(editor: HTMLDivElement) {
  const node = window.getSelection()?.anchorNode;
  let element = node?.nodeType === Node.ELEMENT_NODE ? node as HTMLElement : node?.parentElement ?? null;
  while (element && element.parentElement !== editor) element = element.parentElement;
  return element?.parentElement === editor ? element : null;
}

function replaceWithHeading(block: HTMLElement, level: number, content: string) {
  const replacement = document.createElement(`h${level}`);
  replacement.textContent = content;
  if (!content) replacement.append(document.createElement("br"));
  block.replaceWith(replacement);
  moveCursorToEnd(replacement);
}

function markdownCaretOffset(editor: HTMLElement): number | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || !selection.isCollapsed || !editor.contains(selection.anchorNode)) return null;
  const prefix = document.createRange();
  prefix.selectNodeContents(editor);
  prefix.setEnd(selection.anchorNode!, selection.anchorOffset);
  const partial = document.createElement("div");
  partial.append(prefix.cloneContents());
  const partialMarkdown = composerHtmlToMarkdown(partial);
  const renderedPrefix = document.createElement("div");
  renderedPrefix.innerHTML = markdownToComposerHtml(partialMarkdown);
  return renderedPrefix.textContent?.length ?? 0;
}

type EditorCaret = { path: number[]; offset: number } | null;

function editorCaret(editor: HTMLElement): EditorCaret {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || !selection.isCollapsed || !editor.contains(selection.anchorNode)) return null;
  const path: number[] = [];
  let node: Node = selection.anchorNode!;
  while (node !== editor) {
    const parent = node.parentNode;
    if (!parent) return null;
    path.unshift(Array.prototype.indexOf.call(parent.childNodes, node) as number);
    node = parent;
  }
  return { path, offset: selection.anchorOffset };
}

function restoreEditorCaret(editor: HTMLElement, caret: EditorCaret, markdownOffset: number | null) {
  if (caret) {
    let node: Node = editor;
    for (const index of caret.path) {
      const child = node.childNodes[index];
      if (!child) { node = editor; break; }
      node = child;
    }
    if (node !== editor) {
      const selection = window.getSelection();
      if (selection) {
        const range = document.createRange();
        const maxOffset = node.nodeType === Node.TEXT_NODE ? node.textContent?.length ?? 0 : node.childNodes.length;
        range.setStart(node, Math.min(caret.offset, maxOffset));
        range.collapse(true);
        selection.removeAllRanges();
        selection.addRange(range);
        return;
      }
    }
  }
  restoreMarkdownCaret(editor, markdownOffset);
}

function restoreMarkdownCaret(editor: HTMLElement, offset: number | null) {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  if (offset === null) {
    range.selectNodeContents(editor);
    range.collapse(false);
  } else {
    const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
    let remaining = offset;
    let node = walker.nextNode();
    while (node) {
      const length = node.textContent?.length ?? 0;
      if (remaining <= length) {
        range.setStart(node, remaining);
        range.collapse(true);
        selection.removeAllRanges();
        selection.addRange(range);
        return;
      }
      remaining -= length;
      node = walker.nextNode();
    }
    range.selectNodeContents(editor);
    range.collapse(false);
  }
  selection.removeAllRanges();
  selection.addRange(range);
}

function MarkdownBlock({ record }: { record: Y.Map<unknown> }) {
  const copy = useStrings().auditUi;
  const text = record.get("content") as Y.Text;
  const [value, setValue] = useState(() => text?.toString() ?? "");
  const editorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const update = () => setValue(text?.toString() ?? "");
    text?.observe(update);
    return () => text?.unobserve(update);
  }, [text]);

  useLayoutEffect(() => {
    const editor = editorRef.current;
    if (!editor || document.activeElement === editor) return;
    editor.innerHTML = markdownToComposerHtml(value);
  }, [value]);

  const saveEditor = (editor: HTMLDivElement) => {
    const next = composerHtmlToMarkdown(editor);
    text.doc?.transact(() => { text.delete(0, text.length); text.insert(0, next); });
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== " " || event.nativeEvent.isComposing) return;
    const editor = event.currentTarget;
    const block = currentEditorBlock(editor);
    if (!block || !["P", "DIV"].includes(block.tagName)) return;
    const textBeforeSpace = block.textContent ?? "";
    const heading = /^(#{1,6})$/u.exec(textBeforeSpace);
    if (heading) {
      event.preventDefault();
      replaceWithHeading(block, heading[1].length, "");
      saveEditor(editor);
      return;
    }
    if (/^[-*+]$/u.test(textBeforeSpace)) {
      event.preventDefault();
      const list = document.createElement("ul");
      const item = document.createElement("li");
      item.append(document.createElement("br"));
      list.append(item);
      block.replaceWith(list);
      moveCursorToEnd(item);
      saveEditor(editor);
    }
  };

  const handleInput = (event: React.FormEvent<HTMLDivElement>) => {
    const editor = event.currentTarget;
    applyInlineMarkdownShortcutAtCaret(editor);
    const block = currentEditorBlock(editor);
    const heading = block && /^(#{1,6})\s+(.*)$/u.exec(block.textContent ?? "");
    if (block && heading && ["P", "DIV"].includes(block.tagName)) {
      replaceWithHeading(block, heading[1].length, heading[2]);
    }
    const next = composerHtmlToMarkdown(editor);
    const caret = editorCaret(editor);
    const caretOffset = markdownCaretOffset(editor);
    editor.innerHTML = markdownToComposerHtml(next);
    restoreEditorCaret(editor, caret, caretOffset);
    text.doc?.transact(() => { text.delete(0, text.length); text.insert(0, next); });
  };

  if (!text) return null;
  return (
    <section className="canvas-markdown-block">
      <div ref={editorRef} className="canvas-markdown-editor" contentEditable suppressContentEditableWarning role="textbox" aria-label={copy.canvasDocument} aria-multiline="true" onKeyDown={handleKeyDown} onInput={handleInput} />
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
  useEffect(() => {
    if (!accessToken || !shareOpen) return;
    void getChats(accessToken).then(setChats).catch(() => undefined);
  }, [accessToken, shareOpen]);

  const blocks = useMemo(() => document ? documentBlocks(document) : [], [document, blocksRevision]);
  const addWhiteboard = () => {
    document?.transact(() => document.getArray<Y.Map<unknown>>("blocks").push([createBlock("whiteboard")]));
    setInsertOpen(false);
  };
  const saveTitle = async () => {
    if (!canvas || !accessToken) return;
    const title = titleDraft.trim();
    setIsEditingTitle(false);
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
          {isEditingTitle ? <input className="canvas-title-input" aria-label={copy.canvasName} autoFocus maxLength={160} value={titleDraft} onChange={(event) => setTitleDraft(event.target.value)} onBlur={() => void saveTitle()} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void saveTitle(); } if (event.key === "Escape") { setIsEditingTitle(false); } }} /> : <h1>{canvas.title}</h1>}
          {canvas.canManage && !isEditingTitle && <button type="button" className="canvas-title-edit" aria-label={copy.editCanvasName} title={copy.editCanvasName} onClick={() => { setTitleDraft(canvas.title); setIsEditingTitle(true); }}><Pencil size={13} /></button>}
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
      <div className="canvas-workspace">
        {(draftError || error) && <p role="alert">{draftError || error} {draftError && retryDraft && <button type="button" data-canvas-retry onClick={retryDraft}>{strings.audioPlayer.retry}</button>}</p>}
        {!document && <p role="status">{copy.openingCanvas}</p>}
        {blocks.map((block) => block.kind === "markdown" ? <MarkdownBlock key={block.id} record={block.record} /> : <WhiteboardBlock key={block.id} record={block.record} />)}
      </div>
    </main>
  );
}
