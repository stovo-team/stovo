import { describe, expect, it } from "vitest";
import {
  applyRichInlineFormatInDom,
  composerHtmlToMarkdown,
  indentListItemInDom,
  markdownToComposerHtml,
  splitListItemAtCaret,
  toggleRichBlockInDom
} from "./composerMarkdownEditor";

describe("composerMarkdownEditor", () => {
  it("renders and round-trips headings, inline styles, code blocks, and nested tabbed lists", () => {
    const source = [
      "# Title",
      "Hello **bold** and _italic_ and `code`",
      "- Item 1",
      "\t- Subitem 1",
      "```ts",
      "const a = 1;",
      "```"
    ].join("\n");

    const html = markdownToComposerHtml(source);
    const root = document.createElement("div");
    root.innerHTML = html;

    expect(root.querySelector("h1")?.textContent).toBe("Title");
    expect(root.querySelector("strong")?.textContent).toBe("bold");
    expect(root.querySelector("em")?.textContent).toBe("italic");
    expect(root.querySelector("code.message-inline-code")?.textContent).toBe("code");
    expect(root.querySelector("ul ul li")?.textContent).toBe("Subitem 1");
    expect(root.querySelector("pre.message-code-block code")?.textContent).toBe("const a = 1;");

    expect(composerHtmlToMarkdown(root)).toBe(source);
  });

  it("indents and outdents list items in the DOM with Tab and Shift+Tab", () => {
    const root = document.createElement("div");
    root.innerHTML = `<ul class="message-list message-list-unordered"><li>First</li><li id="target">Second</li></ul>`;
    document.body.appendChild(root);

    const target = root.querySelector("#target") as HTMLLIElement;
    const selection = window.getSelection();
    const range = document.createRange();
    range.setStart(target.firstChild!, 0);
    range.collapse(true);
    selection?.removeAllRanges();
    selection?.addRange(range);

    expect(indentListItemInDom(root, false)).toBe(true);
    expect(composerHtmlToMarkdown(root)).toBe("- First\n\t- Second");

    expect(indentListItemInDom(root, true)).toBe(true);
    expect(composerHtmlToMarkdown(root)).toBe("- First\n- Second");

    root.remove();
  });

  it("splits list items at caret and applies rich inline and block formatting in DOM", () => {
    const root = document.createElement("div");
    root.contentEditable = "true";
    root.innerHTML = `<ul class="message-list message-list-unordered"><li>First</li></ul>`;
    document.body.appendChild(root);

    const firstLi = root.querySelector("li") as HTMLLIElement;
    const selection = window.getSelection();
    const range = document.createRange();
    range.setStart(firstLi.firstChild!, firstLi.firstChild!.textContent!.length);
    range.collapse(true);
    selection?.removeAllRanges();
    selection?.addRange(range);

    expect(splitListItemAtCaret(root, firstLi)).toBe(true);
    expect(root.querySelectorAll("li")).toHaveLength(2);

    const secondLi = root.querySelectorAll("li")[1] as HTMLLIElement;
    secondLi.textContent = "Second";
    const secondRange = document.createRange();
    secondRange.selectNodeContents(secondLi.firstChild!);
    selection?.removeAllRanges();
    selection?.addRange(secondRange);

    expect(applyRichInlineFormatInDom(root, "bold")).toBe(true);
    expect(composerHtmlToMarkdown(root)).toBe("- First\n- **Second**");

    expect(toggleRichBlockInDom(root, "# ")).toBe(true);
    expect(root.querySelector("h1")).not.toBeNull();

    root.remove();
  });
});
