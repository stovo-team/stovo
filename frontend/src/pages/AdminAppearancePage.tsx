import { useCallback, useEffect, useState } from "react";

import { ApiError, getClusterPrefix } from "../api/client";
import { Family } from "../api/family";
import { useAuth } from "../auth/AuthContext";
import AppNav from "./AppNav";
import { useStrings } from "../i18n/LanguageContext";
import { BackButton } from "../components/BackButton";

export default function AdminAppearancePage() {
  const strings = useStrings();
  const { accessToken, authRequest, currentUser } = useAuth();
  const [family, setFamily] = useState<Family | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const canViewAdmin = currentUser?.role === "owner" || currentUser?.permissions?.includes("manage_server") === true;
  const prefix = getClusterPrefix();

  const load = useCallback(async () => {
    if (!accessToken || !canViewAdmin) return;
    setError(null);
    try {
      const familyResult = await authRequest<Family>("/api/family");
      setFamily(familyResult);
    } catch (err) {
      setError(err instanceof ApiError ? String(err.message) : "Could not load appearance settings");
    }
  }, [accessToken, authRequest, canViewAdmin]);

  useEffect(() => {
    void load();
  }, [load]);

  async function updateAppearanceSetting(patch: Pick<Partial<Family>, "minimizedChatLayout" | "richTextEnabled">) {
    if (!accessToken) return;
    setError(null);
    setIsSaving(true);
    try {
      const updated = await authRequest<Family>("/api/family", {
        method: "PATCH",
        body: patch
      });
      setFamily(updated);
      window.dispatchEvent(new CustomEvent("stovo:family-updated", { detail: updated }));
    } catch (err) {
      setError(err instanceof ApiError ? String(err.message) : "Could not save appearance settings");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="app-shell app-frame admin-page admin-detail-page">
      <AppNav />
      <section className="page-surface admin-surface">
        <div className="admin-detail-header">
          <BackButton to={`${prefix}/app/admin`} className="mobile-back-button" ariaLabel={strings.admin.backToAdmin} />
          <div>
            <h1>{strings.admin.appearance.title}</h1>
          </div>
        </div>

        {!canViewAdmin && <p className="error-text">{strings.admin.adminAccessRequired}</p>}
        {error && <p className="error-text">{error}</p>}

        {canViewAdmin && (
          <section className="appearance-settings-panel admin-panel">
            <div className="public-access-header">
              <h2>{strings.admin.appearance.chatLayout}</h2>
              <span className="admin-status-chip">{family?.minimizedChatLayout ? "Minimized" : "Full"}</span>
            </div>
            <label className="appearance-setting-row">
              <span>
                <strong>{strings.admin.appearance.minimizedLayout}</strong>
                <small>
                  {strings.admin.appearance.minimizedLayoutDesc}
                </small>
              </span>
              <input
                type="checkbox"
                checked={family?.minimizedChatLayout ?? false}
                disabled={!family || isSaving}
                onChange={(event) => void updateAppearanceSetting({ minimizedChatLayout: event.target.checked })}
              />
            </label>
            <label className="appearance-setting-row">
              <span>
                <strong>{strings.admin.appearance.richText}</strong>
                <small>
                  {strings.admin.appearance.richTextDesc}
                </small>
              </span>
              <input
                type="checkbox"
                checked={family?.richTextEnabled ?? true}
                disabled={!family || isSaving}
                onChange={(event) => void updateAppearanceSetting({ richTextEnabled: event.target.checked })}
              />
            </label>
            <div className="admin-appearance-options" aria-label={strings.admin.appearance.spaceOptions}>
              <div className="public-access-header">
                <h2>{strings.admin.appearance.spaceOptions}</h2>
              </div>
              <label className="appearance-setting-row appearance-setting-row--disabled">
                <span>
                  <strong>
                    {strings.admin.appearance.customBranding}
                    <span className="premium-feature-badge">{strings.admin.appearance.premium}</span>
                  </strong>
                  <small>{strings.admin.appearance.customBrandingDesc}</small>
                </span>
                <input type="checkbox" disabled aria-label={strings.admin.appearance.customBranding} />
              </label>
              <label className="appearance-setting-row appearance-setting-row--disabled">
                <span>
                  <strong>
                    {strings.admin.appearance.customDomain}
                    <span className="premium-feature-badge">{strings.admin.appearance.premium}</span>
                  </strong>
                  <small>{strings.admin.appearance.customDomainDesc}</small>
                </span>
                <input type="checkbox" disabled aria-label={strings.admin.appearance.customDomain} />
              </label>
            </div>
          </section>
        )}
      </section>
    </main>
  );
}

