import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConversationPanel } from "./ConversationPanel";
import type { Chat, Message } from "../../../api/chats";
import type { User } from "../../../api/auth";
import type { UseMessageThreadResult } from "./useMessageThread";
import type { UseMessageComposerResult } from "../composer/useMessageComposer";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mountedRoots: Root[] = [];

afterEach(() => {
  while (mountedRoots.length > 0) {
    const root = mountedRoots.pop();
    act(() => {
      root?.unmount();
    });
  }
  document.body.innerHTML = "";
});

function createMockChat(): Chat {
  return {
    id: "chat-1",
    familyId: "fam-1",
    type: "direct",
    title: "Direct Chat",
    description: null,
    isEncrypted: false,
    encryptionProtocol: "server_at_rest",
    mediaVisibility: "members",
    isPinned: false,
    isFavorite: false,
    unreadCount: 0,
    commentsEnabled: true,
    myMediaVisibilityApproval: false,
    createdBy: "user-1",
    createdAt: "2026-08-17T10:00:00.000Z",
    updatedAt: "2026-08-17T10:00:00.000Z",
    members: []
  };
}

function createMockMessage(): Message {
  return {
    id: "msg-1",
    chatId: "chat-1",
    senderId: "user-1",
    senderDisplayName: "User 1",
    type: "text",
    content: "Test message",
    encryptionProtocol: "server_at_rest",
    ciphertext: null,
    nonce: null,
    keyVersion: null,
    encryptionMetadata: null,
    replyToMessageId: null,
    threadRootMessageId: null,
    messageKind: "chat",
    createdAt: "2026-08-17T10:05:00.000Z",
    updatedAt: "2026-08-17T10:05:00.000Z",
    deletedAt: null,
    isEdited: false,
    forwardedFrom: null,
    statuses: [],
    reactions: [],
    attachments: []
  };
}

const mockUser: User = {
  id: "user-1",
  username: "user1",
  displayName: "User 1",
  role: "member",
  familyId: "fam-1",
  isMasterAdmin: false,
  statusEmoji: null,
  statusText: null,
  statusExpiresAt: null
};

describe("ConversationPanel message selection toolbar", () => {
  it("renders only reply and forward buttons (no comment button) when a single message is selected", () => {
    const message = createMockMessage();
    const chat = createMockChat();

    const mockThread = {
      messages: [message],
      visibleMessages: [message],
      threadRootMessage: null,
      threadRootMessageId: null,
      messageSearch: "",
      isMessageSearchOpen: false,
      selectedMessageIds: ["msg-1"],
      isMessageSelectionMode: true,
      clearSelectedMessages: vi.fn(),
      setPendingBulkForward: vi.fn(),
      setForwardTarget: vi.fn(),
      handleReplyToMessage: vi.fn(),
      pinnedMessages: [],
      pinIndex: 0,
      messagesPanelRef: { current: null },
      threadReplyCounts: new Map()
    } as unknown as UseMessageThreadResult;

    const mockComposer = {
      composer: "",
      pendingAttachments: [],
      composerInputRef: { current: null }
    } as unknown as UseMessageComposerResult;

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    mountedRoots.push(root);

    act(() => {
      root.render(
        <ConversationPanel
          thread={mockThread}
          composer={mockComposer}
          accessToken="token"
          currentUser={mockUser}
          selectedChat={chat}
          activeChatId="chat-1"
          chats={[chat]}
          members={[]}
          memberLookup={new Map()}
          isChatLoading={false}
          typingNames={[]}
          callPhase="idle"
          minimizedCallHeader={false}
          headerBelow={false}
          onBackFromArchiveGroup={vi.fn()}
          canAddPeople={false}
          onOpenAddPeople={vi.fn()}
          isChatMenuOpen={false}
          chatMenuRef={{ current: null }}
          onToggleChatMenu={vi.fn()}
          onBack={vi.fn()}
          onOpenDetails={vi.fn()}
          onStartAudioCall={vi.fn()}
          onStartVideoCall={vi.fn()}
          onMarkRead={vi.fn()}
          onTogglePinned={vi.fn()}
          onToggleMuted={vi.fn()}
          onToggleFavorite={vi.fn()}
          channelCommentsDisabledForViewer={false}
          missingCommentThread={false}
          canPostInSelectedChannel={true}
          videoAutoplay={true}
          renderMarkdown={false}
          isDockedEmojiPicker={false}
          showDockedEmojiPicker={false}
          onOpenChat={vi.fn()}
          onOpenImage={vi.fn()}
          onOpenNewChat={vi.fn()}
        />
      );
    });

    const toolbar = container.querySelector(".message-selection-actions");
    expect(toolbar).not.toBeNull();

    const buttons = Array.from(toolbar!.querySelectorAll(".message-selection-action"));
    expect(buttons).toHaveLength(2);
    expect(buttons[0].textContent).toBe("Reply");
    expect(buttons[1].textContent).toBe("Forward");
    expect(toolbar!.textContent).not.toContain("Comment");
  });
});
