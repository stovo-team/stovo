import type { LucideIcon } from "lucide-react";
import { Bold, Code, Italic, Strikethrough, Underline } from "lucide-react";

import type { FormattingKind } from "../../composerFormatting";
import { useStrings } from "../../i18n/LanguageContext";

export type InlineFormatOption = {
  kind: FormattingKind;
  icon: LucideIcon;
  syntax: string;
  labelKey: "bold" | "italic" | "underline" | "strikethrough" | "code";
};

const INLINE_FORMAT_OPTIONS: InlineFormatOption[] = [
  { kind: "bold", icon: Bold, syntax: "**text**", labelKey: "bold" },
  { kind: "italic", icon: Italic, syntax: "*text*", labelKey: "italic" },
  { kind: "underline", icon: Underline, syntax: "__text__", labelKey: "underline" },
  { kind: "strikethrough", icon: Strikethrough, syntax: "~~text~~", labelKey: "strikethrough" },
  { kind: "code", icon: Code, syntax: "`code`", labelKey: "code" }
];

export type CanvasSelectionToolbarProps = {
  position: { top: number; left: number };
  activeFormats: Set<FormattingKind>;
  onFormat: (kind: FormattingKind) => void;
};

export function CanvasSelectionToolbar({
  position,
  activeFormats,
  onFormat
}: CanvasSelectionToolbarProps) {
  const strings = useStrings();
  const expandedCopy = strings.chats.composer.expanded;
  const label = strings.auditUi.canvasSelectionToolbarLabel;

  return (
    <div
      className="canvas-selection-toolbar"
      role="toolbar"
      aria-label={label}
      style={{ top: `${position.top}px`, left: `${position.left}px` }}
    >
      {INLINE_FORMAT_OPTIONS.map((option) => {
        const Icon = option.icon;
        const isActive = activeFormats.has(option.kind);
        const buttonLabel = expandedCopy[option.labelKey];
        const title = `${buttonLabel} (${option.syntax})`;
        return (
          <button
            key={option.kind}
            type="button"
            className={`canvas-selection-toolbar-btn${isActive ? " is-active" : ""}`}
            title={title}
            aria-label={buttonLabel}
            aria-pressed={isActive}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onFormat(option.kind)}
          >
            <Icon size={15} />
          </button>
        );
      })}
    </div>
  );
}
