import { UserRole } from "./auth";
import { apiRequest } from "./client";
import { FamilyFile } from "./files";
import type { Poll } from "./polls";
import type { CanvasReference } from "./canvas";
import type { ChecklistCard } from "./checklist";

export interface ChatMember {
  id: string;
  displayName: string;
  username: string;
  role: UserRole;
  publicKey: string | null;
  profilePhoto: FamilyFile | null;
  avatarMode?: "photo" | "symbol";
  avatarSymbolId?: string | null;
  avatarColorId?: string | null;
  email?: string | null;
  bio?: string | null;
  timezone?: string | null;
  isOnline?: boolean;
  lastSeenAt?: string | null;
  lastSeenVisibility?: "family" | "nobody";
}

export interface Chat {
  id: string;
  familyId: string;
  type: "family" | "direct" | "group" | "channel" | "voice" | "archive";
  title: string | null;
  description?: string | null;
  createdBy: string | null;
  mediaVisibility: "family" | "members";
  commentsEnabled: boolean;
  encryptionProtocol: MessageEncryptionProtocol;
  mediaVisibilityPendingApproval: boolean;
  mediaVisibilityApprovalCount: number;
  mediaVisibilityApprovalRequired: number;
  myMediaVisibilityApproval: boolean;
  chatPhoto: FamilyFile | null;
  avatarMode?: "photo" | "symbol";
  avatarSymbolId?: string | null;
  avatarColorId?: string | null;
  createdAt: string;
  updatedAt: string;
  members: ChatMember[];
  unreadCount: number;
  lastMessageId: string | null;
  lastMessageSenderId: string | null;
  lastMessageSenderDisplayName: string | null;
  lastMessageContent: string | null;
  lastMessageType: Message["type"] | null;
  lastMessageCreatedAt: string | null;
  isMuted: boolean;
  mutedUntil?: string | null;
  quietHoursEnabled?: boolean;
  quietHoursStart?: string | null;
  quietHoursEnd?: string | null;
  notificationMode?: "all" | "mentions_only" | "specific_senders";
  notifySenderIds?: string[];
  alwaysNotifyMentions?: boolean;
  isPinned: boolean;
  isFavorite: boolean;
  wallpaper?: FamilyFile | null;
  pinPermission?: "everyone" | "admins_only";
  messageDelaySeconds?: number;
  activeCall?: Record<string, any> | null;
}

export type MessageEncryptionProtocol = "end_to_end" | "server_at_rest" | "legacy_plaintext";

export interface MessageStatus {
  userId: string;
  status: "sent" | "delivered" | "read";
  createdAt: string;
}

export interface MessageForward {
  messageId: string;
  chatId: string;
  senderId: string;
  senderDisplayName: string | null;
}

export interface MessageReaction {
  emoji: string;
  count: number;
  userIds: string[];
  reacted: boolean;
}
export interface CallHistory {
  roomId?: string;
  status: "missed" | "declined" | "canceled" | "failed" | "completed";
  callType: "audio" | "video";
  callerId: string;
  calleeId: string;
  durationSeconds?: number | null;
}

export interface MessageCollectionCard {
  id: string;
  title?: string;
  displayKind?: "folder" | "album" | "music-album";
  contentType?: "mixed" | "media" | "audio" | "documents" | "custom";
  itemCount?: number;
  available: boolean;
}

export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  senderDisplayName: string | null;
  type: "text" | "image" | "video" | "file" | "mixed" | "call" | "poll" | "collection" | "canvas" | "checklist";
  content: string | null;
  encryptionProtocol: MessageEncryptionProtocol;
  ciphertext: string | null;
  nonce: string | null;
  keyVersion: number | null;
  encryptionMetadata: string | null;
  replyToMessageId: string | null;
  threadRootMessageId: string | null;
  messageKind: "chat" | "thread";
  commentCount?: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  isEdited: boolean;
  forwardedFrom?: MessageForward | null;
  importAttribution?: import("./chatTransferTypes").MessageImportAttribution | null;
  statuses: MessageStatus[];
  reactions: MessageReaction[];
  attachments: FamilyFile[];
  clientMessageId?: string;
  /** Stable UI identity retained after the server confirms an optimistic message. */
  renderKey?: string;
  call?: CallHistory | null;
  poll?: Poll | null;
  collection?: MessageCollectionCard | null;
  canvas?: CanvasReference | null;
  checklist?: ChecklistCard | null;
  deliveryError?: string;
  deliveryState?: "sending" | "failed" | "scheduled";
  scheduledFor?: string | null;
  isReminder?: boolean;
}

