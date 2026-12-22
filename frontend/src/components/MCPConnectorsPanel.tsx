import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Ban, KeyRound, MessageCircle, MoreHorizontal, Power, Settings, X } from "lucide-react";

import { ApiError, ApiRequestOptions } from "../api/client";
import { Chat, createGroupChat, getChat, updateChat, updateChatPreferences } from "../api/chats";
import { useStrings } from "../i18n/LanguageContext";
import { EntityAvatar } from "./EntityAvatar";
import { AVATAR_COLOR_IDS } from "./avatarIdentity";
import { PopupDialog } from "./ui/Popup";
import { PopupButton } from "./ui/PopupButton";
import { PopupField } from "./ui/PopupField";
import { PresetNumberControl } from "./ui/PresetNumberControl";
import {
  MCP_PERMISSION_KEYS,
  MCPConnector,
  MCPPermissionKey,
  MCPPermissions,
  MCP_PROVIDERS,
  MCPAuthMode,
  createMCPConnector,
  defaultMCPAlias,
  deleteMCPConnector,
  formatMCPAlias,
  listMCPConnectors,
  regenerateMCPConnectorToken,
  revokeMCPConnector,
  updateMCPConnector
} from "../api/mcpConnectors";

type SecretReveal = {
  token: string;
  mcpUrl: string;
  setupPrompt: string;
  cliCommand: string;
  connectorName: string;
  connectorId: string;
  provider: string;
  alias: string;
  allowInsightSearch: boolean;
  messengerMcpCommand: string;
  insightMcpCommand: string;
};

function defaultFullPermissions(): MCPPermissions {
  return {
    "chats.list": true,
    "messages.read": true,
    "messages.search": true,
    "messages.send": true,
    "messages.edit": true,
    "messages.delete": true,
    "messages.react": true,
    "messages.forward": true,
    "messages.pin": true,
    "messages.unpin": true,
    "files.list": true,
    "files.download": true
  };
}

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = value;
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  }
}

function chatLabel(chat: Chat, labels: Record<Chat["type"], string>, directFallback: string) {
  if (chat.title) return chat.title;
  if (chat.type === "direct") {
    const other = chat.members.find((member) => member.displayName);
    return other?.displayName ?? directFallback;
  }
  return labels[chat.type];
}

function ChatTypeIcon({ type }: { type: Chat["type"] }) {
  if (type === "direct") {
    return (
      <svg className="mcp-chat-type-icon" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
        <path
          fill="currentColor"
          d="M12 12a4.5 4.5 0 1 0-4.5-4.5A4.5 4.5 0 0 0 12 12Zm0 2c-3.6 0-8 1.8-8 4.2V20h16v-1.8c0-2.4-4.4-4.2-8-4.2Z"
        />
      </svg>
    );
  }
  if (type === "channel") {
    return (
      <svg className="mcp-chat-type-icon" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
        <path
          fill="currentColor"
          d="M10.2 4 9.4 8H5.8l-.4 2h3.5l-.8 4H4.5l-.4 2h3.5L7 20h2l.6-4h4l-.6 4h2l.6-4h3.6l.4-2h-3.5l.8-4h3.6l.4-2h-3.5L16 4h-2l-.6 4h-4L10.2 4Zm.8 6h4l-.8 4h-4l.8-4Z"
        />
      </svg>
    );
  }
  if (type === "group") {
    return (
      <svg className="mcp-chat-type-icon" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
        <path
          fill="currentColor"
          d="M8.5 13a3.5 3.5 0 1 0-3.5-3.5A3.5 3.5 0 0 0 8.5 13Zm7 0a3.5 3.5 0 1 0-3.5-3.5A3.5 3.5 0 0 0 15.5 13ZM8.5 14.5c-2.9 0-6.5 1.4-6.5 3.3V20h7.4v-1.8c0-.8.3-1.6.8-2.2a8.8 8.8 0 0 0-1.7-.5Zm7 0c-.6 0-1.2.1-1.7.3a3.6 3.6 0 0 1 .7 2.1V20H22v-2.2c0-1.9-3.6-3.3-6.5-3.3Z"
        />
      </svg>
    );
  }
  return (
    <svg className="mcp-chat-type-icon" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 3 4 7.5V12c0 4.6 3.2 8.9 8 10 4.8-1.1 8-5.4 8-10V7.5L12 3Zm0 2.2 6 3.4V12c0 3.6-2.4 7-6 8-3.6-1-6-4.4-6-8V8.6l6-3.4Z"
      />
    </svg>
  );
}

const agentAvatarSymbols = ["rocket", "code", "globe", "book-open", "star"] as const;

function getAgentAvatar(alias: string, identity: string = alias) {
  const normalizedAlias = alias.trim().replace(/^@/, "").toLowerCase();
  const roleSymbol = normalizedAlias.includes("planner")
    ? "calendar-days"
    : normalizedAlias.includes("research")
      ? "search"
      : normalizedAlias.includes("writer")
        ? "pen-line"
        : null;
  let hash = 0;
  for (const character of identity.toLowerCase()) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  const suffix = identity.match(/(\d+)$/)?.[1];
  const identityIndex = suffix ? Number(suffix) : hash;
  return {
    avatarMode: "symbol" as const,
    avatarSymbolId: roleSymbol ?? agentAvatarSymbols[identityIndex % agentAvatarSymbols.length],
    avatarColorId: AVATAR_COLOR_IDS[identityIndex % AVATAR_COLOR_IDS.length],
  };
}

export const LOCAL_BRIDGE_SETUP_COMMAND =
  "git clone --depth 1 --single-branch https://github.com/stovo-team/stovo-connector.git stovo-connector && cd stovo-connector && node bin/stovo-connector.mjs setup";

