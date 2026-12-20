import AdminInsightPage from "../../pages/AdminInsightPage";
import { useStrings } from "../../i18n/LanguageContext";

export function Ledge9PlatformSection() {
  const strings = useStrings();
  const copy = strings.ledge9.platform;

  return (
    <section className="ledge9-section" aria-label={copy.title}>
      <div className="ledge9-card">
        <div className="ledge9-card-header">
          <h2>{copy.title}</h2>
          <span className="ledge9-badge">{copy.adminBadge}</span>
        </div>
        <p className="ledge9-subtitle">{copy.desc}</p>
      </div>
      <AdminInsightPage embedded />
    </section>
  );
}