export function sendCollectionMessage(accessToken: string, chatId: string, collectionId: string) {
  return apiRequest<Message>(`/api/chats/${chatId}/messages`, {
    method: "POST",
    accessToken,
    body: { type: "collection", content: null, collectionId }
  });
}

export function getChats(accessToken: string) {
  return apiRequest<Chat[]>("/api/chats", { accessToken });
}

export interface MessageHistoryPage {
  messages: Message[];
  nextBefore: string;
  hasMore: boolean;
}

export interface MessageArchiveGroup {
  sourceChatId: string;
  messageCount: number;
}

export function getMessageArchive(accessToken: string) {
  return apiRequest<Chat>("/api/message-archive", { accessToken });
}

export function getMessageArchiveGroups(accessToken: string) {
  return apiRequest<MessageArchiveGroup[]>("/api/message-archive/groups", { accessToken });
}

export function archiveMessage(accessToken: string, messageId: string) {
  return apiRequest<Message>(`/api/messages/${messageId}/archive`, { method: "POST", accessToken });
}

export function getChat(accessToken: string, chatId: string) {
  return apiRequest<Chat>(`/api/chats/${chatId}`, { accessToken });
}

export function createDirectChat(accessToken: string, userId: string) {
  return apiRequest<Chat>("/api/chats/direct", {
    method: "POST",
    accessToken,
    body: { userId }
  });
}

export function createGroupChat(
  accessToken: string,
  payload: { title: string; memberIds: string[] }
) {
  return apiRequest<Chat>("/api/chats/group", {
    method: "POST",
    accessToken,
    body: payload
  });
}

export function createChannelChat(
  accessToken: string,
  payload: { title: string; memberIds: string[] }
) {
  return apiRequest<Chat>("/api/chats/channel", {
    method: "POST",
    accessToken,
    body: payload
  });
}

export function createVoiceChat(
  accessToken: string,
  payload: { title: string; memberIds: string[] }
) {
  return apiRequest<Chat>("/api/chats/voice", {
    method: "POST",
    accessToken,
    body: payload
  });
}

export function updateChat(
  accessToken: string,
  chatId: string,
  payload: {
    title?: string;
    description?: string | null;
    mediaVisibility?: "family" | "members";
    chatPhotoFileId?: string;
    avatarMode?: "photo" | "symbol";
    avatarSymbolId?: string | null;
    avatarColorId?: string | null;
    commentsEnabled?: boolean;
  }
) {
  return apiRequest<Chat>(`/api/chats/${chatId}`, {
    method: "PATCH",
    accessToken,
    body: payload
  });
}

export function addChatMembers(accessToken: string, chatId: string, userIds: string[]) {
  return apiRequest<Chat>(`/api/chats/${chatId}/members`, {
    method: "POST",
    accessToken,
    body: { userIds }
  });
}

export function updateChatPreferences(
  accessToken: string,
  chatId: string,
  payload: {
    isMuted?: boolean;
    mutedUntil?: string | null;
    clearMutedUntil?: boolean;
    quietHoursEnabled?: boolean;
    quietHoursStart?: string | null;
    quietHoursEnd?: string | null;
    notificationMode?: "all" | "mentions_only" | "specific_senders";
    notifySenderIds?: string[];
    alwaysNotifyMentions?: boolean;
    isPinned?: boolean;
    isFavorite?: boolean;
    wallpaperFileId?: string | null;
  }
) {
  return apiRequest<Chat>(`/api/chats/${chatId}/preferences`, {
    method: "PATCH",
    accessToken,
    body: payload
  });
}

export function getMessageHistoryPage(
  accessToken: string,
  chatId: string,
  before?: string,
  limit = 50,
  threadRootMessageId?: string,
  archiveGroup?: string
) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (before) {
    params.set("before", before);
  }
  if (threadRootMessageId) {
    params.set("threadRootMessageId", threadRootMessageId);
  }
  if (archiveGroup) {
    params.set("archiveGroup", archiveGroup);
  }
  return apiRequest<MessageHistoryPage>(`/api/chats/${chatId}/messages?${params.toString()}`, { accessToken });
}

export function getMessages(
  accessToken: string,
  chatId: string,
  before?: string,
  limit = 50,
  threadRootMessageId?: string,
  archiveGroup?: string
) {
  return getMessageHistoryPage(accessToken, chatId, before, limit, threadRootMessageId, archiveGroup).then((page) => page.messages);
}

