import { useLocation, useNavigate } from "react-router-dom";
import MCPConnectorsPanel from "../../components/MCPConnectorsPanel";
import type { ApiRequestOptions } from "../../api/client";
import type { Family } from "../../api/family";
import { showToast } from "../../components/ToastViewport";
import { useStrings } from "../../i18n/LanguageContext";

type Ledge9AgentsSectionProps = {
  family: Family | null;
  accessToken: string | null;
  authRequest: <T>(endpoint: string, options?: ApiRequestOptions) => Promise<T>;
};

export function Ledge9AgentsSection({
  family,
  accessToken,
  authRequest,
}: Ledge9AgentsSectionProps) {
  const strings = useStrings();
  const copy = strings.ledge9.agents;
  const location = useLocation();
  const navigate = useNavigate();
  const prefix = location.pathname.match(/^\/s\/([a-zA-Z0-9_-]+)/)?.[0] ?? "";

  return (
    <section className="ledge9-section ledge9-agents-section" aria-label={strings.ledge9.tabs.agents}>
      <div className="ledge9-card">
        <div className="ledge9-card-header">
          <h2>{copy.connectedTitle}</h2>
        </div>
        <p className="ledge9-subtitle">{copy.connectedDesc}</p>
        {family && accessToken && (
          <MCPConnectorsPanel
            accessToken={accessToken}
            authRequest={authRequest}
            spaceName={family.name}
            createDedicatedAgentChat={true}
            onOpenAgentChat={(chatId) => navigate(`${prefix}/app/chats/${encodeURIComponent(chatId)}`)}
            onError={(msg) => { if (msg) showToast(msg, "error"); }}
            onNotice={(msg) => { if (msg) showToast(msg); }}
          />
        )}
      </div>
    </section>
  );
}
