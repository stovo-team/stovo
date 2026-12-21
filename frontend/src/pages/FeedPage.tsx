import { useCallback, useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import AppNav from "./AppNav";
import { RealAvatar } from "../features/chats/sidebar/RealAvatar";
import { useStrings } from "../i18n/LanguageContext";
import "../styles/feed-page.css";

export type FeedFilter = "all" | "mentions" | "unread";
export type FeedActivityType = "all" | "message" | "call" | "canvas" | "file";

export interface FeedChat {
  id: string;
  title?: string;
  name?: string;
  kind?: string;
  unreadCount?: number;
  lastMessageId?: string | null;
  lastMessageSenderId?: string | null;
  lastMessageSenderDisplayName?: string | null;
  lastMessageContent?: string | null;
  lastMessageCreatedAt?: string | null;
  lastMessageType?: string | null;
  lastMessage?: {
    id: string;
    senderId?: string;
    senderName?: string;
    text?: string;
    createdAt?: string;
    type?: string;
  } | null;
}

export interface FeedActivityItem {
  id: string;
  chatId: string;
  chatTitle: string;
  senderId: string;
  senderName: string;
  snippet: string;
  createdAt: string;
  unread: boolean;
  isMention: boolean;
  activityType: Exclude<FeedActivityType, "all">;
}

function classifyActivityType(chat: FeedChat, text: string): Exclude<FeedActivityType, "all"> {
  const explicitType = (chat.lastMessageType ?? chat.lastMessage?.type ?? chat.kind ?? "").toLowerCase();
  const lower = text.toLowerCase();
  if (explicitType === "call" || /\b(call|called|missed call|voice|video call|звонок|созвон)\b/i.test(lower)) {
    return "call";
  }
  if (explicitType === "canvas" || /\b(canvas|note|notes|холст|доска|заметк)\b/i.test(lower)) {
    return "canvas";
  }
  if (explicitType === "file" || /\b(file|attachment|attached|pdf|doc|document|photo|файл|вложени|документ)\b/i.test(lower)) {
    return "file";
  }
  return "message";
}

function formatTimestamp(iso: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function FeedPage() {
  const { accessToken, authRequest, currentUser } = useAuth();
  const navigate = useNavigate();
  const strings = useStrings();
  const [filter, setFilter] = useState<FeedFilter>("all");
  const [typeFilter, setTypeFilter] = useState<FeedActivityType>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [items, setItems] = useState<FeedActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const match = typeof window !== "undefined" ? window.location.pathname.match(/^\/s\/([a-zA-Z0-9_-]+)/) : null;
  const prefix = match ? `/s/${match[1]}` : "";

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // GET /api/chats strictly returns only chats accessible to the current user.
      const chats = await authRequest<FeedChat[]>("/api/chats");
      const username = currentUser?.username?.toLowerCase() ?? "";
      const displayName = currentUser?.displayName?.toLowerCase() ?? "";

      const activity: FeedActivityItem[] = (Array.isArray(chats) ? chats : [])
        .map((chat) => {
          const msgId = chat.lastMessageId ?? chat.lastMessage?.id ?? "";
          const text = chat.lastMessageContent ?? chat.lastMessage?.text ?? "";
          const senderName =
            chat.lastMessageSenderDisplayName ?? chat.lastMessage?.senderName ?? chat.title ?? chat.name ?? "Member";
          const senderId = chat.lastMessageSenderId ?? chat.lastMessage?.senderId ?? chat.id;
          const createdAt = chat.lastMessageCreatedAt ?? chat.lastMessage?.createdAt ?? "";
          return { chat, msgId, text, senderName, senderId, createdAt };
        })
        .filter(({ msgId, text }) => Boolean(msgId || text))
        .map(({ chat, msgId, text, senderName, senderId, createdAt }) => {
          const lowerText = text.toLowerCase();
          const isMention =
            (username.length > 0 && lowerText.includes(`@${username}`)) ||
            (displayName.length > 0 && lowerText.includes(`@${displayName}`));
          return {
            id: `${chat.id}:${msgId || createdAt}`,
            chatId: chat.id,
            chatTitle: chat.title || chat.name || "Chat",
            senderId,
            senderName,
            snippet: text,
            createdAt,
            unread: (chat.unreadCount ?? 0) > 0,
            isMention,
            activityType: classifyActivityType(chat, text),
          };
        })
        .sort((a, b) => {
          const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return tb - ta;
        });

      setItems(activity);
    } catch (err) {
      setError(err instanceof Error ? err.message : strings.feed.error);
    } finally {
      setLoading(false);
    }
  }, [authRequest, currentUser?.displayName, currentUser?.username, strings.feed.error]);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === "mentions" && !item.isMention) return false;
      if (filter === "unread" && !item.unread) return false;
      if (typeFilter !== "all" && item.activityType !== typeFilter) return false;
      if (query.length > 0) {
        const haystack = `${item.senderName} ${item.chatTitle} ${item.snippet}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [filter, items, searchQuery, typeFilter]);

  const stats = useMemo(() => {
    const unreadCount = items.filter((item) => item.unread).length;
    const mentionsCount = items.filter((item) => item.isMention).length;
    const activeChatsCount = new Set(items.map((item) => item.chatId)).size;
    return {
      totalCount: items.length,
      shownCount: filteredItems.length,
      unreadCount,
      mentionsCount,
      activeChatsCount,
    };
  }, [filteredItems.length, items]);

  const emptyMessage =
    searchQuery.trim().length > 0 || typeFilter !== "all"
      ? strings.feed.emptySearch
      : filter === "mentions"
        ? strings.feed.emptyMentions
        : filter === "unread"
          ? strings.feed.emptyUnread
          : strings.feed.emptyAll;

  const typeLabelMap: Record<Exclude<FeedActivityType, "all">, string> = {
    message: strings.feed.typeMessages,
    call: strings.feed.typeCalls,
    canvas: strings.feed.typeCanvases,
    file: strings.feed.typeFiles,
  };

  return (
    <main className="app-shell app-frame">
      <AppNav />
      <section className="feed-page" aria-label={strings.feed.title}>
        <header className="feed-header">
          <div className="feed-header-top">
            <div className="feed-header-copy">
              <h1 className="feed-title">{strings.feed.title}</h1>
              <p className="feed-subtitle">{strings.feed.subtitle}</p>
            </div>

            {!loading && !error && (
              <div className="feed-stats" aria-label={strings.feed.title}>
                <span className="feed-stat">
                  {strings.feed.statsShowing} <strong>{stats.shownCount}</strong> {strings.feed.statsOf}{" "}
                  <strong>{stats.totalCount}</strong>
                </span>
                <span className="feed-stat-dot" aria-hidden="true">·</span>
                <span className="feed-stat">
                  <strong>{stats.unreadCount}</strong> {strings.feed.statsUnread}
                </span>
                <span className="feed-stat-dot" aria-hidden="true">·</span>
                <span className="feed-stat">
                  <strong>{stats.mentionsCount}</strong> {strings.feed.statsMentions}
                </span>
                <span className="feed-stat-dot" aria-hidden="true">·</span>
                <span className="feed-stat">
                  <strong>{stats.activeChatsCount}</strong> {strings.feed.statsChats}
                </span>
              </div>
            )}
          </div>

          <div className="feed-toolbar">
            <div className="feed-filters" role="tablist" aria-label={strings.feed.title}>
              {(["all", "mentions", "unread"] as const).map((tab) => {
                const label =
                  tab === "all"
                    ? strings.feed.filterAll
                    : tab === "mentions"
                      ? strings.feed.filterMentions
                      : strings.feed.filterUnread;
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={filter === tab}
                    className={`feed-filter-btn${filter === tab ? " active" : ""}`}
                    onClick={() => setFilter(tab)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <label className="feed-search">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder={strings.feed.searchPlaceholder}
                aria-label={strings.feed.searchPlaceholder}
              />
            </label>
          </div>

          <div className="feed-type-chips" role="group" aria-label={strings.feed.typeAll}>
            {(["all", "message", "call", "canvas", "file"] as const).map((typeKey) => {
              const label =
                typeKey === "all"
                  ? strings.feed.typeAll
                  : typeLabelMap[typeKey];
              return (
                <button
                  key={typeKey}
                  type="button"
                  aria-pressed={typeFilter === typeKey}
                  className={`feed-type-chip${typeFilter === typeKey ? " active" : ""}`}
                  onClick={() => setTypeFilter(typeKey)}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </header>

        {loading ? (
          <div className="feed-state" role="status">
            <span>{strings.feed.loading}</span>
          </div>
        ) : error ? (
          <div className="feed-state" role="alert">
            <span>{strings.feed.error}</span>
            <button type="button" className="feed-retry-btn" onClick={() => void loadFeed()}>
              {strings.feed.retry}
            </button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="feed-state">
            <span>{emptyMessage}</span>
          </div>
        ) : (
          <div className="feed-list">
            {filteredItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`feed-item${item.unread ? " is-unread" : ""}`}
                onClick={() => navigate(`${prefix}/app/chats/${item.chatId}`)}
              >
                <RealAvatar
                  accessToken={accessToken ?? null}
                  className="feed-item-avatar"
                  entityId={item.senderId}
                  file={null}
                  fallbackKind="direct"
                  label={item.senderName}
                />
                <div className="feed-item-body">
                  <div className="feed-item-meta">
                    <span className="feed-item-sender">{item.senderName}</span>
                    <span className="feed-item-chat-badge">{item.chatTitle}</span>
                    {item.activityType !== "message" && (
                      <span className="feed-item-type-badge">{typeLabelMap[item.activityType]}</span>
                    )}
                    <div className="feed-item-meta-right">
                      {item.unread && (
                        <span
                          className="feed-item-unread-dot"
                          title={strings.feed.unreadBadge}
                          aria-label={strings.feed.unreadBadge}
                        />
                      )}
                      {item.createdAt && <span className="feed-item-time">{formatTimestamp(item.createdAt)}</span>}
                    </div>
                  </div>
                  <p className="feed-item-snippet">{item.snippet}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
