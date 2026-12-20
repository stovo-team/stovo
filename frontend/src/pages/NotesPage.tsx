import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckSquare, ChevronDown, FileText, Plus, Search } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { Canvas, createCanvas, getStorageCanvases } from "../api/canvas";
import { Checklist, createChecklist, getStorageChecklists } from "../api/checklist";
import { useStrings } from "../i18n/LanguageContext";
import AppNav from "./AppNav";
import "../styles/notes-page.css";

export type NotesFilter = "all" | "canvases" | "todos";

export interface NotesChatSummary {
  id: string;
  title?: string;
  name?: string;
}

export interface NotesItem {
  id: string;
  kind: "canvas" | "todo";
  title: string;
  chatLabel: string;
  updatedAt: string;
  completedItems?: number;
  totalItems?: number;
}

function formatUpdatedAt(iso: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

export default function NotesPage() {
  const { accessToken, authRequest } = useAuth();
  const navigate = useNavigate();
  const strings = useStrings();
  const [filter, setFilter] = useState<NotesFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [canvases, setCanvases] = useState<Canvas[]>([]);
  const [checklists, setChecklists] = useState<Checklist[]>([]);
  const [chats, setChats] = useState<NotesChatSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [creatingKind, setCreatingKind] = useState<"canvas" | "todo" | null>(null);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);

  const match = typeof window !== "undefined" ? window.location.pathname.match(/^\/s\/([a-zA-Z0-9_-]+)/) : null;
  const prefix = match ? `/s/${match[1]}` : "";

  const loadNotes = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [canvasList, checklistList, chatList] = await Promise.all([
        getStorageCanvases(accessToken),
        getStorageChecklists(accessToken),
        authRequest<NotesChatSummary[]>("/api/chats").catch(() => []),
      ]);
      setCanvases(Array.isArray(canvasList) ? canvasList : []);
      setChecklists(Array.isArray(checklistList) ? checklistList : []);
      setChats(Array.isArray(chatList) ? chatList : []);
    } catch {
      setError(strings.notes.error);
    } finally {
      setLoading(false);
    }
  }, [accessToken, authRequest, strings.notes.error]);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  const chatTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const chat of chats) {
      const label = chat.title || chat.name;
      if (label) map.set(chat.id, label);
    }
    return map;
  }, [chats]);

  const allItems = useMemo<NotesItem[]>(() => {
    const resolveChatLabel = (originChatId: string, linkedChatIds: string[]) => {
      const firstId = originChatId || linkedChatIds[0] || "";
      return chatTitleMap.get(firstId) || strings.notes.linkedChatFallback;
    };

    const canvasItems: NotesItem[] = canvases.map((canvas) => ({
      id: canvas.id,
      kind: "canvas",
      title: canvas.title || strings.notes.untitledCanvas,
      chatLabel: resolveChatLabel(canvas.originChatId, canvas.linkedChatIds || []),
      updatedAt: canvas.updatedAt || canvas.createdAt,
    }));

    const todoItems: NotesItem[] = checklists.map((checklist) => ({
      id: checklist.id,
      kind: "todo",
      title: checklist.title || strings.notes.untitledTodo,
      chatLabel: resolveChatLabel(checklist.originChatId, checklist.linkedChatIds || []),
      updatedAt: checklist.updatedAt || checklist.createdAt,
      completedItems: checklist.completedItems,
      totalItems: checklist.totalItems,
    }));

    return [...canvasItems, ...todoItems].sort((a, b) => {
      const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
      const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
      return bTime - aTime;
    });
  }, [canvases, checklists, chatTitleMap, strings.notes.linkedChatFallback, strings.notes.untitledCanvas, strings.notes.untitledTodo]);

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return allItems.filter((item) => {
      if (filter === "canvases" && item.kind !== "canvas") return false;
      if (filter === "todos" && item.kind !== "todo") return false;
      if (query.length > 0) {
        const matchesTitle = item.title.toLowerCase().includes(query);
        const matchesChat = item.chatLabel.toLowerCase().includes(query);
        if (!matchesTitle && !matchesChat) return false;
      }
      return true;
    });
  }, [allItems, filter, searchQuery]);

  const defaultChatId = chats[0]?.id || "chat-planning-team";

  const handleCreateCanvas = async () => {
    if (!accessToken || creatingKind) return;
    setCreatingKind("canvas");
    setCreateError(null);
    try {
      const created = await createCanvas(accessToken, defaultChatId, strings.notes.untitledCanvas);
      navigate(`${prefix}/app/canvas/${encodeURIComponent(created.id)}`);
    } catch {
      setCreateError(strings.notes.createError);
    } finally {
      setCreatingKind(null);
    }
  };

  const handleCreateTodo = async () => {
    if (!accessToken || creatingKind) return;
    setCreatingKind("todo");
    setCreateError(null);
    try {
      const created = await createChecklist(accessToken, {
        chatId: defaultChatId,
        title: strings.notes.untitledTodo,
        category: "general",
      });
      navigate(`${prefix}/app/checklist/${encodeURIComponent(created.id)}`);
    } catch {
      setCreateError(strings.notes.createError);
    } finally {
      setCreatingKind(null);
    }
  };

  const emptyMessage = searchQuery.trim().length > 0
    ? strings.notes.emptySearch
    : filter === "canvases"
      ? strings.notes.emptyCanvases
      : filter === "todos"
        ? strings.notes.emptyTodos
        : strings.notes.emptyAll;

  return (
    <main className="app-shell app-frame">
      <AppNav />
      <section className="page-surface notes-page">
      <header className="notes-page-header">
        <div className="notes-toolbar">
          <div className="notes-filters" role="tablist" aria-label={strings.notes.title}>
            {(["all", "canvases", "todos"] as const).map((tab) => {
              const label =
                tab === "all"
                  ? strings.notes.filterAll
                  : tab === "canvases"
                    ? strings.notes.filterCanvases
                    : strings.notes.filterTodos;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={filter === tab}
                  className={`notes-filter-tab${filter === tab ? " is-active" : ""}`}
                  onClick={() => setFilter(tab)}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="notes-toolbar-right">
            <label className="notes-search">
              <Search size={16} aria-hidden={true} />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder={strings.notes.searchPlaceholder}
                aria-label={strings.notes.searchPlaceholder}
              />
            </label>

            <div className="notes-create-dropdown">
              <button
                type="button"
                className="notes-create-trigger"
                aria-label={strings.notes.newCanvas}
                aria-expanded={createMenuOpen}
                aria-haspopup="menu"
                disabled={creatingKind !== null}
                onClick={() => setCreateMenuOpen((open) => !open)}
              >
                <Plus size={20} aria-hidden={true} />
                <ChevronDown size={16} aria-hidden={true} />
              </button>
              {createMenuOpen && (
                <div className="notes-create-menu" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    className="notes-create-menu-item"
                    disabled={creatingKind !== null}
                    onClick={() => {
                      setCreateMenuOpen(false);
                      void handleCreateCanvas();
                    }}
                  >
                    <FileText size={16} aria-hidden={true} />
                    <span>{creatingKind === "canvas" ? strings.notes.creatingCanvas : strings.notes.newCanvas}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="notes-create-menu-item"
                    disabled={creatingKind !== null}
                    onClick={() => {
                      setCreateMenuOpen(false);
                      void handleCreateTodo();
                    }}
                  >
                    <CheckSquare size={16} aria-hidden={true} />
                    <span>{creatingKind === "todo" ? strings.notes.creatingTodo : strings.notes.newTodo}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {createError && (
        <div className="notes-banner-error" role="alert">
          {createError}
        </div>
      )}

      {loading ? (
        <div className="notes-state" role="status">
          {strings.notes.loading}
        </div>
      ) : error ? (
        <div className="notes-state notes-state--error" role="alert">
          <p>{error}</p>
          <button type="button" className="notes-retry-btn" onClick={() => void loadNotes()}>
            {strings.notes.retry}
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="notes-state">
          <p>{emptyMessage}</p>
        </div>
      ) : (
        <ul className="notes-list">
          {filteredItems.map((item) => {
            const targetPath =
              item.kind === "canvas"
                ? `${prefix}/app/canvas/${encodeURIComponent(item.id)}`
                : `${prefix}/app/checklist/${encodeURIComponent(item.id)}`;
            return (
              <li key={`${item.kind}:${item.id}`}>
                <button
                  type="button"
                  className="notes-card"
                  onClick={() => navigate(targetPath)}
                >
                  <span className={`notes-card-icon notes-card-icon--${item.kind}`} aria-hidden={true}>
                    {item.kind === "canvas" ? <FileText size={18} /> : <CheckSquare size={18} />}
                  </span>
                  <div className="notes-card-body">
                    <div className="notes-card-top">
                      <span className="notes-card-title">{item.title}</span>
                      <span className="notes-card-time">{formatUpdatedAt(item.updatedAt)}</span>
                    </div>
                    <div className="notes-card-meta">
                      <span className="notes-card-type">
                        {item.kind === "canvas" ? strings.notes.typeCanvas : strings.notes.typeTodo}
                      </span>
                      <span className="notes-card-chat">{item.chatLabel}</span>
                      {item.kind === "todo" && typeof item.totalItems === "number" && (
                        <span className="notes-card-progress">
                          {strings.notes.itemsProgress(item.completedItems ?? 0, item.totalItems)}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      </section>
    </main>
  );
}
