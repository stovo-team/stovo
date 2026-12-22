import { useState, type FormEvent } from "react";
import MCPConnectorsPanel from "../../components/MCPConnectorsPanel";
import type { ApiRequestOptions } from "../../api/client";
import type { Family } from "../../api/family";
import { showToast } from "../../components/ToastViewport";
import { useStrings } from "../../i18n/LanguageContext";

type AgentChatMessage = {
  id: string;
  sender: "user" | "agent";
  text: string;
};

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
  const [messages, setMessages] = useState<AgentChatMessage[]>([]);
  const [draft, setDraft] = useState("");

  function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    const userMsg: AgentChatMessage = {
      id: `user-${Date.now()}`,
      sender: "user",
      text: trimmed,
    };
    const agentMsg: AgentChatMessage = {
      id: `agent-${Date.now() + 1}`,
      sender: "agent",
      text: `${copy.chatAgentReplyPrefix} ${trimmed}`,
    };
    setMessages((prev) => [...prev, userMsg, agentMsg]);
    setDraft("");
  }

  return (
    <section className="ledge9-section" aria-label={strings.ledge9.tabs.agents}>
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
            onError={(msg) => { if (msg) showToast(msg, "error"); }}
            onNotice={(msg) => { if (msg) showToast(msg); }}
          />
        )}
      </div>

      <div className="ledge9-card">
        <div className="ledge9-card-header">
          <h2>{copy.chatTitle}</h2>
        </div>
        <p className="ledge9-subtitle">{copy.chatDesc}</p>
        <div className="ledge9-chat-log" role="log" aria-live="polite">
          {messages.length === 0 ? (
            <p className="ledge9-subtitle">{copy.chatEmpty}</p>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`ledge9-chat-msg ${msg.sender === "user" ? "user" : "agent"}`}
              >
                {msg.text}
              </div>
            ))
          )}
        </div>
        <form className="ledge9-chat-form" onSubmit={handleSend}>
          <input
            type="text"
            className="ledge9-chat-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={copy.chatPlaceholder}
            aria-label={copy.chatPlaceholder}
          />
          <button type="submit" className="ledge9-btn ledge9-btn-primary">
            {copy.chatSend}
          </button>
        </form>
      </div>

      <div className="ledge9-card">
        <div className="ledge9-card-header">
          <h2>{copy.upcomingTitle}</h2>
          <span className="ledge9-badge">{copy.upcomingBadge}</span>
        </div>
        <p className="ledge9-subtitle">{copy.upcomingDesc}</p>
      </div>
    </section>
  );
}
