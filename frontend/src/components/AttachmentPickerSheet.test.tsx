import { readCssSource } from "../test/cssSource";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const styles = readCssSource("src/styles.css");
const attachmentSheetSource = readFileSync("src/components/AttachmentPickerSheet.tsx", "utf8");
const mediaPickerSource = readFileSync("src/components/attachment-picker/useMediaPicker.ts", "utf8");
const mediaGridSource = readFileSync("src/components/attachment-picker/MediaGalleryGrid.tsx", "utf8");

describe("AttachmentPickerSheet Android gallery", () => {
  it("uses the translated attachment category catalog instead of hard-coded labels", () => {
    expect(attachmentSheetSource).toContain("strings.attachments.photoOrVideo");
    expect(attachmentSheetSource).toContain("strings.attachments.document");
    expect(attachmentSheetSource).toContain("strings.attachments.music");
    expect(attachmentSheetSource).toContain("strings.attachments.poll");
    expect(attachmentSheetSource).toContain("strings.attachments.checklist");
    expect(attachmentSheetSource).toContain("strings.attachments.canvas");
  });

  it("keeps isolated Gallery, File, Audio, and Poll tabs", () => {
    expect(attachmentSheetSource).toContain('setActiveTab("gallery")');
    expect(attachmentSheetSource).toContain('activeTab === "gallery"');
    expect(attachmentSheetSource).toContain('activeTab === "file"');
    expect(attachmentSheetSource).toContain('activeTab === "audio"');
    expect(attachmentSheetSource).toContain('activeTab === "poll"');
    expect(attachmentSheetSource).not.toContain('activeTab === "location"');
    expect(attachmentSheetSource).not.toContain('activeTab === "article"');
    expect(attachmentSheetSource).not.toContain("SAMPLE_GALLERY_ITEMS");
  });

  it("shows the full message composer element with smile, enlarge, and send buttons", () => {
    expect(attachmentSheetSource).toContain("attachment-picker-message-box");
    expect(attachmentSheetSource).toContain("message-composer-row");
    expect(attachmentSheetSource).toContain("emoji-picker-shell");
    expect(attachmentSheetSource).toContain("EmojiPicker");
    expect(attachmentSheetSource).toContain("MessageEnlargeButton");
    expect(attachmentSheetSource).toContain("attachment-picker-message-send");
    expect(attachmentSheetSource).toContain("placeholder={strings.attachments.message}");
    expect(attachmentSheetSource).toContain("handleSendSelected");
  });

  it("synchronizes message draft with parent composer and preserves draft state across openings", () => {
    expect(attachmentSheetSource).toContain("composer !== undefined ? composer : localDraft");
    expect(attachmentSheetSource).toContain("onComposerChange");
    expect(attachmentSheetSource).toContain("resetSheetState");
    // resetSheetState should not wipe the message text
    const resetFnBody = attachmentSheetSource.match(/const resetSheetState = \(\) => \{([\s\S]*?)\};/)?.[1] ?? "";
    expect(resetFnBody).not.toContain('setMessage("")');
    expect(resetFnBody).not.toContain('setComposer("")');
    expect(resetFnBody).not.toContain('setLocalDraft("")');
  });

  it("supports multiline text and auto-growing height in the gallery message box", () => {
    expect(attachmentSheetSource).toContain("adjustTextareaHeight");
    expect(attachmentSheetSource).toContain("isMultiline");
    expect(attachmentSheetSource).toContain("message-composer-row--multiline");
  });

  it("sends selected files and message or text-only messages from the picker", () => {
    expect(attachmentSheetSource).toContain("onSendSelectedFiles?.(files, messageText)");
    expect(attachmentSheetSource).toContain("onSendSelectedFiles?.([], messageText)");
  });

  it("uses cached media immediately and refreshes the device library for new captures", () => {
    expect(mediaPickerSource).toContain("getCachedNativeMedia");
    expect(mediaPickerSource).toContain("const cached = getCachedNativeMedia");
    expect(mediaPickerSource).toContain("const category = categoryFor(tab)");
    expect(mediaPickerSource).toContain("addNativeMediaLibraryListener");
    expect(mediaPickerSource).toContain('App.addListener("appStateChange"');
    expect(mediaPickerSource).toContain("category === categoryFor(activeTab)");
  });

  it("allows selecting multiple recent audio and document items", () => {
    expect(attachmentSheetSource).toContain("selectedItemIds={selectedItemIds}");
    expect(attachmentSheetSource).toContain("onToggle={toggleSelection}");
    expect(mediaPickerSource).toContain("const toggleSelection");
  });

  it("does not reset the selected tab while loading its media", () => {
    expect(attachmentSheetSource).toMatch(/useEffect\(\(\) => \{[\s\S]*?resetSheetState\(\);[\s\S]*?\}, \[open\]\);/);
    expect(mediaPickerSource).toMatch(/useEffect\(\(\) => \{[\s\S]*?loadRecentItems\(activeTab\)[\s\S]*?\}, \[activeTab, loadRecentItems, open\]\);/);
  });

  it("falls back to Android's picker when the in-app media query is empty or fails", () => {
    expect(mediaGridSource).toContain("copy.emptyGallery");
    expect(mediaGridSource).toContain("copy.galleryError");
    expect(attachmentSheetSource).toContain("onChooseGallery={() => { onPick(\"gallery\"); closeSheet(); }}");
  });

  it("opens the editor directly on photo thumbnail click and toggles selection on top-right checkbox click", () => {
    expect(attachmentSheetSource).toContain("ImageEditorModal");
    expect(attachmentSheetSource).toContain("onPreview={(item) => void openPhotoEditor(item)}");
    expect(attachmentSheetSource).toContain("isSelected={editingMediaItemId ? selectedItemIds.includes(editingMediaItemId) : false}");
    expect(attachmentSheetSource).toContain("onToggleSelect={editingMediaItemId ? () => toggleSelection(editingMediaItemId) : undefined}");
    expect(mediaGridSource).toContain("media-tile-thumb-btn");
    expect(mediaGridSource).toContain("media-tile-checkbox");
    expect(mediaGridSource).toContain("onToggle(item.id)");
  });

  it("defines CSS rules for TG-style attachment sheet, grid layout, inline message box, and bottom nav", () => {
    expect(styles).toContain(".attachment-picker-sheet.tg-style");
    expect(styles).toContain(".attachment-picker-grid");
    expect(styles).toContain(".media-tile-thumb-btn");
    expect(styles).toContain(".media-tile-checkbox");
    expect(styles).toContain("object-fit: cover");
    expect(styles).toContain(".attachment-picker-message-box");
    expect(styles).toContain(".attachment-picker-bottom-nav");
    expect(styles).toContain(".attachment-nav-item.active");
  });

  it("keeps the native mobile gallery edge-to-edge with safe-area composer insets", () => {
    expect(styles).toMatch(/:root\[data-platform="native"\][\s\S]*?\.attachment-picker-sheet\.tg-style[\s\S]*?width:\s*100vw/);
    expect(styles).toMatch(/\.attachment-picker-message-box[\s\S]*?padding:[^;]*env\(safe-area-inset-bottom/);
    expect(styles).toMatch(/\.attachment-picker-message-box[\s\S]*?env\(safe-area-inset-left/);
    expect(styles).toMatch(/\.attachment-picker-message-box[\s\S]*?env\(safe-area-inset-right/);
    expect(styles).toMatch(/\.attachment-picker-sheet\.tg-style\.is-fullscreen[\s\S]*?border-radius:\s*var\(--radius-panel\)/);
    expect(styles).toMatch(/\.attachment-picker-sheet\.tg-style\.is-fullscreen[\s\S]*?padding-top:\s*max\(env\(safe-area-inset-top/);
  });

  it("pins the native gallery close button to the top-right sheet corner", () => {
    expect(styles).toMatch(/:root\[data-platform="native"\] \.attachment-picker-sheet\.tg-style \.attachment-picker-close\s*\{[^}]*position:\s*absolute;[^}]*top:\s*16px;[^}]*right:\s*max\(env\(safe-area-inset-right, 0px\), 16px\)/);
    expect(styles).toMatch(/\.attachment-picker-sheet\.tg-style\.is-fullscreen \.attachment-picker-close\s*\{[^}]*top:\s*max\(env\(safe-area-inset-top, 0px\), 16px\)/);
  });

  it("uses the accent for selected checks and preserves keyboard focus without touch highlight", () => {
    expect(styles).toMatch(/\.media-tile-checkbox\.checked\s*\{[^}]*background:\s*var\(--accent-primary/);
    expect(styles).toMatch(/\.media-tile-thumb-btn\s*\{[^}]*-webkit-tap-highlight-color:\s*transparent/);
    expect(styles).toMatch(/\.media-tile-thumb-btn:focus-visible\s*\{[^}]*outline:/);
    expect(styles).toMatch(/\.media-tile-checkbox:focus-visible\s*\{[^}]*outline:/);
    expect(attachmentSheetSource).toContain('className="attachment-picker-close"');
    expect(styles).toMatch(/\.attachment-picker-sheet\.tg-style\.is-fullscreen \.attachment-picker-close[\s\S]*?border-radius:\s*var\(--radius-circle\)/);
  });

  it("does not render a redundant close button in the poll and checklist sheet header", () => {
    expect(attachmentSheetSource).toContain('activeTab !== "poll" && activeTab !== "checklist"');
    expect(attachmentSheetSource).toContain('<PopupCloseButton className="attachment-picker-close" ariaLabel={strings.attachments.closeMenu}');
  });

  it("supports sliding up from top to open full screen, sliding down to restore default state, and sliding down more to close", () => {
    expect(attachmentSheetSource).toContain("isFullScreen");
    expect(attachmentSheetSource).toContain("setIsFullScreen(true)");
    expect(attachmentSheetSource).toContain("setIsFullScreen(false)");
    expect(attachmentSheetSource).toContain("attachment-picker-sheet-handle-zone");
    expect(attachmentSheetSource).toContain("handleZonePointerDown");
    expect(attachmentSheetSource).toContain("handleZonePointerMove");
    expect(attachmentSheetSource).toContain("handleZonePointerUp");
    expect(attachmentSheetSource).toContain("handleBodyTouchStart");
    expect(attachmentSheetSource).toContain("handleBodyTouchEnd");
    expect(styles).toContain(".attachment-picker-sheet.tg-style.is-fullscreen");
    expect(styles).toContain(".attachment-picker-sheet-handle-zone");
  });

  it("fetches the full-resolution original before opening the photo editor", () => {
    expect(attachmentSheetSource).toContain("fetchNativeMediaFileUrl(item.id)");
    expect(attachmentSheetSource).toContain("new File([blob], item.name");
  });

  it("declares all hooks at top level before conditional return to prevent white screen crashes", () => {
    const [beforeEarlyReturn, afterEarlyReturn] = attachmentSheetSource.split("if (!open) return null;");
    expect(beforeEarlyReturn).toContain("useMediaPicker(open, activeTab, null)");
    expect(mediaPickerSource).toContain("fetchNativeMediaFileUrl");
    expect(afterEarlyReturn).toBeDefined();
    expect(afterEarlyReturn).not.toMatch(/\buse(Effect|LayoutEffect|State|Memo|Callback|Ref)\s*\(/);
  });

  it("renders an initial gallery batch before loading later batches in the background", () => {
    expect(mediaPickerSource).toContain("INITIAL_BATCH_SIZE = 12");
    expect(mediaPickerSource).toContain("BACKGROUND_BATCH_SIZE = 24");
    expect(mediaPickerSource).toContain("listNativeMedia(category, { limit: INITIAL_BATCH_SIZE })");
    expect(mediaPickerSource).toContain("offset += BACKGROUND_BATCH_SIZE");
  });

  it("positions native mobile composer over the photos body rather than in a separate grey band", () => {
    expect(styles).toMatch(/:root\[data-platform="native"\] \.attachment-picker-sheet\.tg-style\s*\{[^}]*grid-template-areas:[^}]*"body"/);
    expect(styles).toMatch(/:root\[data-platform="native"\] \.attachment-picker-message-box[\s\S]*?grid-area:\s*body;/);
    expect(styles).toMatch(/:root\[data-platform="native"\] \.attachment-picker-message-box[\s\S]*?align-self:\s*end;/);
    expect(styles).toMatch(/:root\[data-platform="native"\] \.attachment-picker-sheet\.tg-style \.attachment-picker-body\s*\{[^}]*padding-bottom:/);
  });

  it("uses arrow up send icon and omits redundant file picker icon in the gallery composer", () => {
    expect(attachmentSheetSource).toContain("SendMessageIcon");
    expect(attachmentSheetSource).not.toContain('<span className="ms-icon ms-icon--20" aria-hidden={true}>\n                    send\n                  </span>');
    expect(attachmentSheetSource).not.toMatch(/<button[^>]*className="file-picker"[^>]*>[\s\S]*?<\/button>\s*<div[^>]*className="emoji-picker-shell"/);
  });
});
