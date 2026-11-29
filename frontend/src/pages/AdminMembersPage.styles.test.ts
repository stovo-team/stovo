import { resolve } from "node:path";
import postcss from "postcss";
import { describe, expect, it } from "vitest";
import { readCssSource } from "../test/cssSource";

const stylesheet = readCssSource(resolve(process.cwd(), "src/styles.css"));

describe("AdminMembersPage styles", () => {
  it("styles the member 3-dots trigger as a full circle", () => {
    const root = postcss.parse(stylesheet);
    let triggerRadius = "";
    let triggerWidth = "";
    let triggerHeight = "";

    root.walkRules((rule) => {
      if (rule.selector.includes(".admin-member-context-trigger")) {
        rule.walkDecls("border-radius", (decl) => {
          triggerRadius = decl.value;
        });
        rule.walkDecls("width", (decl) => {
          triggerWidth = decl.value;
        });
        rule.walkDecls("height", (decl) => {
          triggerHeight = decl.value;
        });
      }
    });

    expect(triggerRadius).toContain("var(--radius-circle)");
    expect(triggerWidth).toBe("36px");
    expect(triggerHeight).toBe("36px");
  });

  it("positions the member context menu within bounds on mobile viewports", () => {
    const root = postcss.parse(stylesheet);
    let mobileMenuLeft = "";
    let mobileMenuRight = "";
    let nativeMenuLeft = "";
    let nativeMenuRight = "";

    root.walkAtRules("media", (atRule) => {
      if (atRule.params.includes("max-width: 719px")) {
        atRule.walkRules((rule) => {
          if (rule.selector.includes(".admin-member-context-menu")) {
            rule.walkDecls("left", (decl) => {
              mobileMenuLeft = decl.value;
            });
            rule.walkDecls("right", (decl) => {
              mobileMenuRight = decl.value;
            });
          }
        });
      }
    });

    root.walkRules((rule) => {
      if (rule.selector.includes(':root[data-platform="native"]') && rule.selector.includes(".admin-member-context-menu")) {
        rule.walkDecls("left", (decl) => {
          nativeMenuLeft = decl.value;
        });
        rule.walkDecls("right", (decl) => {
          nativeMenuRight = decl.value;
        });
      }
    });

    expect(mobileMenuLeft).toBe("0");
    expect(mobileMenuRight).toBe("auto");
    expect(nativeMenuLeft).toBe("0");
    expect(nativeMenuRight).toBe("auto");
  });
});