export function getMessage(accessToken: string, messageId: string) {
  return apiRequest<Message>(`/api/messages/${encodeURIComponent(messageId)}`, { accessToken });
}

export function sendMessage(
  accessToken: string,
  chatId: string,
  content: string | null,
  fileIds: string[] = [],
  replyToMessageId: string | null = null,
  threadRootMessageId: string | null = null,
  encryption?: {
    encryptionProtocol: MessageEncryptionProtocol;
    ciphertext?: string | null;
    nonce?: string | null;
    keyVersion?: number | null;
    encryptionMetadata?: string | null;
  },
  mentionedUserIds: string[] = [],
  attachmentsPending = false,
  operationId?: string
) {
  return apiRequest<Message>(`/api/chats/${chatId}/messages`, {
    method: "POST",
    accessToken,
    headers: operationId ? { "X-Stovo-Operation-Id": operationId } : undefined,
    body: {
      type: fileIds.length ? "mixed" : "text",
      content,
      // A duplicated ID cannot represent two message attachments: the backend
      // stores one association per (message, file). Preserve selection order
      // while making retry/cache merges harmless.
      fileIds: [...new Set(fileIds)],
      replyToMessageId,
      threadRootMessageId,
      ...encryption,
      mentionedUserIds,
      // Omit the flag for normal messages so clients remain compatible with a
      // server that has not yet rolled out background attachments.
      ...(attachmentsPending ? { attachmentsPending: true } : {})
    }
  });
}

export function attachMessageFiles(accessToken: string, messageId: string, fileIds: string[]) {
  return apiRequest<Message>(`/api/messages/${messageId}/attachments`, {
    method: "POST",
    accessToken,
    body: { fileIds: [...new Set(fileIds)] }
  });
}

export function forwardMessage(accessToken: string, messageId: string, chatId: string) {
  return apiRequest<Message>(`/api/messages/${messageId}/forward`, {
    method: "POST",
    accessToken,
    body: { chatId }
  });
}

export function markMessageRead(accessToken: string, messageId: string) {
  return apiRequest<Message>(`/api/messages/${messageId}/read`, {
    method: "PATCH",
    accessToken
  });
}

export function addMessageReaction(accessToken: string, messageId: string, emoji: string) {
  return apiRequest<Message>(`/api/messages/${messageId}/reactions`, {
    method: "POST",
    accessToken,
    body: { emoji }
  });
}

export function removeMessageReaction(accessToken: string, messageId: string, emoji: string) {
  return apiRequest<Message>(`/api/messages/${messageId}/reactions/${encodeURIComponent(emoji)}`, {
    method: "DELETE",
    accessToken
  });
}

export function editMessage(accessToken: string, messageId: string, content: string) {
  return apiRequest<Message>(`/api/messages/${messageId}`, {
    method: "PATCH",
    accessToken,
    body: { content }
  });
}

export function deleteMessage(accessToken: string, messageId: string, scope: "everyone" | "me") {
  return apiRequest<{ messageId: string; chatId: string }>(
    `/api/messages/${messageId}?scope=${scope}`,
    {
      method: "DELETE",
      accessToken
    }
  );
}

export interface PinnedMessage {
  chatId: string;
  messageId: string;
  pinnedBy: string;
  pinnedAt: string;
  message: Message;
}

export function getPinnedMessages(accessToken: string, chatId: string) {
  return apiRequest<PinnedMessage[]>(`/api/chats/${chatId}/pins`, { accessToken });
}

export function pinMessage(accessToken: string, chatId: string, messageId: string) {
  return apiRequest<PinnedMessage>(`/api/chats/${chatId}/pins/${messageId}`, {
    method: "POST",
    accessToken
  });
}

export function unpinMessage(accessToken: string, chatId: string, messageId: string) {
  return apiRequest<{ chatId: string; messageId: string }>(
    `/api/chats/${chatId}/pins/${messageId}`,
    {
      method: "DELETE",
      accessToken
    }
  );
}

export function updateChatPinPermission(
  accessToken: string,
  chatId: string,
  pinPermission: "everyone" | "admins_only"
) {
  return apiRequest<Chat>(`/api/chats/${chatId}`, {
    method: "PATCH",
    accessToken,
    body: { pinPermission }
  });
}

export function updateChatMessageDelay(
  accessToken: string,
  chatId: string,
  messageDelaySeconds: number
) {
  return apiRequest<Chat>(`/api/chats/${chatId}`, {
    method: "PATCH",
    accessToken,
    body: { messageDelaySeconds }
  });
}