export function buildLocalBridgeSetupPrompt(alias: string): string {
  const formattedAlias = formatMCPAlias(alias) || `@${alias}`;
  return `Set up the Local Codex Bridge on this computer for ${formattedAlias}. Do the setup yourself, rather than only explaining commands. Incoming ${formattedAlias} messages require the Local Codex Bridge to be configured for Messenger and running; the MCP server alone does not start a background listener.\n\nRun this once from a terminal: ${LOCAL_BRIDGE_SETUP_COMMAND}\n\nThe setup command reads this MCP connection from the Codex config, works out the agent identity, allowed chats and approver from Stovo, writes the private bridge config, installs the managed approval policy and starts a restart-on-failure user service. It needs no separate account, so never ask for account tokens, IDs, URLs or other values in chat and do not edit any config by hand. It may ask for the user's sudo password once to install /etc/codex/requirements.toml; do not bypass that policy. If you cannot answer a sudo prompt, ask me to run the same command in my own terminal. If Node.js 22+ or Codex is missing, state exactly what is missing. Do not claim the bridge is connected until the command reports success and a test mention is answered.`;
}

export function buildUnifiedSetupPrompt({
  alias,
  provider,
  mcpUrl,
  token,
  allowInsightSearch
}: {
  alias: string;
  provider?: string;
  mcpUrl: string;
  token: string;
  allowInsightSearch: boolean;
}): { prompt: string; messengerMcpCommand: string; insightCommand: string } {
  const formattedAlias = formatMCPAlias(alias) || `@${alias}`;
  const client = (provider ?? "claude_code").toLowerCase();
  const codexConfig = `[mcp_servers.stovo-messenger]\nurl = ${JSON.stringify(mcpUrl)}\n\n[mcp_servers.stovo-messenger.http_headers]\nAuthorization = ${JSON.stringify(`Bearer ${token}`)}`;
  const messengerMcpCommand = client === "codex"
    ? codexConfig
    : client === "claude_code"
      ? `claude mcp add --transport http --scope user stovo-messenger ${mcpUrl} --header "Authorization: Bearer ${token}"`
      : `# Add an HTTP MCP server named stovo-messenger at ${mcpUrl}\n# Set its Authorization header to: Bearer ${token}`;
  const insightMcpUrl = "https://intel.stovo.cc/mcp/";
  const insightCommand = client === "codex"
    ? `codex mcp add insight --url ${insightMcpUrl}`
    : client === "claude_code"
      ? `claude mcp add --transport http --scope user insight ${insightMcpUrl}`
      : `# Add an HTTP MCP server named insight at ${insightMcpUrl}\n# Complete ledge9's OAuth sign-in when prompted`;

  const sections: string[] = client === "codex"
    ? [
        `Connect Codex to Stovo Messenger as ${formattedAlias}. Configure it yourself; do not only tell me what to do.`,
        `Read the existing Codex user config (use $CODEX_HOME/config.toml when CODEX_HOME is set; otherwise use ~/.codex/config.toml). Preserve all unrelated settings and add or replace only this server entry:\n\n\`\`\`toml\n${codexConfig}\n\`\`\`\n\nThis is a Streamable HTTP server. Do not use a command-line shortcut to add this server because it cannot set a literal Authorization header. Do not add an env field or a local stdio command. Do not print the token separately or include it in logs. Replace the entire server table including any old nested http_headers table; validate the complete TOML before saving and confirm the server has its URL and Authorization together. If you cannot write the config because of a permission boundary, request the specific approval needed; do not claim the server was configured.`,
      ]
    : [
        `Connect your coding agent to Stovo Messenger as ${formattedAlias}. Identify the client from this session and configure it yourself; do not only tell me what to do.`,
        `If this is Codex, read the existing user config (use $CODEX_HOME/config.toml when CODEX_HOME is set; otherwise use ~/.codex/config.toml), preserve unrelated settings, and add or replace this entry:\n\n\`\`\`toml\n${codexConfig}\n\`\`\`\n\nDo not use a command-line shortcut because it cannot set a literal Authorization header. Otherwise, configure a Streamable HTTP MCP server named "stovo-messenger" in this client's native MCP settings with URL ${mcpUrl} and Authorization: Bearer ${token} as a literal HTTP header. Do not add an env field or a local stdio command. Do not print the token separately or include it in logs. If config changes are blocked, request the specific approval needed and do not claim success.`,
      ];

  if (allowInsightSearch && client !== "codex") {
    sections.push(`2. Add a separate Streamable HTTP MCP server named "insight" for ledge9 search.\nMCP URL: ${insightMcpUrl}\nThis connects directly to ledge9, not through the Messenger Space URL. Complete Insight's OAuth sign-in if prompted. Do not reuse the Messenger bearer token for Insight.`);
  }

  if (client === "codex" || client === "claude_code") {
    sections.push(`${client === "codex" ? "" : "If this client is Codex, set up the Local Codex Bridge. "}${buildLocalBridgeSetupPrompt(alias)}`);
  }

  sections.push(
    (client === "codex"
      ? `After saving the config, do not try to reload or check MCP tools in this current session: it cannot load the new server. Finish any bridge setup you can, then tell me to restart Codex and start a new session. Give me this exact follow-up prompt to send in that new session: "Call stovo_connection_status and report whether Stovo Messenger is ready." Do not call stovo_connection_status in this session or claim the connection is ready without a successful status result. In the new session, call stovo_connection_status exactly once and report whether it is ready. Ask me to send a test message beginning with ${formattedAlias} in the allowed chat, then report whether the bridge received it. Do not list chats, read history, or send messages during MCP verification.\n\n`
      : `After saving, restart or reload the current coding agent if needed. Once the server's tools are available, call stovo_connection_status exactly once and report whether it is ready. If this client is Codex, also ask me to send a test mention beginning with ${formattedAlias} in the allowed chat and report whether the local bridge received it. Do not list chats, read history, or send messages during MCP verification.\n\n`) +
      `Agent instructions:\n` +
      `- You are connected to Stovo Messenger as ${formattedAlias} only after stovo_connection_status reports ready.\n` +
      `- Use the stovo-messenger MCP server for chat operations during an active Codex session.\n` +
      (client === "codex"
        ? `- Incoming ${formattedAlias} messages require the Local Codex Bridge to be configured for Messenger and running; adding this MCP server alone does not start a background listener.\n`
        : "") +
      (allowInsightSearch && client !== "codex"
        ? `- Use the insight MCP server for knowledge base facts; use stovo-messenger for chat operations. If Insight is unavailable or not authorized, say so instead of inventing knowledge base facts.\n`
        : "") +
      `- Operate strictly within the allowed chats and permissions configured in Stovo Space.\n` +
      (client === "codex" ? "" : "Use the connection only after status reports ready.")
  );

  return {
    prompt: sections.join("\n\n"),
    messengerMcpCommand,
    insightCommand
  };
}

