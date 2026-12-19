import { mergeHydratedMessageHistory } from "./mergeHydratedMessageHistory";
import { Dispatch, MutableRefObject, RefObject, SetStateAction, useCallback, useEffect, useRef } from "react";
import type { Chat, Message, MessageHistoryPage, PinnedMessage } from "../../../api/chats";
import type { User } from "../../../api/auth";
import { ApiError } from "../../../api/client";
import { prefetchFiles } from "../../../api/files";
import type { Family } from "../../../api/family";
import { decryptMessage, decryptMessages } from "../../../api/messageCrypto";
import { loadCachedChatList, loadCachedChatListFromLocalStorage, loadRecentChatHistory, loadRecentChatHistoryFromLocalStorage, saveCachedChatList, saveRecentChatHistory } from "../../../chatHistoryCache";
import { applyPinnedMessagesRefresh, restoreCachedPinnedMessages } from "../shared/pinnedMessageState";
import { applyMessagePreviewToChat } from "../shared/chatPresentation";
import { mergeMessageLists } from "../shared/messageState";
import type { MessageStateUpdate } from "../shared/types";
import { getActiveServer, upsertServer } from "../../../api/serverRegistry";
import { getOutboxMessagesForChat, type QueuedOutboxMessage } from "../outbox/messageOutboxStore";
import { reconstructFileFromQueuedAttachment } from "../outbox/messageOutboxProcessor";
import { peekCachedObjectUrl, seedMediaBlobCache } from "../../../mediaBlobCache";
import { syncChatReplicaDeltas } from "./chatDeltaSync";
export function isCurrentChatMetadataRefresh(
  chatId: string,
  mutationVersionsAtRequest: Readonly<Record<string, number>>,
  currentMutationVersions: Readonly<Record<string, number>>
) {
  return (currentMutationVersions[chatId] ?? 0) === (mutationVersionsAtRequest[chatId] ?? 0);
}
function outboxDeliveryState(item: QueuedOutboxMessage): Message["deliveryState"] {
  if (item.status === "failed") return "failed";
  const scheduledAt = new Date(item.scheduledFor ?? "").getTime();
  return item.status === "scheduled" && Number.isFinite(scheduledAt) && scheduledAt > Date.now()
    ? "scheduled"
    : "sending";
}
export function mergeOutboxPendingMessages(
  current: Message[],
  outboxItems: QueuedOutboxMessage[],
  currentUser: User | null
): Message[] {
  if (!outboxItems || outboxItems.length === 0) return current;
  for (const item of outboxItems) {
    for (const a of item.attachments) {
      const fileId = a.uploadedFileId ?? a.id;
      if (!peekCachedObjectUrl(fileId)) {
        const reconstructed = reconstructFileFromQueuedAttachment(a);
        if (reconstructed && reconstructed.size > 0) {
          try {
            seedMediaBlobCache(fileId, reconstructed);
          } catch {
            // Non-fatal
          }
        }
      }
    }
  }

  const pendingMessages: Message[] = outboxItems.map((item) => {
    const deliveryState = outboxDeliveryState(item);
    if (item.optimisticMessage) {
      // The stored optimistic message is a rendering snapshot, not queue
      // state. Rehydrate its live status and timestamps from the queue so a
      // due message cannot resurrect as `Scheduled` after a reload.
      return {
        ...item.optimisticMessage,
        createdAt: item.createdAt,
        updatedAt: item.createdAt,
        clientMessageId: item.clientMessageId,
        deliveryState,
        scheduledFor: item.scheduledFor ?? undefined,
        deliveryError: item.deliveryError ?? undefined
      };
    }
    return {
      id: `pending:${item.clientMessageId}`,
      chatId: item.chatId,
      senderId: item.userId,
      senderDisplayName: currentUser?.displayName ?? "You",
      type: item.attachments.length > 0 ? (item.attachments.some((a) => a.mimeType.startsWith("image/")) ? "image" : "file") : "text",
      content: item.content,
      encryptionProtocol: item.encryptionProtocol ?? "legacy_plaintext",
      ciphertext: null,
      nonce: null,
      keyVersion: null,
      encryptionMetadata: null,
      replyToMessageId: item.replyToMessageId,
      threadRootMessageId: item.threadRootMessageId,
      messageKind: item.threadRootMessageId ? "thread" : "chat",
      createdAt: item.createdAt,
      updatedAt: item.createdAt,
      deletedAt: null,
      isEdited: false,
      forwardedFrom: null,
      statuses: [{ userId: item.userId, status: "sent", createdAt: item.createdAt }],
      reactions: [],
      attachments: item.attachments.map((a) => a.uploadedFile ?? ({
        id: a.uploadedFileId ?? a.id,
        familyId: "",
        uploadedBy: item.userId,
        chatId: item.chatId,
        chatTitle: null,
        chatType: null,
        originMessageId: null,
        accessScope: "chat" as const,
        storageProvider: "local",
        originalName: a.name,
        mimeType: a.mimeType,
        sizeBytes: a.size,
        checksum: null,
        createdAt: item.createdAt,
        deletedAt: null,
        isFavorite: false
      })),
      clientMessageId: item.clientMessageId,
      deliveryState,
      scheduledFor: item.scheduledFor ?? undefined,
      isReminder: item.isReminder,
      deliveryError: item.deliveryError ?? undefined
    };
  });

  const merged = [...current];
  for (const pending of pendingMessages) {
    if (
      !merged.some(
        (m) =>
          m.id === pending.id ||
          (pending.clientMessageId && m.clientMessageId === pending.clientMessageId)
      )
    ) {
      merged.push(pending);
    }
  }
  return merged.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
export type UseChatDataLoaderParams = {
  accessTokenRef: RefObject<string | null>;
  authRequest: <T>(path: string, init?: { method?: string; body?: unknown }) => Promise<T>;
  currentUser: User | null;
  chatId: string | undefined;
  archiveGroup?: string;
  onError: (message: string | null) => void;
  setFamily: Dispatch<SetStateAction<Family | null>>;
  setMembers: Dispatch<SetStateAction<User[]>>;
  setChats: Dispatch<SetStateAction<Chat[]>>;
  setSelectedChat: Dispatch<SetStateAction<Chat | null>>;
  setIsLoading: Dispatch<SetStateAction<boolean>>;
  setHasLoadedOverview: Dispatch<SetStateAction<boolean>>;
  setIsChatLoading: Dispatch<SetStateAction<boolean>>;
  activeChatIdRef: RefObject<string | undefined>;
  chatsRef: RefObject<Chat[]>;
  chatMutationVersionRef: MutableRefObject<Record<string, number>>;
  messageCacheRef: RefObject<Record<string, Message[]>>;
  historyCursorRef: RefObject<Record<string, string | null>>;
  setMessages: Dispatch<SetStateAction<Message[]>>;
  setPinnedMessages: Dispatch<SetStateAction<PinnedMessage[]>>;
  setPinIndex: Dispatch<SetStateAction<number>>;
  applyMessagesForChat: (chatId: string, next: MessageStateUpdate) => void;
  markChatRead: (chatId: string, messageId: string) => Promise<void>;
};

/**
 * Owns fetching + refreshing the chat overview (family/members/chats) and the
 * currently-selected chat's messages/pins, including local-history cache
 * warm-up and background resync (chat route changes, tab visibility/focus).
 *
 * Effects intentionally key only on route/auth identity. Callbacks are read
 * through refs so selectedChat / message-list identity churn cannot retrigger
 * overview or chat loads in a loop.
 */
export function useChatDataLoader({
  accessTokenRef,
  authRequest,
  currentUser,
  chatId,
  archiveGroup,
  onError,
  setFamily,
  setMembers,
  setChats,
  setSelectedChat,
  setIsLoading,
  setHasLoadedOverview,
  setIsChatLoading,
  activeChatIdRef,
  chatsRef,
  chatMutationVersionRef,
  messageCacheRef,
  historyCursorRef,
  setMessages,
  setPinnedMessages,
  setPinIndex,
  applyMessagesForChat,
  markChatRead
}: UseChatDataLoaderParams) {
  const failedLoads = useRef(new Set<"overview" | "history">());
  const loadOverviewRequestRef = useRef(0);
  const loadChatRequestRef = useRef(0);
  const hasLoadedOverviewRef = useRef(false);
  const deltaSyncInFlightRef = useRef(false);
  const archiveGroupByChatRef = useRef<Record<string, string | undefined>>({});
  const pinnedChatIdRef = useRef<string | undefined>(undefined);

  const authRequestRef = useRef(authRequest);
  const onErrorRef = useRef(onError);
  const applyMessagesForChatRef = useRef(applyMessagesForChat);
  const markChatReadRef = useRef(markChatRead);
  const currentUserIdRef = useRef(currentUser?.id);

  useEffect(() => {
    authRequestRef.current = authRequest;
  }, [authRequest]);
  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);
  useEffect(() => {
    applyMessagesForChatRef.current = applyMessagesForChat;
  }, [applyMessagesForChat]);
  useEffect(() => {
    markChatReadRef.current = markChatRead;
  }, [markChatRead]);
  useEffect(() => {
    currentUserIdRef.current = currentUser?.id;
  }, [currentUser?.id]);

  const loadOverview = useCallback(async () => {
    if (!accessTokenRef.current) {
      return;
    }

    const requestId = loadOverviewRequestRef.current + 1;
    loadOverviewRequestRef.current = requestId;
    const isCurrentRequest = () => loadOverviewRequestRef.current === requestId;
    const mutationVersionsAtRequest = { ...chatMutationVersionRef.current };

    if (!hasLoadedOverviewRef.current && chatsRef.current.length === 0) {
      setIsLoading(true);
    }
    try {
      const familyResultPromise = authRequestRef.current<Family>("/api/family").then((familyResult) => {
        if (isCurrentRequest()) {
          if (familyResult?.name) { const active = getActiveServer(); if (active && active.name !== familyResult.name) upsertServer({ ...active, name: familyResult.name }); }
          setFamily(familyResult);
        }
        return familyResult;
      });
      const [, memberResult, chatResult] = await Promise.all([
        familyResultPromise,
        authRequestRef.current<User[]>("/api/family/members"),
        authRequestRef.current<Chat[]>("/api/chats")
      ]);
      if (!isCurrentRequest()) {
        return;
      }
      setMembers(memberResult);
      setChats((current) =>
        chatResult.map((serverChat) => {
          return isCurrentChatMetadataRefresh(
            serverChat.id,
            mutationVersionsAtRequest,
            chatMutationVersionRef.current
          )
            ? serverChat
            : current.find((chat) => chat.id === serverChat.id) ?? serverChat;
        })
      );
      hasLoadedOverviewRef.current = true;
      setHasLoadedOverview(true);
      if (currentUserIdRef.current) {
        void saveCachedChatList(currentUserIdRef.current, chatResult);
      }

      const currentChatId = activeChatIdRef.current;
      if (currentChatId) {
        const fallbackChat = chatResult.find((chat) => chat.id === currentChatId) ?? null;
        if (
          fallbackChat &&
          isCurrentChatMetadataRefresh(fallbackChat.id, mutationVersionsAtRequest, chatMutationVersionRef.current)
        ) {
          setSelectedChat((current) =>
            // The server copy owns member data so connector aliases added from
            // the admin page immediately become available to the mention picker.
            current?.id === fallbackChat.id ? { ...current, ...fallbackChat } : fallbackChat
          );
        }
      }
      if (isCurrentRequest()) failedLoads.current.delete("overview");
    } catch (err) {
      if (isCurrentRequest()) {
        failedLoads.current.add("overview");
        onErrorRef.current(err instanceof ApiError ? String(err.message) : "Could not load chats");
      }
    } finally {
      if (isCurrentRequest()) {
        setIsLoading(false);
      }
    }
  }, [accessTokenRef, activeChatIdRef, chatsRef, setChats, setFamily, setHasLoadedOverview, setIsLoading, setMembers, setSelectedChat]);

  const loadSelectedChat = useCallback(
    async (requestedChatId: string | undefined, preserveVisibleMessages = false) => {
      if (!accessTokenRef.current) {
        return;
      }

      const requestId = loadChatRequestRef.current + 1;
      loadChatRequestRef.current = requestId;
      const isCurrentRequest = () => loadChatRequestRef.current === requestId;

      if (!requestedChatId) {
        if (chatsRef.current.length === 0) {
          setSelectedChat(null);
        }
        setMessages([]);
        setPinnedMessages([]);
        setPinIndex(0);
        pinnedChatIdRef.current = undefined;
        setIsChatLoading(false);
        return;
      }

      if (pinnedChatIdRef.current !== requestedChatId) {
        restoreCachedPinnedMessages(currentUserIdRef.current, requestedChatId, setPinnedMessages, setPinIndex);
        pinnedChatIdRef.current = requestedChatId;
      }

      const fallbackChat = chatsRef.current.find((chat) => chat.id === requestedChatId) ?? null;
      if (fallbackChat) {
        setSelectedChat((current) =>
          current?.id === fallbackChat.id ? { ...current, ...fallbackChat } : fallbackChat
        );
      }

      const previousArchiveGroup = archiveGroupByChatRef.current[requestedChatId];
      const archiveGroupChanged = previousArchiveGroup !== archiveGroup;
      archiveGroupByChatRef.current[requestedChatId] = archiveGroup;
      if (archiveGroupChanged) {
        delete messageCacheRef.current[requestedChatId];
        historyCursorRef.current[requestedChatId] = null;
      }

      let cachedMessages = messageCacheRef.current[requestedChatId];
      if (!cachedMessages && !archiveGroup && currentUserIdRef.current) {
        const localCached = loadRecentChatHistoryFromLocalStorage<Message>(
          currentUserIdRef.current,
          requestedChatId
        );
        if (localCached && localCached.length > 0) {
          cachedMessages = localCached;
          messageCacheRef.current[requestedChatId] = localCached;
        }
      }

      if (cachedMessages) {
        setMessages(cachedMessages);
      } else if (!preserveVisibleMessages) {
        setMessages([]);
      }
      setIsChatLoading(!cachedMessages);

      setPinIndex(0);

      let historyRequestResolved = false;
      const userId = currentUserIdRef.current;
      if (userId && !archiveGroup) {
        void loadRecentChatHistory<Message>(userId, requestedChatId).then(async (cached) => {
          if (!cached || historyRequestResolved || !isCurrentRequest()) return;
          const decrypted = await decryptMessages(requestedChatId, cached, userId);
          if (!historyRequestResolved && isCurrentRequest()) {
            applyMessagesForChatRef.current(requestedChatId, (current) => mergeHydratedMessageHistory(current, decrypted));
            setIsChatLoading(false);
          }
        }).catch(() => undefined);

        void getOutboxMessagesForChat(userId, requestedChatId).then((outboxItems) => {
          if (!outboxItems || outboxItems.length === 0 || !isCurrentRequest()) return;
          applyMessagesForChatRef.current(requestedChatId, (current) =>
            mergeOutboxPendingMessages(current, outboxItems, currentUser)
          );
        }).catch(() => undefined);
      }

      try {
        // Start auxiliary requests at the same time, but never hold the
        // conversation's first paint behind them. Pins and refreshed chat
        // metadata are enhancements; the first ten messages are the primary
        // content the user came here to read.
        const mutationVersionAtChatRequest = chatMutationVersionRef.current[requestedChatId] ?? 0;
        const chatRequest = authRequestRef.current<Chat>(`/api/chats/${requestedChatId}`)
          .catch(() => null as Chat | null);
        const pinsRequest = authRequestRef.current<PinnedMessage[]>(`/api/chats/${requestedChatId}/pins`)
          .catch(() => null as PinnedMessage[] | null);
        const archiveGroupQuery = archiveGroup ? `&archiveGroup=${encodeURIComponent(archiveGroup)}` : "";
        const initialMessageLimit = cachedMessages ? Math.min(Math.max(cachedMessages.length, 10), 100) : 10;
        const messageResult = await authRequestRef.current<MessageHistoryPage>(
          `/api/chats/${requestedChatId}/messages?limit=${initialMessageLimit}${archiveGroupQuery}`
        );
        const historyMessages = messageResult.messages ?? [];
        historyRequestResolved = true;
        if (!isCurrentRequest()) {
          return;
        }
        const decryptedMessages = await decryptMessages(requestedChatId, historyMessages, currentUserIdRef.current);
        if (!isCurrentRequest()) {
          return;
        }
        applyMessagesForChatRef.current(requestedChatId, (current) => mergeMessageLists(current, decryptedMessages));
        historyCursorRef.current[requestedChatId] = messageResult.hasMore ? messageResult.nextBefore : null;
        if (accessTokenRef.current && decryptedMessages.length > 0) {
          const attachments = decryptedMessages.flatMap((message) => message.attachments ?? []);
          if (attachments.length > 0) {
            prefetchFiles(accessTokenRef.current, attachments);
          }
        }
        if (currentUserIdRef.current && !archiveGroup) {
          void saveRecentChatHistory(currentUserIdRef.current, requestedChatId, mergeMessageLists(cachedMessages ?? [], historyMessages));
        }
        onErrorRef.current(null);
        setIsChatLoading(false);

        if (!cachedMessages && messageResult.hasMore && messageResult.nextBefore) {
          const beforeCursor = messageResult.nextBefore;
          void authRequestRef.current<MessageHistoryPage>(
            `/api/chats/${requestedChatId}/messages?before=${encodeURIComponent(beforeCursor)}&limit=50${archiveGroupQuery}`
          ).then(async (morePage) => {
            if (!isCurrentRequest()) return;
            const moreDecrypted = await decryptMessages(requestedChatId, morePage.messages, currentUserIdRef.current);
            if (!isCurrentRequest()) return;
            applyMessagesForChatRef.current(requestedChatId, (current) => mergeMessageLists(current, moreDecrypted));
            historyCursorRef.current[requestedChatId] = morePage.hasMore ? morePage.nextBefore : null;
            if (accessTokenRef.current && moreDecrypted.length > 0) {
              const attachments = moreDecrypted.flatMap((message) => message.attachments ?? []);
              if (attachments.length > 0) {
                prefetchFiles(accessTokenRef.current, attachments);
              }
            }
            if (currentUserIdRef.current && !archiveGroup) {
              const allDecrypted = mergeMessageLists(decryptedMessages, moreDecrypted);
              void saveRecentChatHistory(currentUserIdRef.current, requestedChatId, allDecrypted);
            }
          }).catch(() => undefined);
        }

        void Promise.all([chatRequest, pinsRequest]).then(([chat, pinsResult]) => {
          if (!isCurrentRequest()) return;
          if (
            chat &&
            isCurrentChatMetadataRefresh(
              requestedChatId,
              { [requestedChatId]: mutationVersionAtChatRequest },
              chatMutationVersionRef.current
            )
          ) {
            setSelectedChat((current) =>
              current?.id === requestedChatId ? { ...current, ...chat } : chat
            );
          }
          applyPinnedMessagesRefresh(currentUserIdRef.current, requestedChatId, pinsResult, setPinnedMessages, setPinIndex);
        }).catch(() => undefined);

        const latestMessage = decryptedMessages.at(-1);
        if (latestMessage && !archiveGroup) {
          setChats((current) =>
            current.map((item) =>
              item.id === requestedChatId ? applyMessagePreviewToChat(item, latestMessage) : item
            )
          );
          setSelectedChat((current) =>
            current?.id === requestedChatId
              ? { ...applyMessagePreviewToChat(current, latestMessage), unreadCount: 0 }
              : current
          );
          void markChatReadRef.current(requestedChatId, latestMessage.id);
        }
        if (isCurrentRequest()) {
          const recoveredHistory = failedLoads.current.delete("history");
          if (recoveredHistory && failedLoads.current.size === 0) onErrorRef.current(null);
        }
      } catch (err) {
        if (isCurrentRequest()) {
          failedLoads.current.add("history");
          onErrorRef.current(err instanceof ApiError ? String(err.message) : "Could not load messages");
        }
      } finally {
        if (isCurrentRequest()) {
          setIsChatLoading(false);
          if (userId && !archiveGroup) {
            void getOutboxMessagesForChat(userId, requestedChatId).then((outboxItems) => {
              if (!outboxItems || outboxItems.length === 0 || !isCurrentRequest()) return;
              applyMessagesForChatRef.current(requestedChatId, (current) =>
                mergeOutboxPendingMessages(current, outboxItems, currentUser)
              );
            }).catch(() => undefined);
          }
        }
      }
    },
    [
      accessTokenRef,
      archiveGroup,
      chatMutationVersionRef,
      chatsRef,
      historyCursorRef,
      messageCacheRef,
      setChats,
      setIsChatLoading,
      setMessages,
      setPinIndex,
      setPinnedMessages,
      setSelectedChat
    ]
  );

  const syncDeltas = useCallback(async () => {
    const accessToken = accessTokenRef.current;
    const userId = currentUserIdRef.current;
    if (!accessToken || !userId || deltaSyncInFlightRef.current) return;
    deltaSyncInFlightRef.current = true;
    try {
      await syncChatReplicaDeltas({
        accessToken,
        userId,
        onMessageCreated: async (rawMessage) => {
          const displayMessage = await decryptMessage(rawMessage.chatId, rawMessage, userId);
          applyMessagesForChatRef.current(rawMessage.chatId, (current) => mergeMessageLists(current, [displayMessage]));
          setChats((current) => {
            const next = current.map((chat) =>
              chat.id === rawMessage.chatId ? applyMessagePreviewToChat(chat, displayMessage) : chat,
            );
            void saveCachedChatList(userId, next);
            return next;
          });
          setSelectedChat((current) =>
            current?.id === rawMessage.chatId ? applyMessagePreviewToChat(current, displayMessage) : current,
          );
        },
      });
    } catch {
      // The encrypted cache remains usable; a later visibility wake-up retries.
    } finally {
      deltaSyncInFlightRef.current = false;
    }
  }, [accessTokenRef, setChats, setSelectedChat]);

  const syncCurrentView = useCallback(async () => {
    if (!hasLoadedOverviewRef.current) {
      await loadOverview();
      await loadSelectedChat(activeChatIdRef.current, true);
      return;
    }
    await syncDeltas();
  }, [activeChatIdRef, loadOverview, loadSelectedChat, syncDeltas]);

  const syncCurrentViewRef = useRef(syncCurrentView);
  useEffect(() => {
    syncCurrentViewRef.current = syncCurrentView;
  }, [syncCurrentView]);
  const reloadOverview = useCallback(() => {
    void syncCurrentViewRef.current();
  }, []);

  // Mount / auth-token arrival: load cached chats first, then overview once per access-token presence.
  useEffect(() => {
    if (!accessTokenRef.current) {
      return;
    }
    const userId = currentUser?.id;
    if (userId && chatsRef.current.length === 0) {
      const localCached = loadCachedChatListFromLocalStorage<Chat>(userId);
      if (localCached?.length) {
        setChats(localCached);
        const cachedChat = chatId ? localCached.find((chat) => chat.id === chatId) : null;
        if (cachedChat) setSelectedChat(cachedChat);
        setIsLoading(false);
      }
      void loadCachedChatList<Chat>(userId).then((cached) => {
        if (cached && cached.length > 0 && chatsRef.current.length === 0) {
          setChats(cached);
          setIsLoading(false);
        }
      }).catch(() => undefined);
    }
    void loadOverview();
  }, [accessTokenRef, currentUser?.id, loadOverview, setChats, setIsLoading]);

  // Route chat changes only — never re-fire because callback identity churned.
  useEffect(() => {
    void loadSelectedChat(chatId);
  }, [archiveGroup, chatId, loadSelectedChat]);

  useEffect(() => {
    function syncWhenVisible() {
      if (document.visibilityState === "visible") {
        void syncCurrentViewRef.current();
      }
    }

    document.addEventListener("visibilitychange", syncWhenVisible);
    window.addEventListener("focus", syncWhenVisible);

    return () => {
      document.removeEventListener("visibilitychange", syncWhenVisible);
      window.removeEventListener("focus", syncWhenVisible);
    };
  }, []);

  const retryFailedLoads = async () => {
    const failed = new Set(failedLoads.current);
    await Promise.all([
      ...(failed.has("overview") ? [loadOverview()] : []),
      ...(failed.has("history") ? [loadSelectedChat(chatId)] : [])
    ]);
  };
  return { loadOverview, loadSelectedChat, syncCurrentView, reloadOverview, retryFailedLoads };
}
export type ChatDataLoader = ReturnType<typeof useChatDataLoader>;

