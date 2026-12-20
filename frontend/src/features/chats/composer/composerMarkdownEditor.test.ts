import { describe, expect, it } from "vitest";
import {
  applyInlineMarkdownShortcutAtCaret,
  applyRichInlineFormatInDom,
  composerHtmlToMarkdown,
  indentListItemInDom,
  markdownToComposerHtml,
  moveCaretToEnd,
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

  it("strips trailing <br> from parent item when indenting a nested list item", () => {
    const root = document.createElement("div");
    root.innerHTML = `<ul class="message-list message-list-unordered"><li id="parent">ad<br></li><li id="child">sadsad<br></li></ul>`;
    document.body.appendChild(root);

    const child = root.querySelector("#child") as HTMLLIElement;
    const selection = window.getSelection();
    const range = document.createRange();
    range.setStart(child.firstChild!, 0);
    range.collapse(true);
    selection?.removeAllRanges();
    selection?.addRange(range);

    expect(indentListItemInDom(root, false)).toBe(true);
    const parent = root.querySelector("#parent") as HTMLLIElement;
    expect(parent.querySelector(":scope > br")).toBeNull();
    expect(composerHtmlToMarkdown(root)).toBe("- ad\n\t- sadsad");

    root.remove();
  });

  it("strips trailing <br> on list split and places caret before placeholder <br>", () => {
    const root = document.createElement("div");
    root.innerHTML = `<ul class="message-list message-list-unordered"><li>asd<br></li></ul><p id="empty"><br></p>`;
    document.body.appendChild(root);

    const li = root.querySelector("li") as HTMLLIElement;
    const selection = window.getSelection();
    const range = document.createRange();
    range.setStart(li, li.childNodes.length);
    range.collapse(true);
    selection?.removeAllRanges();
    selection?.addRange(range);

    expect(splitListItemAtCaret(root, li)).toBe(true);
    expect(li.querySelector(":scope > br")).toBeNull();

    const emptyP = root.querySelector("#empty") as HTMLElement;
    moveCaretToEnd(emptyP);
    expect(selection?.anchorNode).toBe(emptyP);
    expect(selection?.anchorOffset).toBe(0);

    root.remove();
  });

  it("places caret in an isolated exit span after closing an inline shortcut so subsequent typing and tags do not bleed", () => {
    const cases: Array<{ input: string; tag: string; expectedMd: string }> = [
      { input: "*hello*", tag: "EM", expectedMd: "_hello_ plain" },
      { input: "**hello**", tag: "STRONG", expectedMd: "**hello** plain" },
      { input: "__hello__", tag: "U", expectedMd: "__hello__ plain" },
      { input: "~~hello~~", tag: "S", expectedMd: "~~hello~~ plain" },
      { input: "`hello`", tag: "CODE", expectedMd: "`hello` plain" },
      { input: "||hello||", tag: "SPAN", expectedMd: "||hello|| plain" }
    ];

    for (const { input, tag, expectedMd } of cases) {
      const root = document.createElement("div");
      root.contentEditable = "true";
      const p = document.createElement("p");
      const textNode = document.createTextNode(input);
      p.append(textNode);
      root.append(p);
      document.body.appendChild(root);

      const selection = window.getSelection();
      const range = document.createRange();
      range.setStart(textNode, input.length);
      range.collapse(true);
      selection?.removeAllRanges();
      selection?.addRange(range);

      expect(applyInlineMarkdownShortcutAtCaret(root)).toBe(true);

      const anchor = selection?.anchorNode;
      expect(anchor?.nodeType).toBe(Node.TEXT_NODE);
      // Caret must be inside an isolated <span> exit wrapper, not a bare text node sibling
      const exitSpan = anchor?.parentElement;
      expect(exitSpan?.tagName).toBe("SPAN");
      expect(exitSpan?.getAttribute("data-inline-exit")).toBe("true");
      expect(exitSpan?.closest(tag === "SPAN" ? "[data-spoiler]" : tag.toLowerCase())).toBeNull();

      // Simulate typing plain text at the caret
      anchor!.textContent = (anchor!.textContent ?? "") + " plain";
      expect(composerHtmlToMarkdown(root)).toBe(expectedMd);

      root.remove();
    }
  });
});