export default function MCPConnectorsPanel({
  accessToken,
  authRequest,
  spaceName,
  createDedicatedAgentChat = false,
  onOpenAgentChat,
  onError,
  onNotice
}: {
  accessToken: string;
  authRequest: <T>(endpoint: string, options?: ApiRequestOptions) => Promise<T>;
  spaceName: string;
  createDedicatedAgentChat?: boolean;
  onOpenAgentChat?: (chatId: string) => void;
  onError: (message: string | null) => void;
  onNotice: (message: string | null) => void;
}) {
  const strings = useStrings();
  const copy = strings.admin.mcp;
  const chatTypeLabels: Record<Chat["type"], string> = copy.chatGroups;
  const permissionLabels: Record<MCPPermissionKey, string> = {
    "chats.list": copy.permissionLabels.listChats,
    "messages.read": copy.permissionLabels.readHistory,
    "messages.search": copy.permissionLabels.searchMessages,
    "messages.send": copy.permissionLabels.sendMessages,
    "messages.edit": copy.permissionLabels.editOwn,
    "messages.delete": copy.permissionLabels.deleteOwn,
    "messages.react": copy.permissionLabels.react,
    "messages.forward": copy.permissionLabels.forward,
    "messages.pin": copy.permissionLabels.pin,
    "messages.unpin": copy.permissionLabels.unpin,
    "files.list": copy.permissionLabels.listFiles,
    "files.download": copy.permissionLabels.downloadFiles,
  };

  const [connectors, setConnectors] = useState<MCPConnector[]>([]);
  const [chats, setChats] = useState<Chat[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeletingConnector, setIsDeletingConnector] = useState(false);
  const [name, setName] = useState("");
  const [authMode, setAuthMode] = useState<MCPAuthMode>("subscription");
  const [allowedChatIds, setAllowedChatIds] = useState<string[]>([]);
  const [allowInsightSearch, setAllowInsightSearch] = useState(true);
  const [editing, setEditing] = useState<MCPConnector | null>(null);
  const [pendingRevoke, setPendingRevoke] = useState<MCPConnector | null>(null);
  const [isRevoking, setIsRevoking] = useState(false);
  const [editName, setEditName] = useState("");
  const [editAuthMode, setEditAuthMode] = useState<MCPAuthMode>("subscription");
  const [editHistory, setEditHistory] = useState(50);
  const [editPermissions, setEditPermissions] = useState<MCPPermissions>(defaultFullPermissions());
  const [editChatIds, setEditChatIds] = useState<string[]>([]);
  const [secret, setSecret] = useState<SecretReveal | null>(null);
  const [onboardingStep, setOnboardingStep] = useState(1);
  const [copied, setCopied] = useState<"token" | "prompt" | "url" | "cli" | "messenger" | "insight" | "verify" | "bridgeSetup" | null>(null);
  const [showCli, setShowCli] = useState(false);
  const onboardingHeadingRef = useRef<HTMLHeadingElement>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    onError(null);
    try {
      const connectorResult = await listMCPConnectors(accessToken);
      setConnectors(connectorResult);
    } catch {
      setConnectors([]);
    }

    try {
      const chatResult = await authRequest<Chat[]>("/api/chats");
      setChats(chatResult);
      setAllowedChatIds([]);
    } catch {
      setChats([]);
    } finally {
      setIsLoading(false);
    }
  }, [accessToken, authRequest, onError]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!createDedicatedAgentChat) return;
    connectors.forEach((connector) => {
      const chatId = connector.allowedChatIds[0];
      if (connector.revoked || !chatId) return;
      void getChat(accessToken, chatId)
        .then((chat) => {
          const desiredAvatar = getAgentAvatar(connector.alias || connector.name, connector.id);
          if (chat.chatPhoto || chat.avatarMode === "photo") return;
          const needsRoleIdentity = chat.avatarSymbolId === "sparkles" && chat.avatarSymbolId !== desiredAvatar.avatarSymbolId;
          const hasNoAvatar = !chat.avatarMode && !chat.avatarSymbolId && !chat.avatarColorId;
          if (!needsRoleIdentity && !hasNoAvatar) return;
          return updateChat(accessToken, chatId, desiredAvatar).then((updatedChat) => {
            setChats((current) => [updatedChat, ...current.filter((item) => item.id !== updatedChat.id)]);
          });
        })
        .catch(() => undefined);
    });
  }, [accessToken, connectors, createDedicatedAgentChat]);

  const activeSecretConnector = secret ? connectors.find((c) => c.id === secret.connectorId) : null;
  const isSecretConnected = Boolean(activeSecretConnector?.lastUsedAt);

  useEffect(() => {
    if (!secret || isSecretConnected) return;
    const interval = window.setInterval(async () => {
      try {
        const fresh = await listMCPConnectors(accessToken);
        setConnectors(fresh);
      } catch {
        // silent polling
      }
    }, 3000);
    return () => window.clearInterval(interval);
  }, [accessToken, secret, isSecretConnected]);

  useEffect(() => {
    if (secret) {
      setOnboardingStep(1);
      onboardingHeadingRef.current?.focus();
    }
  }, [secret?.connectorId]);

  function toggleChat(chatId: string) {
    setAllowedChatIds((current) =>
      current.includes(chatId) ? current.filter((id) => id !== chatId) : [...current, chatId]
    );
  }

  const allChatsSelected = chats.length > 0 && chats.every((chat) => allowedChatIds.includes(chat.id));
  const nicknameAlias = name.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 28);

  const chatGroups = useMemo(
    () =>
      (["family", "group", "channel", "direct"] as const).map((id) => ({
        id,
        label: chatTypeLabels[id],
        chats: chats.filter((chat) => chat.type === id)
      })).filter((group) => group.chats.length > 0),
    [chats, chatTypeLabels]
  );

  function toggleAllChats() {
    setAllowedChatIds(allChatsSelected ? [] : chats.map((chat) => chat.id));
  }

  function resetConnectionDraft() {
    setName("");
    setAuthMode("subscription");
    setAllowedChatIds([]);
    setAllowInsightSearch(true);
  }

  function toggleChatGroup(groupChats: Chat[]) {
    const ids = groupChats.map((chat) => chat.id);
    const allSelected = ids.every((id) => allowedChatIds.includes(id));
    setAllowedChatIds((current) => {
      if (allSelected) return current.filter((id) => !ids.includes(id));
      const merged = new Set([...current, ...ids]);
      return [...merged];
    });
  }

  function applySecret(
    result: {
      token: string;
      mcpUrl: string;
      setupPrompt?: string;
      cliCommand?: string;
      claudeCommand?: string;
      connector: MCPConnector;
    },
    insightSearchAllowed: boolean
  ) {
    const promptDetails = buildUnifiedSetupPrompt({
      alias: result.connector.alias,
      provider: result.connector.provider,
      mcpUrl: result.mcpUrl,
      token: result.token,
      allowInsightSearch: insightSearchAllowed
    });

    setSecret({
      token: result.token,
      mcpUrl: result.mcpUrl,
      setupPrompt: promptDetails.prompt,
      cliCommand: result.cliCommand || result.claudeCommand || promptDetails.messengerMcpCommand,
      connectorName: result.connector.name,
      connectorId: result.connector.id,
      provider: result.connector.provider || "claude_code",
      alias: result.connector.alias,
      allowInsightSearch: insightSearchAllowed,
      messengerMcpCommand: promptDetails.messengerMcpCommand,
      insightMcpCommand: promptDetails.insightCommand
    });
    setShowCli(false);
    setCopied(null);
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setIsSaving(true);
    onError(null);
    onNotice(null);
    try {
      const trimmedName = name.trim();
      const generatedAlias =
        trimmedName
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, "-")
          .replace(/-+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 28) || "agent";

      let targetChatIds = allowedChatIds;
      let dedicatedChatId: string | null = null;
      if (createDedicatedAgentChat) {
        const chat = await createGroupChat(accessToken, { title: trimmedName, memberIds: [] });
        dedicatedChatId = chat.id;
        targetChatIds = [chat.id];
      }

      const result = await createMCPConnector(accessToken, {
        name: trimmedName,
        alias: generatedAlias,
        authMode,
        allowedChatIds: targetChatIds,
        permissions: defaultFullPermissions(),
        maxHistoryMessages: 50
      });
      if (dedicatedChatId) {
        try {
          const updatedChat = await updateChat(accessToken, dedicatedChatId, getAgentAvatar(generatedAlias, result.connector.id));
          setChats((current) => [updatedChat, ...current.filter((item) => item.id !== updatedChat.id)]);
        } catch {
          // Keep the connection usable even if the optional avatar update fails.
        }
        void updateChatPreferences(accessToken, dedicatedChatId, { isPinned: true }).catch(() => undefined);
      }
      setConnectors((current) => [result.connector, ...current.filter((item) => item.id !== result.connector.id)]);
      applySecret(result, allowInsightSearch);
      setName("");
      setAuthMode("subscription");
      setAllowedChatIds([]);
      setAllowInsightSearch(true);
    } catch (err) {
      onError(err instanceof ApiError ? String(err.message) : copy.createFailed);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCopy(kind: "token" | "prompt" | "url" | "cli" | "messenger" | "insight" | "verify" | "bridgeSetup", value: string) {
    const ok = await copyText(value);
    if (!ok) {
      onError(copy.copyFailed);
      return;
    }
    setCopied(kind);
    window.setTimeout(() => setCopied((current) => (current === kind ? null : current)), 1800);
  }

  async function handleToggleEnabled(connector: MCPConnector) {
    onError(null);
    try {
      const updated = await updateMCPConnector(accessToken, connector.id, { enabled: !connector.enabled });
      setConnectors((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err) {
      onError(err instanceof ApiError ? String(err.message) : copy.updateFailed);
    }
  }

  async function handleRegenerate(connector: MCPConnector) {
    onError(null);
    onNotice(null);
    try {
      const result = await regenerateMCPConnectorToken(accessToken, connector.id);
      setConnectors((current) => current.map((item) => (item.id === result.connector.id ? result.connector : item)));
      applySecret(result, secret?.allowInsightSearch ?? true);
      onNotice(copy.tokenRegenerated);
    } catch (err) {
      onError(err instanceof ApiError ? String(err.message) : copy.regenerateFailed);
    }
  }

  async function handleRevoke(connector: MCPConnector) {
    if (isRevoking) return;
    onError(null);
    setIsRevoking(true);
    try {
      const updated = await revokeMCPConnector(accessToken, connector.id);
      setConnectors((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      if (secret?.connectorId === connector.id) setSecret(null);
      setPendingRevoke(null);
      onNotice(copy.connectionRevoked);
    } catch (err) {
      setPendingRevoke(null);
      onError(err instanceof ApiError ? String(err.message) : copy.revokeFailed);
    } finally {
      setIsRevoking(false);
    }
  }

  async function handleDeleteRevoked(connector: MCPConnector) {
    if (!connector.revoked) return;
    onError(null);
    onNotice(null);
    setIsDeletingConnector(true);
    try {
      await deleteMCPConnector(accessToken, connector.id);
      setConnectors((current) => current.filter((item) => item.id !== connector.id));
      onNotice(copy.connectionDeleted);
    } catch (err) {
      onError(err instanceof ApiError ? String(err.message) : copy.deleteFailed);
    } finally {
      setIsDeletingConnector(false);
    }
  }

  function beginEdit(connector: MCPConnector) {
    setEditing(connector);
    setEditName(connector.name);
    setEditAuthMode(connector.authMode === "api" ? "api" : "subscription");
    setEditHistory(connector.maxHistoryMessages);
    setEditPermissions({ ...connector.permissions });
    setEditChatIds([...connector.allowedChatIds]);
  }

  function toggleEditChat(chatId: string) {
    setEditChatIds((current) => (current.includes(chatId) ? current.filter((id) => id !== chatId) : [...current, chatId]));
  }

  function toggleEditPermission(key: MCPPermissionKey) {
    setEditPermissions((current) => ({ ...current, [key]: !current[key] }));
  }

  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    setIsSaving(true);
    onError(null);
    try {
      const updated = await updateMCPConnector(accessToken, editing.id, {
        name: editName.trim(),
        authMode: editAuthMode,
        maxHistoryMessages: editHistory,
        permissions: editPermissions,
        allowedChatIds: editChatIds
      });
      setConnectors((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setEditing(null);
      onNotice(copy.settingsUpdated);
    } catch (err) {
      onError(err instanceof ApiError ? String(err.message) : copy.updateFailed);
    } finally {
      setIsSaving(false);
    }
  }

  const setupSteps =
    secret?.provider === "openclaw"
      ? copy.setupSteps.openclaw
      : secret?.provider === "hermes"
      ? copy.setupSteps.hermes
      : secret?.provider === "claude_code"
      ? copy.setupSteps.claude
      : copy.setupSteps.codex;
  const secretProviderName =
    MCP_PROVIDERS.find((item) => item.id === secret?.provider)?.label ?? secret?.provider ?? "";
  const formattedSecretAlias = secret ? formatMCPAlias(secret.alias) : "";
  const wizardSteps: Array<{ id: "configureMcp" | "verifyMcp" | "localBridge" | "finish"; label: string }> =
    (secret?.provider === "codex" || secret?.provider === "claude_code")
      ? [
          { id: "configureMcp", label: copy.wizardStepLabels.configureMcp },
          { id: "verifyMcp", label: copy.wizardStepLabels.verifyMcp },
          { id: "localBridge", label: copy.wizardStepLabels.localBridge },
          { id: "finish", label: copy.wizardStepLabels.finish },
        ]
      : [
          { id: "configureMcp", label: copy.wizardStepLabels.configureMcp },
          { id: "verifyMcp", label: copy.wizardStepLabels.verifyMcp },
          { id: "finish", label: copy.wizardStepLabels.finish },
        ];
  const currentWizardStep = Math.min(Math.max(1, onboardingStep), wizardSteps.length);
  const currentStepId = wizardSteps[currentWizardStep - 1]?.id ?? "configureMcp";

  return (
    <section className="mcp-connectors-panel">
      {secret && (
        <article className="invite-link-card mcp-secret-card">
          <div className="mcp-secret-header">
            <div>
              <h2 ref={onboardingHeadingRef} tabIndex={-1}>
                {copy.onboardingTitle(secret.connectorName)}
              </h2>
              <p>
                {copy.connectionFor(secret.connectorName, secretProviderName, formattedSecretAlias)}
              </p>
            </div>
            <span className={`mcp-status-pill ${isSecretConnected ? "is-connected" : "is-waiting"}`}>
              {isSecretConnected ? copy.connected : copy.waitingForConnection}
            </span>
          </div>

          <div className={`mcp-connection-status ${isSecretConnected ? "is-connected" : "is-waiting"}`}>
            <span className={`mcp-status-dot ${isSecretConnected ? "is-connected" : "is-waiting"}`} />
            <div>
              <strong>{isSecretConnected ? copy.connectedSuccessfully : copy.waitingForAgent}</strong>
              <p>{isSecretConnected ? copy.connectedDescription : copy.waitingDescription}</p>
              {!isSecretConnected && <div className="mcp-status-followup">
                <strong>{copy.waitingStatusPrompt}</strong>
                <p>{copy.waitingBridgeNote}</p>
              </div>}
            </div>
          </div>

          <div className="mcp-wizard-header">
            <span className="mcp-onboarding-eyebrow">{copy.onboardingStep(currentWizardStep, wizardSteps.length)}</span>
            <nav className="mcp-wizard-steps" aria-label={copy.nativeAgentSetup}>
              {wizardSteps.map((step, index) => {
                const stepNumber = index + 1;
                const isActive = stepNumber === currentWizardStep;
                const isCompleted = stepNumber < currentWizardStep;
                return (
                  <button
                    key={step.id}
                    type="button"
                    className={`mcp-wizard-step-tab${isActive ? " is-active" : ""}${isCompleted ? " is-completed" : ""}`}
                    aria-current={isActive ? "step" : undefined}
                    onClick={() => setOnboardingStep(stepNumber)}
                  >
                    <span>{stepNumber}.</span> {step.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="mcp-onboarding-step">
            {currentStepId === "configureMcp" && (
              <>
                <h3>{copy.wizardStep1Title}</h3>
                <p>{copy.wizardStep1Description}</p>

                <div className="mcp-copy-field mcp-primary-prompt">
                  <div className="mcp-copy-field-label">
                    <span>{copy.setupPrompt}</span>
                    <button
                      type="button"
                      className="mcp-inline-copy"
                      onClick={() => void handleCopy("prompt", secret.setupPrompt)}
                      aria-label={copy.copySetupPrompt}
                    >
                      <span className="ms-icon ms-icon--18" aria-hidden>
                        content_copy
                      </span>
                      {copied === "prompt" ? copy.copied : copy.copy}
                    </button>
                  </div>
                  <textarea className="mcp-setup-prompt" aria-label={copy.setupPrompt} readOnly rows={6} value={secret.setupPrompt} onFocus={(event) => event.currentTarget.select()} />
                </div>

                <details className="mcp-wizard-details">
                  <summary>{copy.wizardManualCredentials}</summary>
                  <div className="mcp-wizard-details-body">
                    <div className="mcp-copy-field">
                      <div className="mcp-copy-field-label">
                        <span>{copy.messengerMcpCommand}</span>
                        <button
                          type="button"
                          className="mcp-inline-copy"
                          onClick={() => void handleCopy("messenger", secret.messengerMcpCommand)}
                          aria-label={copy.copyMessengerMcpCommand}
                        >
                          <span className="ms-icon ms-icon--18" aria-hidden>
                            content_copy
                          </span>
                          {copied === "messenger" ? copy.copied : copy.copy}
                        </button>
                      </div>
                      <code>{secret.messengerMcpCommand}</code>
                    </div>

                    {secret.allowInsightSearch && (
                      <div className="mcp-copy-field">
                        <div className="mcp-copy-field-label">
                          <span>{copy.insightMcpCommand}</span>
                          <button
                            type="button"
                            className="mcp-inline-copy"
                            onClick={() => void handleCopy("insight", secret.insightMcpCommand)}
                            aria-label={copy.copyInsightMcpCommand}
                          >
                            <span className="ms-icon ms-icon--18" aria-hidden>
                              content_copy
                            </span>
                            {copied === "insight" ? copy.copied : copy.copy}
                          </button>
                        </div>
                        <code>{secret.insightMcpCommand}</code>
                      </div>
                    )}

                    <div className="mcp-copy-field">
                      <div className="mcp-copy-field-label">
                        <span>{copy.mcpUrl}</span>
                        <button
                          type="button"
                          className="mcp-inline-copy"
                          onClick={() => void handleCopy("url", secret.mcpUrl)}
                          aria-label={copy.copyMcpUrl}
                        >
                          <span className="ms-icon ms-icon--18" aria-hidden>
                            content_copy
                          </span>
                          {copied === "url" ? copy.copied : copy.copy}
                        </button>
                      </div>
                      <code>{secret.mcpUrl}</code>
                    </div>

                    <div className="mcp-copy-field">
                      <div className="mcp-copy-field-label">
                        <span>{copy.bearerToken}</span>
                        <button
                          type="button"
                          className="mcp-inline-copy"
                          onClick={() => void handleCopy("token", secret.token)}
                          aria-label={copy.copyBearerToken}
                        >
                          <span className="ms-icon ms-icon--18" aria-hidden>
                            content_copy
                          </span>
                          {copied === "token" ? copy.copied : copy.copy}
                        </button>
                      </div>
                      <code>{secret.token}</code>
                    </div>

                    <div className="mcp-setup-block">
                      <strong>{copy.nativeAgentSetup}</strong>
                      <p className="muted-text">{copy.onboardingAgentDescription}</p>
                      <ol className="mcp-setup-steps">
                        {setupSteps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ol>
                    </div>

                    {showCli && secret.provider !== "codex" && (
                      <div className="mcp-cli-toggle">
                        <code>{secret.cliCommand}</code>
                      </div>
                    )}

                    {secret.provider !== "codex" && (
                      <div className="mcp-wizard-cli-actions">
                        <button type="button" className="secondary-button" onClick={() => setShowCli((current) => !current)}>
                          {showCli ? copy.hideCliAlternative : copy.showCliAlternative}
                        </button>
                        {showCli && (
                          <button type="button" onClick={() => void handleCopy("cli", secret.cliCommand)}>
                            {copied === "cli" ? copy.commandCopied : copy.copyCliCommand}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </details>
              </>
            )}

            {currentStepId === "verifyMcp" && (
              <>
                <h3>{copy.wizardStep2Title}</h3>
                <p>{copy.wizardStep2Description}</p>

                <div className="mcp-copy-field">
                  <div className="mcp-copy-field-label">
                    <span>{copy.setupPrompt}</span>
                    <button
                      type="button"
                      className="mcp-inline-copy"
                      onClick={() => void handleCopy("verify", copy.wizardVerifyPrompt)}
                      aria-label={copy.wizardCopyVerifyPrompt}
                    >
                      <span className="ms-icon ms-icon--18" aria-hidden>
                        content_copy
                      </span>
                      {copied === "verify" ? copy.copied : copy.copy}
                    </button>
                  </div>
                  <code>{copy.wizardVerifyPrompt}</code>
                </div>

                <p className="muted-text">{copy.wizardStep2StatusHint}</p>
              </>
            )}

            {currentStepId === "localBridge" && (
              <>
                <h3>{copy.wizardStep3Title}</h3>
                <p>{copy.wizardStep3Description}</p>

                <ol className="mcp-setup-steps">
                  {copy.wizardBridgeSteps(formattedSecretAlias).map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>

                <div className="mcp-copy-field">
                  <div className="mcp-copy-field-label">
                    <span>{copy.wizardBridgeSetupCommandLabel}</span>
                    <button
                      type="button"
                      className="mcp-inline-copy"
                      onClick={() => void handleCopy("bridgeSetup", LOCAL_BRIDGE_SETUP_COMMAND)}
                      aria-label={copy.wizardCopyBridgeSetupCommand}
                    >
                      <span className="ms-icon ms-icon--18" aria-hidden>
                        content_copy
                      </span>
                      {copied === "bridgeSetup" ? copy.copied : copy.copy}
                    </button>
                  </div>
                  <code>{LOCAL_BRIDGE_SETUP_COMMAND}</code>
                </div>
              </>
            )}

            {currentStepId === "finish" && (
              <>
                <h3>{copy.wizardStep4Title}</h3>
                <p>{copy.wizardStep4Description(formattedSecretAlias)}</p>
                <p className="muted-text">{copy.wizardStep2StatusHint}</p>
              </>
            )}
          </div>

          <div className="public-access-actions">
            {currentWizardStep > 1 && (
              <button
                type="button"
                className="secondary-button"
                onClick={() => setOnboardingStep((step) => Math.max(1, step - 1))}
              >
                {copy.wizardBack}
              </button>
            )}
            {currentWizardStep < wizardSteps.length && (
              <button
                type="button"
                className="primary-button"
                onClick={() => setOnboardingStep((step) => Math.min(wizardSteps.length, step + 1))}
              >
                {copy.wizardNext}
              </button>
            )}
            <button
              type="button"
              className={currentWizardStep === wizardSteps.length ? "primary-button" : "secondary-button"}
              onClick={() => setSecret(null)}
            >
              {copy.backToAgents}
            </button>
          </div>
        </article>
      )}

      {!secret && (
        <form className="mcp-connector-form mcp-section-box" onSubmit={handleCreate}>
          <div className="mcp-form-heading">
            <div>
              <span className="mcp-mode-kicker">{copy.createAgentKicker}</span>
              <h3>{copy.createAgentConnection}</h3>
              <p className="muted-text">{copy.boundToSpace(spaceName)}</p>
            </div>
          </div>

          <label>
            {copy.agentNickname}
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={copy.connectionNamePlaceholder}
              required
              minLength={2}
              maxLength={28}
              pattern="[A-Za-z0-9_-]{2,28}"
              autoComplete="off"
            />
            <small className="muted-text">{copy.nicknameHelper(formatMCPAlias(nicknameAlias || "nickname"))}</small>
          </label>

          {!createDedicatedAgentChat && <fieldset className="mcp-tag-fieldset">
            <legend>
              <span>{copy.chatScope}</span>
              <label className="mcp-select-all">
                <input
                  type="checkbox"
                  checked={allChatsSelected}
                  disabled={chats.length === 0}
                  onChange={toggleAllChats}
                />
                <span>{copy.selectAll}</span>
              </label>
            </legend>
            {chats.length === 0 && <span className="muted-text">{copy.noChatsAvailable}</span>}
            <div className="mcp-option-groups">
              {chatGroups.map((group) => {
                const groupSelected =
                  group.chats.length > 0 && group.chats.every((chat) => allowedChatIds.includes(chat.id));
                return (
                  <div key={group.id} className="mcp-option-group">
                    <div className="mcp-option-group-header">
                      <span className="mcp-option-group-title">
                        {group.label}
                      </span>
                      <label className="mcp-select-all">
                        <input
                          type="checkbox"
                          checked={groupSelected}
                          onChange={() => toggleChatGroup(group.chats)}
                        />
                        <span>{copy.all}</span>
                      </label>
                    </div>
                    <div className="mcp-tag-list">
                      {group.chats.map((chat) => {
                        const selected = allowedChatIds.includes(chat.id);
                        return (
                          <label key={chat.id} className={`mcp-tag${selected ? " is-selected" : ""}`}>
                            <input type="checkbox" checked={selected} onChange={() => toggleChat(chat.id)} />
                            <ChatTypeIcon type={chat.type} />
                            <strong>{chatLabel(chat, chatTypeLabels, copy.directChatFallback)}</strong>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </fieldset>}

          <div className="mcp-toggle-card">
            <label className="mcp-toggle-row">
              <input
                type="checkbox"
                checked={allowInsightSearch}
                onChange={(event) => setAllowInsightSearch(event.target.checked)}
              />
              <span className="mcp-toggle-content">
                <strong className="mcp-toggle-title">{copy.allowInsightSearch}</strong>
                <small className="muted-text">{copy.allowInsightSearchDesc}</small>
              </span>
            </label>
          </div>

          <div className="mcp-create-actions">
            <button type="button" className="mcp-cancel-button" disabled={isSaving} onClick={resetConnectionDraft}>
              {copy.cancel}
            </button>
            <button
              type="submit"
              className="mcp-create-button"
              disabled={isSaving || !name.trim() || (!createDedicatedAgentChat && !allowedChatIds.length)}
            >
              {isSaving ? copy.connecting : copy.createConnection}
            </button>
          </div>
        </form>
      )}

      {!secret && (
        <div className="mcp-connector-list mcp-section-box">
          <h3>{copy.existingConnections}</h3>
          {isLoading && <p className="muted-text">{copy.loading}</p>}
          {!isLoading && connectors.length === 0 && <p className="muted-text">{copy.noConnections}</p>}
          {connectors.map((connector) => {
            const isConnected = Boolean(connector.lastUsedAt);
            const agentChat = chats.find((chat) => chat.id === connector.allowedChatIds[0]);
            const agentAvatar = agentChat
              ? {
                  avatarMode: agentChat.avatarMode,
                  avatarSymbolId: agentChat.avatarSymbolId,
                  avatarColorId: agentChat.avatarColorId
                }
              : getAgentAvatar(connector.alias || connector.name, connector.id);
            return (
              <article key={connector.id} className={`mcp-connector-card${connector.revoked ? " is-revoked" : ""}`}>
                <div className="public-access-header">
                  <div className="mcp-card-identity">
                    <EntityAvatar
                      accessToken={accessToken}
                      className="mcp-connector-avatar"
                      entityId={agentChat?.id ?? `agent-${connector.id}`}
                      entityKind="group"
                      label={connector.name}
                      mode={agentAvatar.avatarMode}
                      symbolId={agentAvatar.avatarSymbolId}
                      colorId={agentAvatar.avatarColorId}
                      size={38}
                    />
                    <div className="mcp-card-identity-copy">
                      <div className="mcp-card-title-row">
                        <strong>{connector.name}</strong>
                        <span
                          className={`mcp-status-pill ${
                            connector.revoked
                              ? "is-revoked"
                              : !connector.enabled
                              ? "is-disabled"
                              : isConnected
                              ? "is-connected"
                              : "is-waiting"
                          }`}
                        >
                          {connector.revoked
                            ? copy.revoked
                            : !connector.enabled
                            ? copy.disabled
                            : isConnected
                            ? copy.connected
                            : copy.waitingForConnection}
                        </span>
                      </div>
                      <small>
                        {copy.allowedChats(connector.allowedChatIds.length)} · {copy.historyLimit}{" "}
                        {connector.maxHistoryMessages}
                        {connector.lastUsedAt &&
                          ` · ${copy.active} ${new Date(connector.lastUsedAt).toLocaleDateString()}`}
                      </small>
                    </div>
                  </div>
                  {connector.revoked && (
                    <button
                      type="button"
                      className="icon-button mcp-icon-button mcp-revoked-delete-button"
                      onClick={() => void handleDeleteRevoked(connector)}
                      title={copy.deleteRevoked}
                      aria-label={copy.deleteRevoked}
                      disabled={isDeletingConnector}
                    >
                      <X size={16} aria-hidden="true" />
                    </button>
                  )}
                </div>
                <p className="muted-text">
                  {copy.permissions}:{" "}
                  {MCP_PERMISSION_KEYS.filter((key) => connector.permissions[key])
                    .map((key) => permissionLabels[key])
                    .join(", ") || copy.none}
                </p>
                {!connector.permissions["chats.list"] && !connector.revoked && (
                  <p className="error-text">{copy.chatDiscoveryOff}</p>
                )}
                {!connector.allowedChatIds.length && !connector.revoked && (
                  <p className="error-text">{copy.noChatsInScope}</p>
                )}
                {!connector.revoked && (
                  <div className="public-access-actions">
                    {onOpenAgentChat && connector.enabled && connector.allowedChatIds[0] && (
                      <button
                        type="button"
                        className="mcp-agent-open-chat"
                        onClick={() => onOpenAgentChat(connector.allowedChatIds[0])}
                      >
                        <MessageCircle size={16} aria-hidden="true" />
                        {strings.chats.header.openChat}
                      </button>
                    )}
                    <details className="mcp-connector-overflow">
                      <summary
                        className="mcp-connector-overflow-trigger"
                        aria-label={strings.chats.header.moreActions}
                        title={strings.chats.header.moreActions}
                      >
                        <MoreHorizontal size={19} aria-hidden="true" />
                      </summary>
                      <div className="mcp-connector-overflow-menu">
                        <button type="button" onClick={(event) => {
                          event.currentTarget.closest("details")?.removeAttribute("open");
                          beginEdit(connector);
                        }}>
                          <Settings size={16} aria-hidden="true" /> {copy.configure}
                        </button>
                        <button type="button" onClick={(event) => {
                          event.currentTarget.closest("details")?.removeAttribute("open");
                          void handleToggleEnabled(connector);
                        }}>
                          <Power size={16} aria-hidden="true" /> {connector.enabled ? copy.disable : copy.enable}
                        </button>
                        <button type="button" onClick={(event) => {
                          event.currentTarget.closest("details")?.removeAttribute("open");
                          void handleRegenerate(connector);
                        }}>
                          <KeyRound size={16} aria-hidden="true" /> {copy.regenerateToken}
                        </button>
                        <button type="button" className="is-danger" onClick={(event) => {
                          event.currentTarget.closest("details")?.removeAttribute("open");
                          setPendingRevoke(connector);
                        }}>
                          <Ban size={16} aria-hidden="true" /> {copy.revoke}
                        </button>
                      </div>
                    </details>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {pendingRevoke && (
        <PopupDialog className="mcp-revoke-modal" dialogRole="alertdialog" ariaLabelledBy="mcp-revoke-title" onClose={isRevoking ? undefined : () => setPendingRevoke(null)} closeOnBackdrop={!isRevoking} closeOnEscape size="sm">
          <h2 id="mcp-revoke-title">{copy.revokeConfirmation(pendingRevoke.name)}</h2>
          <div className="public-access-actions">
            <PopupButton variant="secondary" disabled={isRevoking} onClick={() => setPendingRevoke(null)}>{copy.cancel}</PopupButton>
            <PopupButton variant="danger" loading={isRevoking} onClick={() => void handleRevoke(pendingRevoke)}>{copy.revoke}</PopupButton>
          </div>
        </PopupDialog>
      )}

      {editing && (
        <PopupDialog
          className="mcp-edit-modal"
          ariaLabelledBy="mcp-modal-title"
          onClose={isSaving ? undefined : () => setEditing(null)}
          closeOnBackdrop={!isSaving}
          size="lg"
        >
          <header className="modal-header">
            <div>
              <h3 id="mcp-modal-title">{copy.configureNamed(editing.name)}</h3>
              <p className="muted-text">{copy.changesApplyNextCall}</p>
            </div>
          </header>
          <form className="mcp-connector-form" onSubmit={saveEdit}>
            <PopupField
              label={copy.connectionName}
              value={editName}
              maxLength={120}
              onChange={(event) => setEditName(event.target.value)}
              required
              disabled={isSaving}
            />
            <label className="popup-field">
              <span className="popup-field__label">{copy.authModeLabel}</span>
              <select
                className="popup-field__input"
                value={editAuthMode}
                onChange={(event) => setEditAuthMode(event.target.value as MCPAuthMode)}
                disabled={isSaving}
              >
                <option value="subscription">{copy.authModeSubscription}</option>
                <option value="api">{copy.authModeApiKey}</option>
              </select>
            </label>
            <label className="popup-field">
              <span className="popup-field__label">{copy.maxHistoryMessages}</span>
              <PresetNumberControl
                ariaLabel={copy.maxHistoryMessages}
                customLabel={strings.chats?.details?.custom ?? "Custom"}
                presets={[10, 25, 50, 100, 200, 500]}
                inputClassName="popup-field__input"
                min={1}
                max={500}
                value={editHistory}
                disabled={isSaving}
                onValueChange={(value) => setEditHistory(Number(value) || 50)}
              />
            </label>
            <fieldset className="mcp-tag-fieldset">
              <legend>{copy.chatScope}</legend>
              <div className="mcp-tag-list">
                {chats.map((chat) => (
                  <label key={chat.id} className={`mcp-tag${editChatIds.includes(chat.id) ? " is-selected" : ""}`}>
                    <input
                      type="checkbox"
                      checked={editChatIds.includes(chat.id)}
                      onChange={() => toggleEditChat(chat.id)}
                      disabled={isSaving}
                    />
                    <ChatTypeIcon type={chat.type} />
                    <strong>{chatLabel(chat, chatTypeLabels, copy.directChatFallback)}</strong>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="mcp-tag-fieldset">
              <legend>{copy.permissions}</legend>
              <div className="mcp-tag-list">
                {MCP_PERMISSION_KEYS.map((key) => (
                  <label key={key} className={`mcp-tag${editPermissions[key] ? " is-selected" : ""}`}>
                    <input
                      type="checkbox"
                      checked={editPermissions[key]}
                      onChange={() => toggleEditPermission(key)}
                      disabled={isSaving}
                    />
                    <strong>{permissionLabels[key]}</strong>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="public-access-actions">
              <PopupButton type="submit" variant="primary" disabled={isSaving || !editName.trim()}>
                {isSaving ? copy.saving : copy.saveSettings}
              </PopupButton>
              <PopupButton type="button" variant="secondary" disabled={isSaving} onClick={() => setEditing(null)}>
                {copy.cancel}
              </PopupButton>
            </div>
          </form>
        </PopupDialog>
      )}
    </section>
  );
}
