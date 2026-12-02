import { useState } from "react";
import { Check, Copy, ShieldCheck, Terminal } from "lucide-react";
import { useStrings } from "../i18n/LanguageContext";
import "./CodexBridgeSetupPanel.css";

export const codexBridgeSetupPrompt = `Help me set up the Local Stovo Codex Bridge on this computer. Perform the setup yourself, proceeding with authorized local changes and dependency installation. Ask only for missing values or required permission. Never use sudo or run publish or deployment commands.

Use only the published Messenger-only source branch \`ao/stovo-mcp-setup/messenger-only-bridge\` at https://github.com/stovo-team/stovo-connector/tree/ao/stovo-mcp-setup/messenger-only-bridge. Clone it with \`git clone --branch ao/stovo-mcp-setup/messenger-only-bridge --single-branch https://github.com/stovo-team/stovo-connector.git stovo-connector\`. Work only inside that checkout: copy its own \`config.example.json\` to \`config.json\`, install dependencies there with \`npm install\`, and run its local start script there with \`npm start -- ./config.json\`. Never download config from the repository's \`main\` branch, install or invoke the published \`@stovo-team/stovo-connector\` npm package, or run \`npx @stovo-team/stovo-connector\`; those sources may not contain this Messenger implementation. The bridge connects directly to Stovo Messenger using Messenger REST and Socket.IO. The selected branch's config and source must include the Messenger REST/Socket.IO settings, botUserId, and private tokenFile. The bridge does not use Stovo Insight, an Insight relay, or MCP pairing. Insight is a separate MCP server for knowledge-base search. Do not install, configure, or sign in to Insight as part of bridge setup. Inspect the selected checkout's README, package scripts, config.example.json, and source before running anything. If they do not describe and implement this direct Messenger setup, stop.

Prerequisites: macOS or Linux, Node.js 22 or later, Codex CLI with app-server stdio support, a dedicated Messenger account for the bridge, Messenger API and Socket.IO URLs, and a local workspace. Check these first; do not install tools automatically. If something is missing, explain how I can resolve it and wait.

Ask me for the exact Stovo agent alias, Messenger bot account user ID, allowed Messenger chat ID, absolute workspace path, and trusted approver user IDs. Never infer them. The chat must be explicitly allowed, and the dedicated account must already have access to it. Configure botUserId, the Messenger REST/Socket.IO settings, chat allowlist, approverIds, tokenFile, stateFile, and isolated codexHome from config.example.json. Keep codexHome outside every configured workspace.

The dedicated Messenger account's accessToken and refreshToken belong only in the local private token file configured by tokenFile, protected with mode 0600. The security requirement is simple: never ask me to paste these credentials into this Codex conversation, a prompt, or config.json. Do not reuse the stovo-messenger MCP bearer token for the bridge. If I cannot provision the Messenger session tokens locally, stop and explain that the connector has no browser sign-in or Insight pairing flow.

Keep config.json, the private token file, state, and Codex home out of git and chat. Before starting, review requirements.example.toml with me. The managed Codex approval policy must be installed by me or my administrator at /etc/codex/requirements.toml with root-owned, non-writable-by-bridge permissions. Do not use sudo or edit the system policy automatically. If it is absent or cannot be verified, stop. The bridge runs its local Codex app-server with MCP servers disabled and read-only sandboxing; do not weaken that policy. Shell commands, file changes, and publish/deploy actions still need their own one-time approval.

Only after the configuration and safety checks pass, start the bridge with \`npm start -- ./config.json\` from the cloned connector checkout and verify it stays running. If supported, configure a user service to restart on failure and login; otherwise provide the manual start command. Ask me to send a test mention using the configured alias and report whether it is received. Explain how to stop with Ctrl-C and how to revoke the dedicated Messenger account's session through Messenger's supported account controls. If anything is unclear, insecure, unsupported, or different from the selected branch's source, stop and explain the blocker instead of guessing.`;

export default function CodexBridgeSetupPanel() {
  const strings = useStrings().codexBridgeSetup;
  return (
    <section className="mcp-local-codex-panel">
      <section className="mcp-local-codex-details mcp-local-codex-steps">
        <h4><Terminal size={15} aria-hidden="true" />{strings.stepsTitle}</h4>
        <ol><li>{strings.stepOne}</li><li>{strings.stepTwo}</li><li>{strings.stepThree}</li><li>{strings.stepFour}</li></ol>
      </section>

      <section className="mcp-local-codex-note">
        <ShieldCheck size={20} aria-hidden="true" /><div><h2>{strings.safetyTitle}</h2><p>{strings.safety}</p></div>
      </section>
      <details className="mcp-local-codex-details mcp-local-codex-limits">
        <summary>{strings.limitsTitle} &amp; {strings.failureTitle}</summary>
        <p><strong>{strings.limitsTitle}:</strong> {strings.limits}</p>
        <p><strong>{strings.failureTitle}:</strong> {strings.failure}</p>
      </details>
    </section>
  );
}

export function CodexBridgeSetupPrompt() {
  const strings = useStrings().codexBridgeSetup;
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(codexBridgeSetupPrompt);
      setCopied(true);
      setCopyFailed(false);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
      setCopyFailed(true);
    }
  }

  return (
    <section className="mcp-local-codex-prompt">
      <div className="mcp-copy-field">
        <div className="mcp-copy-field-label">
          <span>{strings.promptLabel}</span>
          <button className="mcp-inline-copy" onClick={copyPrompt} type="button" aria-label={copied ? strings.copied : strings.copy} title={copied ? strings.copied : strings.copy}>
            {copied ? <Check size={16} /> : <Copy size={16} />}
          </button>
        </div>
        <textarea className="mcp-setup-prompt" aria-label={strings.promptLabel} readOnly rows={5} value={codexBridgeSetupPrompt} onFocus={(event) => event.currentTarget.select()} />
        {copyFailed && <p className="mcp-local-codex-copy-error" role="status">{strings.copyError}</p>}
      </div>
    </section>
  );
}
