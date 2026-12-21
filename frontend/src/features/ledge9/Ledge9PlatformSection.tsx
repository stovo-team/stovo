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
          <strong>{copy.indexingTitle}</strong>
          <p className="ledge9-subtitle">{copy.indexingDesc}</p>
        </div>
        <div className="ledge9-control-tile">
          <strong>{copy.callsTitle}</strong>
          <p className="ledge9-subtitle">{copy.callsDesc}</p>
        </div>
        <div className="ledge9-control-tile">
          <strong>{copy.governanceTitle}</strong>
          <p className="ledge9-subtitle">{copy.governanceDesc}</p>
        </div>
      </div>
    </section>
  );
}
