import { FileAudio } from "lucide-react";
import { useStrings } from "../../i18n/LanguageContext";

export type CallNoteRecordingItem = {
  id: string;
  title: string;
  dateLabel: string;
  durationLabel?: string;
  ownerId: string;
  participantIds: string[];
  hasNotes?: boolean;
  hasRecording?: boolean;
};

type Ledge9CallNotesSectionProps = {
  currentUserId: string | undefined;
  items?: CallNoteRecordingItem[];
  onOpenNote?: (item: CallNoteRecordingItem) => void;
  onPlayRecording?: (item: CallNoteRecordingItem) => void;
};

export function Ledge9CallNotesSection({
  currentUserId,
  items = [],
  onOpenNote,
  onPlayRecording,
}: Ledge9CallNotesSectionProps) {
  const strings = useStrings();
  const copy = strings.ledge9.callNotes;

  // Strictly scope to calls owned by or participated in by the logged-in user.
  const accessibleItems = currentUserId
    ? items.filter(
        (item) =>
          item.ownerId === currentUserId ||
          item.participantIds.includes(currentUserId)
      )
    : [];

  return (
    <section className="ledge9-section" aria-label={copy.title}>
      <div className="ledge9-card">
        <div className="ledge9-card-header">
          <h2>{copy.title}</h2>
        </div>
        <p className="ledge9-subtitle">{copy.desc}</p>
        <p className="ledge9-subtitle">{copy.scopeNote}</p>

        {accessibleItems.length === 0 ? (
          <div className="ledge9-empty-state">
            <span className="ledge9-control-icon" aria-hidden="true">
              <FileAudio size={18} />
            </span>
            <p className="ledge9-subtitle">{copy.empty}</p>
          </div>
        ) : (
          <div className="ledge9-call-list">
            {accessibleItems.map((item) => (
              <div key={item.id} className="ledge9-call-item">
                <div className="ledge9-call-meta">
                  <strong>{item.title}</strong>
                  <span className="ledge9-subtitle">
                    {item.dateLabel}
                    {item.durationLabel ? ` · ${item.durationLabel}` : ""}
                  </span>
                </div>
                <div className="ledge9-call-actions">
                  {item.hasNotes !== false && (
                    <button
                      type="button"
                      className="ledge9-btn"
                      onClick={() => onOpenNote?.(item)}
                    >
                      {copy.openNote}
                    </button>
                  )}
                  {item.hasRecording && (
                    <button
                      type="button"
                      className="ledge9-btn"
                      onClick={() => onPlayRecording?.(item)}
                    >
                      {copy.playRecording}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
