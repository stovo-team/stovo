import { readCssSource } from "../../../test/cssSource";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(process.cwd(), "src/features/chats/sidebar/ChatList.tsx"), "utf8");

const styles = readCssSource(resolve(process.cwd(), "src/styles.css"));

describe("ChatList quick access selection", () => {
  it("does not highlight a regular chat while Drafts & scheduled is active", () => {
    expect(source).toContain("isActive={!isDraftsAndScheduledActive && chat.id === (activeChatId ?? selectedChatId)}");
  });

  it("ensures quick-access-switch overrides button justify-content and sets flex-start alignment", () => {
    const switchRuleIndex = styles.indexOf(".quick-access-switch {");
    expect(switchRuleIndex).toBeGreaterThan(-1);
    const switchRule = styles.slice(switchRuleIndex, styles.indexOf("}", switchRuleIndex));
    expect(switchRule).toContain("justify-content: flex-start;");
    expect(switchRule).toContain("display: inline-flex;");
    expect(switchRule).toContain("padding: 3px;");
  });

  it("ensures quick-access-setting rows allow row-level clicks", () => {
    expect(source).toContain('className="quick-access-setting" onClick={() => updateQuickAccess({ archiveEnabled: !quickAccess.archiveEnabled })}');
    expect(source).toContain('className="quick-access-setting" onClick={() => updateQuickAccess({ outboxEnabled: !quickAccess.outboxEnabled })}');
  });

  it("aligns chat section count inline with folder title instead of centering or absolute positioning", () => {
    const countRuleIndex = styles.indexOf(".chat-section-count {");
    expect(countRuleIndex).toBeGreaterThan(-1);
    const countRule = styles.slice(countRuleIndex, styles.indexOf("}", countRuleIndex));
    expect(countRule).not.toContain("position: absolute");
    expect(countRule).not.toContain("left: 50%");
    expect(countRule).toContain("white-space: nowrap");
  });

  it("shows connector-owned chats in their own Agents section and excludes them from regular folders", () => {
    expect(source).toContain('import { listMCPConnectors } from "../../../api/mcpConnectors";');
    expect(source).toContain("const agentChats = filteredChats.filter((chat) => agentChatIds.has(chat.id));");
    expect(source).toContain('aria-label={strings.nav.agents}');
    expect(source).toContain("!showSkeleton && agentChats.length > 0");
    expect(source).toContain("const sectionChats = regularChats.filter((chat) => {");
  });
});
