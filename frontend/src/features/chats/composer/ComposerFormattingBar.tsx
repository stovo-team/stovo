import {
  Bold,
  Code,
  EyeOff,
  FileCode2,
  Heading1,
  Heading2,
  IndentDecrease,
  IndentIncrease,
  Italic,
  List,
  ListOrdered,
  ListTodo,
  Quote,
  Strikethrough,
  Underline,
  X
} from "lucide-react";

import type { FormattingKind } from "../../../composerFormatting";
import { useStrings } from "../../../i18n/LanguageContext";

export type ComposerFormattingBarProps = {
  onFormat: (kind: FormattingKind) => void;
  onTogglePrefix: (prefix: string) => void;
  onIndent: (outdent: boolean) => void;
  onClose?: () => void;
};

export function ComposerFormattingBar({
  onFormat,
  onTogglePrefix,
  onIndent,
  onClose
}: ComposerFormattingBarProps) {
  const strings = useStrings();
  const expandedCopy = strings.chats.composer.expanded;
  const keepSelection = (event: React.MouseEvent) => event.preventDefault();

  return (
    <div
      className="composer-formatting-bar"
      role="toolbar"
      aria-label={expandedCopy.formattingControls}
    >
      <div className="composer-formatting-bar-scroll">
        <button
          type="button"
          className="composer-formatting-bar-btn"
          title={expandedCopy.bold}
          aria-label={expandedCopy.bold}
          onMouseDown={keepSelection}
          onClick={() => onFormat("bold")}
        >
          <Bold size={15} />
        </button>
        <button
          type="button"
          className="composer-formatting-bar-btn"
          title={expandedCopy.italic}
          aria-label={expandedCopy.italic}
          onMouseDown={keepSelection}
          onClick={() => onFormat("italic")}
        >
          <Italic size={15} />
        </button>
        <button
          type="button"
          className="composer-formatting-bar-btn"
          title={expandedCopy.underline}
          aria-label={expandedCopy.underline}
          onMouseDown={keepSelection}
          onClick={() => onFormat("underline")}
        >
          <Underline size={15} />
        </button>
        <button
          type="button"
          className="composer-formatting-bar-btn"
          title={expandedCopy.strikethrough}
          aria-label={expandedCopy.strikethrough}
          onMouseDown={keepSelection}
          onClick={() => onFormat("strikethrough")}
        >
          <Strikethrough size={15} />
        </button>
        <button
          type="button"
          className="composer-formatting-bar-btn"
          title={expandedCopy.code}
          aria-label={expandedCopy.code}
          onMouseDown={keepSelection}
          onClick={() => onFormat("code")}
        >
          <Code size={15} />
        </button>
        <button
          type="button"
          className="composer-formatting-bar-btn"
          title={expandedCopy.codeBlock}
          aria-label={expandedCopy.codeBlock}
          onMouseDown={keepSelection}
          onClick={() => onFormat("codeBlock")}
        >
          <FileCode2 size={15} />
        </button>
        <button
          type="button"
          className="composer-formatting-bar-btn"
          title={expandedCopy.spoiler}
          aria-label={expandedCopy.spoiler}
          onMouseDown={keepSelection}
          onClick={() => onFormat("spoiler")}
        >
          <EyeOff size={15} />
        </button>
        <span className="composer-formatting-bar-divider" aria-hidden="true" />
        <button
          type="button"
          className="composer-formatting-bar-btn"
          title={expandedCopy.heading(1, "#")}
          aria-label={expandedCopy.heading(1, "#")}
          onMouseDown={keepSelection}
          onClick={() => onTogglePrefix("# ")}
        >
          <Heading1 size={15} />
        </button>
        <button
          type="button"
          className="composer-formatting-bar-btn"
          title={expandedCopy.heading(2, "##")}
          aria-label={expandedCopy.heading(2, "##")}
          onMouseDown={keepSelection}
          onClick={() => onTogglePrefix("## ")}
        >
          <Heading2 size={15} />
        </button>
        <button
          type="button"
          className="composer-formatting-bar-btn"
          title={expandedCopy.quote}
          aria-label={expandedCopy.quote}
          onMouseDown={keepSelection}
          onClick={() => onTogglePrefix("> ")}
        >
          <Quote size={15} />
        </button>
        <span className="composer-formatting-bar-divider" aria-hidden="true" />
        <button
          type="button"
          className="composer-formatting-bar-btn"
          title={expandedCopy.bulletList}
          aria-label={expandedCopy.bulletList}
          onMouseDown={keepSelection}
          onClick={() => onTogglePrefix("- ")}
        >
          <List size={15} />
        </button>
        <button
          type="button"
          className="composer-formatting-bar-btn"
          title={expandedCopy.numberedList}
          aria-label={expandedCopy.numberedList}
          onMouseDown={keepSelection}
          onClick={() => onTogglePrefix("1. ")}
        >
          <ListOrdered size={15} />
        </button>
        <button
          type="button"
          className="composer-formatting-bar-btn"
          title={expandedCopy.checklist}
          aria-label={expandedCopy.checklist}
          onMouseDown={keepSelection}
          onClick={() => onTogglePrefix("- [ ] ")}
        >
          <ListTodo size={15} />
        </button>
        <button
          type="button"
          className="composer-formatting-bar-btn"
          title={expandedCopy.outdent}
          aria-label={expandedCopy.outdent}
          onMouseDown={keepSelection}
          onClick={() => onIndent(true)}
        >
          <IndentDecrease size={15} />
        </button>
        <button
          type="button"
          className="composer-formatting-bar-btn"
          title={expandedCopy.indent}
          aria-label={expandedCopy.indent}
          onMouseDown={keepSelection}
          onClick={() => onIndent(false)}
        >
          <IndentIncrease size={15} />
        </button>
      </div>
      {onClose && (
        <button
          type="button"
          className="composer-formatting-bar-btn composer-formatting-bar-close"
          title={strings.auditUi.close}
          aria-label={strings.auditUi.close}
          onMouseDown={keepSelection}
          onClick={onClose}
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}
