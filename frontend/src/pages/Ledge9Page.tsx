import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Bot, FileAudio, Shield } from "lucide-react";

import type { Family } from "../api/family";
import { useAuth } from "../auth/AuthContext";
import { useStrings } from "../i18n/LanguageContext";
import AppNav from "./AppNav";
import { Ledge9AgentsSection } from "../features/ledge9/Ledge9AgentsSection";
import {
  Ledge9CallNotesSection,
  type CallNoteRecordingItem,
} from "../features/ledge9/Ledge9CallNotesSection";
import { Ledge9PlatformSection } from "../features/ledge9/Ledge9PlatformSection";
import "../features/ledge9/ledge9.css";

type Ledge9Tab = "ledge9" | "agents" | "call-notes";

type Ledge9PageProps = {
  initialCallItems?: CallNoteRecordingItem[];
};

export default function Ledge9Page({ initialCallItems = [] }: Ledge9PageProps) {
  const strings = useStrings();
  const copy = strings.ledge9;
  const { accessToken, authRequest, currentUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [family, setFamily] = useState<Family | null>(null);

  const canManageIntegrations =
    currentUser?.role === "owner" ||
    currentUser?.permissions?.includes("manage_integrations") === true;
  const canManagePlatform =
    canManageIntegrations ||
    currentUser?.permissions?.includes("manage_server") === true;

  const requestedTab = searchParams.get("tab");
  const activeTab: Ledge9Tab =
    requestedTab === "agents"
      ? "agents"
      : requestedTab === "call-notes"
        ? "call-notes"
        : "ledge9";

  const loadFamily = useCallback(async () => {
    if (!accessToken) return;
    try {
      const result = await authRequest<Family>("/api/family");
      setFamily(result);
    } catch {
      // Non-fatal: individual sections handle empty family gracefully.
    }
  }, [accessToken, authRequest]);

  useEffect(() => {
    void loadFamily();
  }, [loadFamily]);

  function selectTab(tab: Ledge9Tab) {
    setSearchParams({ tab });
  }

  return (
    <main className="app-shell app-frame">
      <AppNav />
      <div className="ledge9-page">
        <header className="ledge9-header">
          <h1>{copy.title}</h1>
          <p className="ledge9-subtitle">{copy.subtitle}</p>
        </header>

        <div className="ledge9-tabs" role="tablist" aria-label={copy.title}>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "ledge9"}
            className={`ledge9-tab-btn${activeTab === "ledge9" ? " active" : ""}`}
            onClick={() => selectTab("ledge9")}
          >
            <Shield size={16} aria-hidden={true} />
            <span>{copy.title}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "agents"}
            className={`ledge9-tab-btn${activeTab === "agents" ? " active" : ""}`}
            onClick={() => selectTab("agents")}
          >
            <Bot size={16} aria-hidden={true} />
            <span>{copy.tabs.agents}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "call-notes"}
            className={`ledge9-tab-btn${activeTab === "call-notes" ? " active" : ""}`}
            onClick={() => selectTab("call-notes")}
          >
            <FileAudio size={16} aria-hidden={true} />
            <span>{copy.tabs.callNotes}</span>
          </button>
        </div>

        {activeTab === "ledge9" && (
          canManagePlatform ? (
            <Ledge9PlatformSection />
          ) : (
            <section className="ledge9-section" aria-label={copy.title}>
              <div className="ledge9-card">
                <div className="ledge9-card-header">
                  <h2>{copy.title}</h2>
                </div>
                <p className="ledge9-subtitle">{copy.subtitle}</p>
              </div>
            </section>
          )
        )}

        {activeTab === "agents" && (
          <Ledge9AgentsSection
            family={family}
            accessToken={accessToken}
            authRequest={authRequest}
          />
        )}

        {activeTab === "call-notes" && (
          <Ledge9CallNotesSection
            currentUserId={currentUser?.id}
            items={initialCallItems}
          />
        )}
      </div>
    </main>
  );
}
