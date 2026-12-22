import { readCssSource } from "./test/cssSource";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const styles = readCssSource("src/styles.css");
const composer = readFileSync("src/features/chats/composer/Composer.tsx", "utf8");
const composerEmojiPicker = readFileSync(
  "src/features/chats/composer/ComposerEmojiPicker.tsx",
  "utf8"
);
const pendingAttachmentsStrip = readFileSync(
  "src/features/chats/composer/PendingAttachmentsStrip.tsx",
  "utf8"
);
const chatHeader = readFileSync("src/features/chats/conversation/ChatHeader.tsx", "utf8");
const useMessageComposerSource = readFileSync(
  "src/features/chats/composer/useMessageComposer.ts",
  "utf8"
);
const useChatsPageControllerSource = readFileSync(
  "src/features/chats/useChatsPageController.ts",
  "utf8"
);
const useChatSurfaceDismissalSource = readFileSync(
  "src/features/chats/useChatSurfaceDismissal.ts",
  "utf8"
);
const audioPlayer = readFileSync("src/components/AudioPlayer.tsx", "utf8");
const rule = (selector: string) => {
  const start = styles.indexOf(`${selector} {`);
  return styles.slice(start, styles.indexOf("}", start));
};
const lastRule = (selector: string) => {
  const start = styles.lastIndexOf(`${selector} {`);
  return styles.slice(start, styles.indexOf("}", start));
};
const desktopRule = (selector: string) => {
  const desktopMedia = styles.indexOf(
    "@media (min-width: 1200px) {",
    styles.indexOf("/* Desktop conversation chrome")
  );
  const start = styles.indexOf(`${selector} {`, desktopMedia);
  return styles.slice(start, styles.indexOf("}", start));
};
const mobileChatRule = (selector: string) => {
  const firstMobileMedia = styles.indexOf("@media (max-width: 1024px) {");
  const chatMobileMedia = styles.indexOf("@media (max-width: 1024px) {", firstMobileMedia + 1);
  const start = styles.indexOf(`${selector} {`, chatMobileMedia);
  return styles.slice(start, styles.indexOf("}", start));
};
const composerIconControlRule = (state = "") => {
  const start = styles.indexOf(`.message-composer .file-picker${state},`);
  return styles.slice(start, styles.indexOf("}", start));
};

describe("docked emoji picker styles", () => {
  it("keeps composer attachment and emoji controls as plain icons", () => {
    expect(composerIconControlRule()).toContain("background: transparent;");
    expect(composerIconControlRule()).toContain("border-radius: var(--radius-circle);");
    expect(composerIconControlRule(":hover")).toContain("background: color-mix(");
    expect(composerIconControlRule(":focus-visible")).toContain("background: color-mix(");
    expect(composerIconControlRule(":focus-visible")).toContain("box-shadow: none;");
    expect(composerIconControlRule(":focus-visible")).toContain("outline: 2px solid var(--accent-primary);");
    expect(composerIconControlRule(":active")).toContain("background: color-mix(");
    expect(rule('.message-composer .emoji-picker-button[aria-expanded="true"]')).toContain(
      "background: color-mix("
    );
  });

  it("uses centered stroked category icons and a compact, scrollable category strip", () => {
    expect(rule(".emoji-picker .epr-cat-btn")).toContain("background-color: transparent;");
    expect(rule(".emoji-picker .epr-cat-btn")).toContain("align-items: center;");
    expect(rule(".emoji-picker .epr-cat-btn")).toContain("justify-content: center;");
    expect(rule(".emoji-picker .epr-cat-btn")).toContain("background-image: none !important;");
    expect(rule(".emoji-picker .epr-cat-btn")).toContain("min-height: var(--epr-category-navigation-button-size);");
    expect(rule(".emoji-picker .epr-cat-btn.epr-active")).toContain(
      "background-color: color-mix(in oklab, var(--accent-primary) 16%, transparent);"
    );
    expect(rule(".emoji-picker .epr-cat-btn.epr-active")).toContain("color: var(--accent-primary) !important;");
    expect(rule(".emoji-picker")).toContain("--epr-category-navigation-button-size: 28px;");
    expect(rule(".emoji-picker .epr-category-nav")).toContain("overflow-x: auto;");
    expect(rule(".emoji-picker .epr-category-nav")).toContain("box-sizing: border-box;");
    expect(rule(".emoji-picker .epr-category-nav")).toContain("gap: 2px;");
    expect(rule(".emoji-picker .epr-category-nav")).toContain("justify-content: space-between;");
    expect(rule(".emoji-picker .epr-category-nav")).toContain("padding: 6px 6px;");
    expect(rule(".emoji-picker")).not.toContain("--epr-horizontal-padding: 0px;");
    expect(rule(".emoji-picker")).not.toContain("--epr-category-padding: 0px;");
    expect(rule(".emoji-picker")).not.toContain("--epr-emoji-padding: 0px;");
    expect(rule(".emoji-picker .epr-cat-btn:focus::before")).toContain("display: none;");
  });

  it("uses the picker's own dark sprite theme", () => {
    expect(composerEmojiPicker).toContain('theme={theme === "light" ? Theme.LIGHT : Theme.DARK}');
    expect(composerEmojiPicker).toContain("categoryIcons={EMOJI_CATEGORY_ICONS}");
    expect(styles).not.toContain(':root[data-theme-mode="dark"] .emoji-picker .epr-cat-btn');
  });

  it("docks the picker under the composer on native platforms", () => {
    expect(useChatsPageControllerSource).toContain("const isDockedEmojiPicker = Capacitor.isNativePlatform();");
    expect(useMessageComposerSource).toContain("const emojiPickerDockRef = useRef<HTMLDivElement | null>(null);");
    expect(useChatSurfaceDismissalSource).toContain("!emojiPickerDockRef.current?.contains(event.target as Node)");
    expect(rule(".messenger-shell.has-active-chat .message-composer--emoji-docked .emoji-picker-dock")).toContain(
      "margin-inline: calc(-1 * (var(--mobile-edge-inset-x) + 8px));"
    );
  });
});

