import { useStrings } from "../../i18n/LanguageContext";
import type { CanvasSlashCommand } from "./canvasSlashCommands";

export type CanvasSlashMenuProps = {
  commands: CanvasSlashCommand[];
  selectedIndex: number;
  position: { top: number; left: number };
  onHoverIndex: (index: number) => void;
  onSelect: (command: CanvasSlashCommand) => void;
};

export function CanvasSlashMenu({
  commands,
  selectedIndex,
  position,
  onHoverIndex,
  onSelect
}: CanvasSlashMenuProps) {
  const copy = useStrings().auditUi;

  return (
    <div
      className="canvas-slash-menu"
      role="listbox"
      aria-label={copy.canvasSlashMenuLabel}
      style={{ top: `${position.top}px`, left: `${position.left}px` }}
    >
      {commands.length === 0 ? (
        <div className="canvas-slash-menu-empty">{copy.canvasSlashNoResults}</div>
      ) : (
        commands.map((command, index) => {
          const Icon = command.icon;
          const isSelected = index === selectedIndex;
          return (
            <button
              key={command.id}
              type="button"
              role="option"
              aria-selected={isSelected}
              className={`canvas-slash-menu-item${isSelected ? " is-selected" : ""}`}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => onHoverIndex(index)}
              onClick={() => onSelect(command)}
            >
              <span className="canvas-slash-menu-icon" aria-hidden="true">
                <Icon size={16} />
              </span>
              <span className="canvas-slash-menu-label">{copy[command.labelKey]}</span>
              <kbd className="canvas-slash-menu-shortcut">{command.shortcut}</kbd>
            </button>
          );
        })
      )}
    </div>
  );
}
