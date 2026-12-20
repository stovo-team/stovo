import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import AppNav from "./AppNav";
import { RealAvatar } from "../features/chats/sidebar/RealAvatar";
import { useStrings } from "../i18n/LanguageContext";
import "../styles/feed-page.css";

export type FeedFilter = "all" | "mentions" | "unread";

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
  lastMessage?: {
    id: string;
    senderId?: string;
    senderName?: string;
    text?: string;
    createdAt?: string;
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
    if (filter === "mentions") return items.filter((item) => item.isMention);
    if (filter === "unread") return items.filter((item) => item.unread);
    return items;
  }, [filter, items]);

  const emptyMessage =
    filter === "mentions"
      ? strings.feed.emptyMentions
      : filter === "unread"
        ? strings.feed.emptyUnread
        : strings.feed.emptyAll;

  return (
    <main className="app-shell app-frame">
      <AppNav />
      <section className="feed-page" aria-label={strings.feed.title}>
      <header className="feed-header">
        <div className="feed-header-copy">
          <h1 className="feed-title">{strings.feed.title}</h1>
          <p className="feed-subtitle">{strings.feed.subtitle}</p>
        </div>
        <div className="feed-filters" role="tablist" aria-label={strings.feed.title}>
          <button
            type="button"
            role="tab"
            aria-selected={filter === "all"}
            className={`feed-filter-btn${filter === "all" ? " active" : ""}`}
            onClick={() => setFilter("all")}
          >
            {strings.feed.filterAll}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === "mentions"}
            className={`feed-filter-btn${filter === "mentions" ? " active" : ""}`}
            onClick={() => setFilter("mentions")}
          >
            {strings.feed.filterMentions}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === "unread"}
            className={`feed-filter-btn${filter === "unread" ? " active" : ""}`}
            onClick={() => setFilter("unread")}
          >
            {strings.feed.filterUnread}
          </button>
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
              className="feed-item"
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
                  {item.unread && <span className="feed-item-unread-badge">{strings.feed.unreadBadge}</span>}
                  {item.createdAt && <span className="feed-item-time">{formatTimestamp(item.createdAt)}</span>}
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
