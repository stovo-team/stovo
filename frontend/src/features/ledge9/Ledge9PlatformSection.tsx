import { Database, FileAudio, ShieldCheck } from "lucide-react";
import AdminInsightPage from "../../pages/AdminInsightPage";
import { useStrings } from "../../i18n/LanguageContext";

export function Ledge9PlatformSection() {
  const strings = useStrings();
  const copy = strings.ledge9.platform;

  return (
    <section className="ledge9-section" aria-label={copy.title}>
      <AdminInsightPage embedded />

      <div className="ledge9-controls-grid">
        <div className="ledge9-control-tile">
          <div className="ledge9-control-tile-header">
            <span className="ledge9-control-icon" aria-hidden="true">
              <Database size={16} />
            </span>
            <strong>{copy.indexingTitle}</strong>
          </div>
          <p className="ledge9-subtitle">{copy.indexingDesc}</p>
        </div>
        <div className="ledge9-control-tile">
          <div className="ledge9-control-tile-header">
            <span className="ledge9-control-icon" aria-hidden="true">
              <FileAudio size={16} />
            </span>
            <strong>{copy.callsTitle}</strong>
          </div>
          <p className="ledge9-subtitle">{copy.callsDesc}</p>
        </div>
        <div className="ledge9-control-tile">
          <div className="ledge9-control-tile-header">
            <span className="ledge9-control-icon" aria-hidden="true">
              <ShieldCheck size={16} />
            </span>
            <strong>{copy.governanceTitle}</strong>
          </div>
          <p className="ledge9-subtitle">{copy.governanceDesc}</p>
        </div>
      </div>
    </section>
  );
}