describe("active chat message spacing", () => {
  it("keeps pending attachments inside the floating composer", () => {
    expect(composer).toContain("<PendingAttachmentsStrip");
    expect(pendingAttachmentsStrip).toContain('className="composer-attachments-strip"');
    expect(pendingAttachmentsStrip).toContain("PendingAttachmentCard");
  });

  it("does not restore an opaque surface behind the active-chat composer", () => {
    expect(rule(".messenger-shell.has-active-chat .message-composer")).not.toContain(
      "background: var(--island-surface);"
    );
  });

  it("keeps the composer transparent without a drop shadow", () => {
    expect(rule(".messenger-shell.has-active-chat .message-composer")).toContain(
      "background: transparent;"
    );
    expect(rule(".messenger-shell.has-active-chat .message-composer")).toContain(
      "box-shadow: none;"
    );
  });

  it("adds 2px of horizontal inset to chat messages without changing the composer inset", () => {
    expect(rule(".messenger-shell.has-active-chat .messages-panel")).toContain(
      "padding-inline: var(--active-chat-message-content-inset-x);"
    );
    expect(styles).toContain(
      "--active-chat-message-content-inset-x: calc(var(--active-chat-message-inset-x) + 2px);"
    );
    expect(rule(".messenger-shell.has-active-chat .message-composer")).toContain(
      "margin-inline: var(--active-chat-message-inset-x);"
    );
    expect(mobileChatRule(".messenger-shell.has-active-chat .messages-panel")).toContain(
      "var(--active-chat-message-content-inset-x) 10px;"
    );
    expect(mobileChatRule(".messenger-shell.has-active-chat .messages-panel")).toContain(
      "--message-list-inline-end: var(--active-chat-message-content-inset-x);"
    );
  });

  it("reserves matching scrollbar gutters so message content is visually centered", () => {
    expect(rule(".messenger-shell.has-active-chat .messages-panel")).toContain(
      "scrollbar-gutter: stable both-edges;"
    );
  });

  it("does not apply Markdown list indentation to the chat message list", () => {
    expect(styles).not.toMatch(/(?:^|\n)\.message-list \{\r?\n  margin: 0.35em 0;/);
    expect(styles).toContain(".message-body .message-list {");
  });
});

describe("message context menu glass treatment", () => {
  it("uses the shared dark gray surface without an outer border", () => {
    expect(rule(".message-context-menu")).toContain("background: var(--chat-popup-surface);");
    expect(rule(".message-context-menu")).toContain("backdrop-filter: blur(24px) saturate(1.35);");
    expect(rule(".message-context-menu")).toContain("border-radius: var(--radius-panel);");
    expect(rule(".message-context-menu")).toContain("border: 0;");
    expect(rule(".message-context-menu")).not.toContain("inset 0 1px");
    expect(rule(".message-context-menu button")).toContain("border-radius: var(--radius-surface);");
    expect(rule(".message-context-reactions button")).toContain("border-radius: var(--radius-circle);");
  });

  it("shares the surface across the emoji picker and attachment file menu", () => {
    expect(styles).toContain("--chat-popup-surface: var(--color-palette-e14ae6e5ea08);");
    expect(rule(".emoji-picker")).toContain("background: var(--chat-popup-surface);");
    expect(rule(".emoji-picker")).toContain("border: 0;");
    const webEmojiPicker = lastRule(':root[data-platform="web"] .emoji-picker');
    expect(webEmojiPicker).toContain("background: var(--chat-popup-surface);");
    expect(webEmojiPicker).toContain("border: 0;");

    const attachmentMenu = rule(':root[data-platform="web"] .attachment-picker-web-menu');
    expect(attachmentMenu).toContain("background: var(--chat-popup-surface);");
    expect(attachmentMenu).toContain("border: 0;");
  });
});

describe("mobile chat chrome", () => {
  it("uses canvas fades and glass surfaces without moving the chat list start", () => {
    expect(rule(".messenger-shell.chat-list-view .chat-sidebar-header")).toContain(
      "background: transparent;"
    );
    expect(rule(".messenger-shell.chat-list-view .chat-list")).toContain(
      "mask-image: linear-gradient(to bottom, transparent 0%, var(--color-palette-7b2817bf9b80) 12px);"
    );
    expect(mobileChatRule(".app-frame > .app-nav")).toContain(
      "background: transparent;"
    );
  });
});

describe("native conversation viewport and presence", () => {
  it("keeps grouped archive titles on one line", () => {
    const archiveTitleRow = lastRule(".chat-title-group--archive-group .chat-title-row");

    expect(archiveTitleRow).toContain("display: flex;");
    expect(archiveTitleRow).toContain("white-space: nowrap;");
  });

  it("uses the standard tab alignment for both archive views", () => {
    expect(lastRule(".quick-access-panel-tabs")).toContain("margin-left: 28px;");
  });

  it("matches the standard chat title gap in the archive panel header", () => {
    expect(lastRule(".messenger-shell.has-active-chat .chat-detail-header--floating.quick-access-standard-header")).toContain("gap: 8px;");
  });

  it("keeps quick-access tabs clear of the floating panel header", () => {
    expect(lastRule(".quick-access-panel-tabs")).toContain("margin-top: 52px;");
  });

  it("locks the active Android conversation to the viewport and keeps the message list as its only scroller", () => {
    expect(styles).toContain(':root[data-platform="native"] .messenger-shell.has-active-chat');
    expect(styles).toContain("height: 100dvh;");
    expect(styles).toContain("overflow: hidden;");
    expect(
      lastRule(':root[data-platform="native"] .messenger-shell.has-active-chat .messages-panel')
    ).toContain("overflow-y: auto;");
  });

  it("ends the native message scroller above an open docked emoji picker", () => {
    expect(
      lastRule(':root[data-platform="native"] .messenger-shell.has-active-chat .messages-panel--emoji-docked')
    ).toContain("margin-bottom: calc(min(320px, 42vh) + 56px + max(8px, env(safe-area-inset-bottom)));");
  });

  it("uses a status-bar-safe black header gradient and shows typing next to the chat name", () => {
    expect(
      lastRule(':root[data-platform="native"] .messenger-shell.has-active-chat .chat-detail-header--floating::before')
    ).toContain("linear-gradient(to bottom, var(--color-palette-7b2817bf9b80) 0%, var(--color-palette-190bdc64d2dc) 100%)");
    expect(chatHeader).toContain('className="chat-title-row"');
    expect(chatHeader).toContain('className="chat-presence"');
    expect(chatHeader.indexOf('className="typing-dots"')).toBeGreaterThan(
      chatHeader.indexOf('className="chat-title-row"')
    );
  });
});

describe("message media sizing", () => {
  it("gives videos and photo albums the wider media bubble width", () => {
    expect(rule(".message-bubble.has-photo-attachments")).toContain(
      "max-width: min(560px, 86%);"
    );
    expect(rule(".message-bubble.has-photo-attachments:has(.message-media-album)")).toContain(
      "max-width: min(560px, 86%);"
    );
    expect(styles).toContain(".message-bubble.has-photo-attachments:has(.message-video-attachment),");
    expect(rule(".message-bubble:has(.message-video-attachment):not(:has(.message-photo-attachment))")).toContain(
      "width: min(560px, 86%);"
    );
  });

  it("narrows portrait-only video bubbles relative to landscape", () => {
    expect(
      rule(
        ".message-bubble:has(.message-video-attachment):not(:has(.message-photo-attachment)):not(:has(.message-media-album)):has(.video-player.is-portrait)"
      )
    ).toContain("width: min(400px, 68%);");
  });

  it("reduces bubble and media widths when the chat area is narrow without shrinking message text", () => {
    const narrowContainerStart = styles.lastIndexOf("@container chat-messages (max-width: 720px)");
    const narrowContainerRules = styles.slice(
      narrowContainerStart,
      styles.indexOf("\n}", narrowContainerStart) + 2
    );
    const albumChildStart = styles.indexOf(".message-media-album-cell .message-photo-attachment,");
    const albumChildRule = styles.slice(albumChildStart, styles.indexOf("}", albumChildStart));

    expect(styles).toMatch(/\.messages-panel\s*\{[^}]*container-name: chat-messages;/);
    expect(styles).toMatch(/\.messages-panel\s*\{[^}]*container-type: inline-size;/);
    expect(lastRule(".message-bubble")).toContain("max-width: 82%;");
    expect(lastRule(".message-bubble.has-photo-attachments")).toContain(
      "max-width: min(420px, 78%);"
    );
    expect(lastRule(".message-bubble:has(.message-video-attachment):not(:has(.message-photo-attachment))")).toContain(
      "width: min(420px, 78%);"
    );
    expect(lastRule(".message-bubble:has(.document-preview-card)")).toContain(
      "width: min(420px, 100%);"
    );
    expect(narrowContainerRules).toContain(
      ':root[data-platform="web"] .messages-panel .message-bubble.has-photo-attachments:has(.message-video-attachment)'
    );
    expect(narrowContainerRules).toContain(
      ':root[data-platform="web"] .messages-panel .message-bubble:has(.message-video-attachment):not(:has(.message-photo-attachment))'
    );
    expect(narrowContainerRules).toContain(
      ':root[data-platform="web"] .messages-panel .message-bubble:has(.message-video-attachment):not(:has(.message-photo-attachment)):not(:has(.message-media-album)):has(.video-player.is-portrait)'
    );
    expect(narrowContainerRules).toContain("width: min(320px, 62%);");
    expect(rule(".message-media-album")).toContain("width: 100%;");
    expect(albumChildRule).toContain("width: 100%;");
    expect(styles).toMatch(
      /@media \(min-width: 1200px\) \{[\s\S]*?\.message-bubble\.has-photo-attachments:has\(\.message-video-attachment\),[\s\S]*?width: min\(420px, 84%\);/
    );
    expect(rule(".message-bubble")).toContain(
      "font-size: calc(var(--font-size-body) * var(--message-scale));"
    );
  });

  it("uses compact media and document preview widths below the 1600px centered chat layout", () => {
    const belowWideLayoutStart = styles.lastIndexOf(
      "@media (min-width: 681px) and (max-width: 1599px)"
    );
    expect(belowWideLayoutStart).toBeGreaterThan(-1);
    const belowWideLayoutRules = styles.slice(
      belowWideLayoutStart,
      styles.indexOf("\n}", belowWideLayoutStart) + 2
    );

    expect(belowWideLayoutRules).toContain(".message-bubble.has-photo-attachments");
    expect(belowWideLayoutRules).toContain("max-width: min(420px, 78%);");
    expect(belowWideLayoutRules).toContain(
      ".message-bubble:has(.message-video-attachment):not(:has(.message-photo-attachment))"
    );
    expect(belowWideLayoutRules).toContain("width: min(420px, 78%);");
    expect(belowWideLayoutRules).toContain(".message-bubble:has(.document-preview-card)");
    expect(belowWideLayoutRules).toContain("width: min(420px, 100%);");
    expect(belowWideLayoutRules).toContain("object-fit: contain;");
    expect(belowWideLayoutRules).toContain("height: auto;");
    expect(belowWideLayoutRules).toContain("max-height: none;");
    expect(belowWideLayoutRules).toContain(".document-inline-preview");
    expect(belowWideLayoutRules).toContain("aspect-ratio: auto;");
    expect(belowWideLayoutRules).toContain("overflow: visible;");
    expect(belowWideLayoutRules).toContain("width: min(320px, 62%);");
    expect(belowWideLayoutRules).toContain(
      ':root[data-platform="web"] .messages-panel .message-bubble.has-photo-attachments:has(.message-video-attachment)'
    );
    expect(styles).toMatch(
      /@media \(min-width: 1600px\) \{[\s\S]*?\.messenger-shell \.chat-layout:not\(\.voice-call-expanded\) > \.chat-detail/
    );
  });
});

describe("native fullscreen video player", () => {
  it("uses the full viewport on the existing video stage", () => {
    expect(rule(".video-player:fullscreen")).toContain("height: 100vh;");
    expect(rule(".video-player:fullscreen")).toContain("width: 100vw;");
    expect(rule(".video-player:fullscreen")).toContain("max-height: none;");
    expect(rule(".video-player:fullscreen")).toContain("max-width: none;");
    expect(rule(".video-player:fullscreen")).toContain("aspect-ratio: auto;");
  });
});

describe("desktop chat refinements", () => {
  it("keeps the sidebar chrome above a full-height scrollable chat list", () => {
    expect(desktopRule(".chat-sidebar-header")).toContain("margin: 0;");
    expect(desktopRule(".chat-sidebar-header")).toContain("position: sticky;");
    expect(desktopRule(".chat-list")).toContain("margin-top: 4px;");
  });

  it("uses the floating composer and leaves room below the final message", () => {
    expect(desktopRule(".messenger-shell.has-active-chat .message-composer")).toContain(
      "background: transparent;"
    );
    expect(desktopRule(".messenger-shell.has-active-chat .messages-panel")).toContain("padding-bottom: 18px;");
  });

  it("keeps landscape video messages within their bubble and isolates audio-player interactions", () => {
    expect(rule(".video-player.is-landscape")).toContain("width: 100%;");
    expect(audioPlayer).toContain("onContextMenu={stopInteraction}");
  });

  it("removes the desktop active-nav border while retaining a subtle selection", () => {
    const activeNavRule = ".app-frame > .app-nav.app-nav--active-variant-a > .app-nav-links > a.active";
    expect(desktopRule(activeNavRule)).toContain("border: 0;");
    expect(desktopRule(activeNavRule)).toContain("opacity: 1;");
  });

  it("pins Variant A navigation without letting page content enter its rail", () => {
    expect(styles).toContain(".app-frame > :not(.app-nav) {");
    expect(styles).toContain("grid-column: 2;");
    expect(styles).toContain(".app-frame > .app-nav.app-nav--active-variant-a {");
  });

  it("shows a circular hover target behind inactive sidebar navigation icons", () => {
    expect(styles).toContain(".app-frame > .app-nav > .app-nav-links > a:not(.active):hover {");
  });

  it("applies the narrow-layout refinements to browser and native rendering", () => {
    expect(styles).toContain(':root[data-platform="web"] .messenger-shell.chat-list-view .chat-sidebar-header');
    expect(styles).toContain(':root[data-platform="web"] .messenger-shell.has-active-chat .message-composer');
    expect(styles).toContain(':root[data-platform="web"] .app-frame > .app-nav.app-nav--active-variant-a');
    expect(styles).toContain(':root[data-platform="native"] .messenger-shell.chat-list-view .chat-sidebar-header');
    expect(styles).toContain(':root[data-platform="native"] .messenger-shell.has-active-chat .message-composer');
  });
});

describe("emoji-only message sizes", () => {
  it("sizes the Markdown message body for one, two, and three emoji", () => {
    expect(rule(".message-bubble.emoji-only-xl .message-body")).toContain("font-size: var(--font-size-display);");
    expect(rule(".message-bubble.emoji-only-lg .message-body")).toContain("font-size: var(--font-size-display-small);");
    expect(rule(".message-bubble.emoji-only-md .message-body")).toContain("font-size: var(--font-size-heading-small);");
  });

  it("keeps outgoing emoji-only messages flush with the right edge", () => {
    expect(
      rule(
        ".message-bubble.mine:is(.emoji-only-xl, .emoji-only-lg, .emoji-only-md)"
      )
    ).toContain("justify-self: end;");
    expect(
      rule(
        ".message-bubble.mine:is(.emoji-only-xl, .emoji-only-lg, .emoji-only-md)"
      )
    ).toContain("margin-inline-start: auto;");
    expect(
      rule(
        ".message-bubble.mine:is(.emoji-only-xl, .emoji-only-lg, .emoji-only-md)"
      )
    ).toContain("margin-inline-end: calc(-1 * var(--message-list-inline-end));");
  });
});

describe("emoji picker backgrounds", () => {
  it("keeps picker content on one translucent popup surface", () => {
    expect(rule(".emoji-picker")).toContain("background: var(--chat-popup-surface);");
    expect(rule(".emoji-picker .epr-category-nav")).toContain("background: transparent;");
    expect(rule(".emoji-picker .epr-emoji-category-label")).toContain("background: transparent;");
  });
});
