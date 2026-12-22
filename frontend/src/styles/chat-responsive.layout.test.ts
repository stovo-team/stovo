import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { readCssSource } from "../test/cssSource";

describe("tablet chat list layout", () => {
  it("uses the available width when no chat is selected", () => {
    const css = readCssSource(resolve(process.cwd(), "src/styles/chat-responsive.css"));
    const tabletRule = css.match(/@media \(min-width: 481px\) and \(max-width: 1199px\)\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";

    expect(tabletRule).toContain(".messenger-shell.chat-list-view .chat-layout");
    expect(tabletRule).toContain("grid-template-columns: minmax(0, 1fr);");
    expect(tabletRule).toContain(".messenger-shell.chat-list-view .chat-detail");
    expect(tabletRule).toContain("display: none;");
  });
});
