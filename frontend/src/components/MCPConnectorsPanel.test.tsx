import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../i18n/LanguageContext", async () => {
  const { getAppStrings } = await import("../config/strings");
  return { useStrings: () => getAppStrings("ru") };
});
vi.mock("../api/mcpConnectors", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/mcpConnectors")>();
  return {
    ...actual,
    listMCPConnectors: vi.fn().mockResolvedValue([]),
    createMCPConnector: vi.fn(),
    revokeMCPConnector: vi.fn(),
    deleteMCPConnector: vi.fn().mockResolvedValue(undefined),
  };
});
vi.mock("../api/chats", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/chats")>();
  return {
    ...actual,
    createGroupChat: vi.fn(),
    getChat: vi.fn().mockRejectedValue(new Error("chat unavailable in this test")),
    updateChat: vi.fn(),
    updateChatPreferences: vi.fn(),
  };
});

import MCPConnectorsPanel, { buildUnifiedSetupPrompt } from "./MCPConnectorsPanel";
import { createMCPConnector, deleteMCPConnector, listMCPConnectors, mcpProviderLabel, revokeMCPConnector } from "../api/mcpConnectors";
import { createGroupChat, getChat, updateChat, updateChatPreferences } from "../api/chats";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("MCPConnectorsPanel Russian localization and setup prompt", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
  });

  it("deletes a revoked connection immediately without confirmation", async () => {
    vi.mocked(listMCPConnectors).mockResolvedValueOnce([{
      id: "old-connection", name: "Old agent", actorUserId: "agent-user", enabled: false, revoked: true,
      createdBy: "owner", createdAt: "2026-11-18T00:00:00Z", lastUsedAt: null, maxHistoryMessages: 50,
      permissions: { "chats.list": true, "messages.read": true, "messages.search": true, "messages.send": true, "messages.edit": true, "messages.delete": true, "messages.react": true, "messages.forward": true, "messages.pin": true, "messages.unpin": true, "files.list": true, "files.download": true },
      provider: "codex", alias: "old-agent", authMode: "subscription", allowedChatIds: [],
    }]);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    await act(async () => root.render(<MCPConnectorsPanel accessToken="test-token" authRequest={async <T,>() => [] as T} spaceName="Дом" onError={vi.fn()} onNotice={vi.fn()} />));
    await act(async () => container.querySelector<HTMLButtonElement>(".mcp-revoked-delete-button")!.click());
    expect(confirm).not.toHaveBeenCalled();
    expect(deleteMCPConnector).toHaveBeenCalledWith("test-token", "old-connection");
    expect(container.textContent).not.toContain("Old agent");
  });

  it("confirms revocation in the app and allows cancellation", async () => {
    const connector = {
      id: "connector-one", name: "Researcher", actorUserId: "agent-user", enabled: true, revoked: false,
      createdBy: "owner", createdAt: "2026-11-18T00:00:00Z", lastUsedAt: null, maxHistoryMessages: 50,
      permissions: { "chats.list": true, "messages.read": true, "messages.search": true, "messages.send": true, "messages.edit": true, "messages.delete": true, "messages.react": true, "messages.forward": true, "messages.pin": true, "messages.unpin": true, "files.list": true, "files.download": true },
      provider: "codex" as const, alias: "researcher", authMode: "subscription" as const, allowedChatIds: [],
    };
    vi.mocked(listMCPConnectors).mockResolvedValueOnce([connector]);
    vi.mocked(revokeMCPConnector).mockResolvedValueOnce({ ...connector, revoked: true });
    const confirm = vi.spyOn(window, "confirm");
    await act(async () => root.render(<MCPConnectorsPanel accessToken="test-token" authRequest={async <T,>() => [] as T} spaceName="Дом" onError={vi.fn()} onNotice={vi.fn()} />));
    const revokeButton = Array.from(container.querySelectorAll<HTMLButtonElement>("button")).find((button) => button.textContent?.trim() === "Отозвать")!;
    await act(async () => revokeButton.click());
    let dialog = document.querySelector<HTMLElement>('[role="alertdialog"]')!;
    expect(dialog.textContent).toContain("Researcher");
    expect(revokeMCPConnector).not.toHaveBeenCalled();
    await act(async () => Array.from(dialog.querySelectorAll("button")).find((button) => button.textContent?.trim() === "Отмена")!.click());
    expect(document.querySelector('[role="alertdialog"]')).toBeNull();
    await act(async () => revokeButton.click());
    dialog = document.querySelector<HTMLElement>('[role="alertdialog"]')!;
    await act(async () => Array.from(dialog.querySelectorAll("button")).find((button) => button.textContent?.trim() === "Отозвать")!.click());
    expect(revokeMCPConnector).toHaveBeenCalledWith("test-token", "connector-one");
    expect(confirm).not.toHaveBeenCalled();
    confirm.mockRestore();
  });

  it("translates connection setup, scopes, insight search toggle, and empty states", async () => {
    await act(async () => {
      root.render(<MCPConnectorsPanel
        accessToken="test-token"
        authRequest={async <T,>() => [] as T}
        spaceName="Дом"
        onError={vi.fn()}
        onNotice={vi.fn()}
      />);
    });

    expect(container.textContent).toContain("Создать подключение агента");
    expect(container.textContent).toContain("Псевдоним агента");
    expect(container.textContent).toContain("Доступ к чатам в этом Space");
    expect(container.textContent).toContain("Добавить ledge9 в настройку");
    expect(container.textContent).not.toContain("Разрешения ledge9");
    expect(container.textContent).not.toContain("Права (изначально выключены)");
    expect(container.textContent).toContain("Существующие подключения");
    expect(container.textContent).toContain("Пока нет подключений.");
    expect(container.textContent).not.toContain("Create agent connection");
    expect(container.textContent).not.toContain("Existing connections");
  });

  it("shows agent identity, provider choice, chat scope, and Insight toggle checked by default", async () => {
    await act(async () => {
      root.render(<MCPConnectorsPanel
        accessToken="test-token"
        authRequest={async <T,>(endpoint: string) => (endpoint === "/api/chats" ? [{
          id: "chat-one", title: "Project room", type: "channel", members: [],
        }] : []) as T}
        spaceName="Дом"
        onError={vi.fn()}
        onNotice={vi.fn()}
      />);
    });

    expect(container.textContent).toContain("Псевдоним агента");
    expect(container.textContent).not.toContain("Провайдер агента");
    expect(container.querySelector(".mcp-provider-choice")).toBeNull();
    expect(container.querySelectorAll(".mcp-provider-tab")).toHaveLength(0);
    expect(container.querySelectorAll(".mcp-provider-mark")).toHaveLength(0);

    const chatChoice = Array.from(container.querySelectorAll<HTMLInputElement>("input[type='checkbox']"))
      .find((input) => input.parentElement?.textContent?.includes("Project room"));
    const insightToggle = Array.from(container.querySelectorAll<HTMLInputElement>(".mcp-toggle-card input[type='checkbox']"))[0];

    expect(chatChoice?.checked).toBe(false);
    expect(insightToggle?.checked).toBe(true);

    const nicknameInput = Array.from(container.querySelectorAll<HTMLInputElement>("input"))
      .find((input) => input.closest("label")?.textContent?.includes("Псевдоним агента"));
    expect(nicknameInput).toBeTruthy();
    await act(async () => {
      if (!nicknameInput) return;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(nicknameInput, "Researcher");
      nicknameInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(container.textContent).toContain("@researcher");
  });

  it("submits selected scope and shows a provider-neutral setup prompt", async () => {
    vi.mocked(createMCPConnector).mockResolvedValueOnce({
      connector: {
        id: "connector-one", name: "Researcher", actorUserId: "agent-user", enabled: true, revoked: false,
        createdBy: "owner", createdAt: "2026-11-18T00:00:00Z", lastUsedAt: null, maxHistoryMessages: 50,
        permissions: { "chats.list": true, "messages.read": true, "messages.search": true, "messages.send": true, "messages.edit": true, "messages.delete": true, "messages.react": true, "messages.forward": true, "messages.pin": true, "messages.unpin": true, "files.list": true, "files.download": true },
        provider: "codex", alias: "researcher", authMode: "subscription", allowedChatIds: ["chat-one"],
      },
      token: "private-token", mcpUrl: "https://messenger.example/mcp",
      setupPrompt: "Setup prompt", cliCommand: "stovo-connector", claudeCommand: "stovo-connector",
    });

    await act(async () => {
      root.render(<MCPConnectorsPanel
        accessToken="test-token"
        authRequest={async <T,>(endpoint: string) => (endpoint === "/api/chats" ? [{
          id: "chat-one", title: "Project room", type: "channel", members: [],
        }] : []) as T}
        spaceName="Дом"
        onError={vi.fn()}
        onNotice={vi.fn()}
      />);
    });

    const nicknameInput = Array.from(container.querySelectorAll<HTMLInputElement>("input"))
      .find((input) => input.closest("label")?.textContent?.includes("Псевдоним агента"));
    const chatChoice = Array.from(container.querySelectorAll<HTMLInputElement>("input[type='checkbox']"))
      .find((input) => input.parentElement?.textContent?.includes("Project room"));

    await act(async () => {
      if (nicknameInput) {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(nicknameInput, "Researcher");
        nicknameInput.dispatchEvent(new Event("input", { bubbles: true }));
      }
      chatChoice?.click();
    });

    await act(async () => {
      container.querySelector("form")?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    expect(createMCPConnector).toHaveBeenCalledWith("test-token", expect.objectContaining({
      name: "Researcher", alias: "researcher", allowedChatIds: ["chat-one"],
    }));

    expect(container.querySelectorAll(".mcp-setup-prompt")).toHaveLength(1);
    expect(container.querySelector(".mcp-status-followup")?.textContent).toContain("stovo_connection_status");
    expect(container.querySelector(".mcp-status-followup")?.textContent).toContain("локальный мост");
    const promptValue = container.querySelector<HTMLTextAreaElement>(".mcp-setup-prompt")?.value ?? "";
    expect(promptValue).toContain("Connect Codex to Stovo Messenger as @researcher.");
    expect(promptValue).toContain("[mcp_servers.stovo-messenger]");
    expect(promptValue).toContain('url = "https://messenger.example/mcp"');
    expect(promptValue).toContain('Authorization = "Bearer private-token"');
    expect(promptValue).not.toContain("Insight");
    expect(promptValue).toContain("Incoming @researcher messages require the Local Codex Bridge");
    expect(promptValue).toContain("call stovo_connection_status exactly once");
    expect(promptValue).toContain("Do not list chats, read history, or send messages");
    expect(promptValue).not.toMatch(/claude mcp add|codex mcp add|stovo_list_chats/i);

    expect(container.textContent).toContain("Конфигурация MCP Stovo Messenger");
    expect(container.textContent).toContain("Команда Insight MCP");

    expect(container.querySelector("form")).toBeNull();
    expect(container.querySelector(".mcp-connector-list")).toBeNull();

    const doneButton = Array.from(container.querySelectorAll<HTMLButtonElement>(".public-access-actions button"))
      .find((button) => button.textContent?.trim() === "Готово");
    expect(doneButton).toBeTruthy();

    expect(container.textContent).toContain("ШАГ 1 ИЗ 4");
    const nextButton = () => Array.from(container.querySelectorAll<HTMLButtonElement>(".public-access-actions button"))
      .find((button) => button.textContent?.trim() === "Далее");
    const backButton = () => Array.from(container.querySelectorAll<HTMLButtonElement>(".public-access-actions button"))
      .find((button) => button.textContent?.trim() === "Назад");

    expect(nextButton()).toBeTruthy();
    expect(backButton()).toBeUndefined();

    await act(async () => nextButton()!.click());
    expect(container.textContent).toContain("ШАГ 2 ИЗ 4");
    expect(container.textContent).toContain("Call stovo_connection_status and report whether Stovo Messenger is ready.");
    expect(backButton()).toBeTruthy();

    await act(async () => nextButton()!.click());
    expect(container.textContent).toContain("ШАГ 3 ИЗ 4");
    const setupCommand = "git clone --depth 1 --single-branch https://github.com/stovo-team/stovo-connector.git stovo-connector && cd stovo-connector && node bin/stovo-connector.mjs setup";
    expect(container.textContent).toContain(setupCommand);
    expect(container.querySelectorAll(".mcp-onboarding-step .mcp-copy-field")).toHaveLength(1);
    expect(container.querySelector(".mcp-onboarding-step textarea")).toBeNull();
    expect(container.textContent).not.toContain("npm start -- ./config.json");
    expect(container.textContent).not.toMatch(/config\.example\.json|tokenFile|approverIds/);

    await act(async () => nextButton()!.click());
    expect(container.textContent).toContain("ШАГ 4 ИЗ 4");
    expect(container.textContent).toContain("@researcher");
    expect(nextButton()).toBeUndefined();

    await act(async () => backButton()!.click());
    expect(container.textContent).toContain("ШАГ 3 ИЗ 4");
  });

  it("creates a pinned one-agent chat and opens that chat from Ledge9", async () => {
    vi.mocked(createGroupChat).mockResolvedValueOnce({ id: "agent-chat-1" } as never);
    vi.mocked(updateChat).mockResolvedValueOnce({ id: "agent-chat-1", avatarMode: "symbol", avatarSymbolId: "rocket", avatarColorId: "teal" } as never);
    vi.mocked(updateChatPreferences).mockResolvedValueOnce({ id: "agent-chat-1" } as never);
    vi.mocked(createMCPConnector).mockResolvedValueOnce({
      connector: {
        id: "connector-agent", name: "Researcher", actorUserId: "agent-user", enabled: true, revoked: false,
        createdBy: "owner", createdAt: "2026-11-18T00:00:00Z", lastUsedAt: null, maxHistoryMessages: 50,
        permissions: { "chats.list": true, "messages.read": true, "messages.search": true, "messages.send": true, "messages.edit": true, "messages.delete": true, "messages.react": true, "messages.forward": true, "messages.pin": true, "messages.unpin": true, "files.list": true, "files.download": true },
        provider: "codex", alias: "researcher", authMode: "subscription", allowedChatIds: ["agent-chat-1"],
      },
      token: "private-token", mcpUrl: "https://messenger.example/mcp",
      setupPrompt: "Setup prompt", cliCommand: "stovo-connector", claudeCommand: "stovo-connector",
    });
    const onOpenAgentChat = vi.fn();

    await act(async () => root.render(<MCPConnectorsPanel
      accessToken="test-token"
      authRequest={async <T,>() => [] as T}
      spaceName="Дом"
      createDedicatedAgentChat={true}
      onOpenAgentChat={onOpenAgentChat}
      onError={vi.fn()}
      onNotice={vi.fn()}
    />));

    expect(container.querySelector(".mcp-tag-fieldset")).toBeNull();
    const nicknameInput = Array.from(container.querySelectorAll<HTMLInputElement>("input"))
      .find((input) => input.closest("label")?.textContent?.includes("Псевдоним агента"));
    await act(async () => {
      if (!nicknameInput) return;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(nicknameInput, "Researcher");
      nicknameInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => container.querySelector("form")?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));

    expect(createGroupChat).toHaveBeenCalledWith("test-token", { title: "Researcher", memberIds: [] });
    expect(updateChat).toHaveBeenCalledWith("test-token", "agent-chat-1", expect.objectContaining({
      avatarMode: "symbol",
      avatarSymbolId: expect.any(String),
      avatarColorId: expect.any(String),
    }));
    expect(createMCPConnector).toHaveBeenCalledWith("test-token", expect.objectContaining({ allowedChatIds: ["agent-chat-1"] }));
    expect(updateChatPreferences).toHaveBeenCalledWith("test-token", "agent-chat-1", { isPinned: true });
    await act(async () => {
      Array.from(container.querySelectorAll<HTMLButtonElement>("button"))
        .find((button) => button.textContent?.trim() === "Готово")?.click();
    });
    expect(container.querySelector(".mcp-connector-avatar")?.getAttribute("data-avatar-color")).toBe("teal");
    expect(container.querySelector(".mcp-connector-avatar .entity-avatar__symbol")?.getAttribute("class")).toContain("lucide-rocket");
    await act(async () => container.querySelector<HTMLButtonElement>(".mcp-agent-open-chat")?.click());
    expect(onOpenAgentChat).toHaveBeenCalledWith("agent-chat-1");
  });

  it("keeps one visible agent action and places the rest in an SVG overflow menu", async () => {
    const connector = {
      id: "connector-overflow", name: "Writer", actorUserId: "agent-user", enabled: true, revoked: false,
      createdBy: "owner", createdAt: "2026-11-18T00:00:00Z", lastUsedAt: null, maxHistoryMessages: 50,
      permissions: { "chats.list": true, "messages.read": true, "messages.search": true, "messages.send": true, "messages.edit": true, "messages.delete": true, "messages.react": true, "messages.forward": true, "messages.pin": true, "messages.unpin": true, "files.list": true, "files.download": true },
      provider: "codex" as const, alias: "writer", authMode: "subscription" as const, allowedChatIds: ["chat-writer"],
    };
    vi.mocked(listMCPConnectors).mockResolvedValueOnce([connector]);
    await act(async () => root.render(
      <MCPConnectorsPanel
        accessToken="test-token"
        authRequest={async <T,>() => [] as T}
        spaceName="Дом"
        createDedicatedAgentChat
        onOpenAgentChat={vi.fn()}
        onError={vi.fn()}
        onNotice={vi.fn()}
      />
    ));
    const card = container.querySelector(".mcp-connector-card")!;
    expect(card.querySelectorAll(".public-access-actions > button")).toHaveLength(1);
    const overflow = card.querySelector(".mcp-connector-overflow");
    expect(overflow).not.toBeNull();
    expect(overflow?.querySelector("summary svg")).not.toBeNull();
    expect(overflow?.querySelectorAll("button")).toHaveLength(4);
  });

  it("adds agent avatars to existing Ledge9 chats that still use the default group avatar", async () => {
    const connector = {
      id: "connector-existing", name: "Planner", actorUserId: "agent-user", enabled: true, revoked: false,
      createdBy: "owner", createdAt: "2026-11-18T00:00:00Z", lastUsedAt: null, maxHistoryMessages: 50,
      permissions: { "chats.list": true, "messages.read": true, "messages.search": true, "messages.send": true, "messages.edit": true, "messages.delete": true, "messages.react": true, "messages.forward": true, "messages.pin": true, "messages.unpin": true, "files.list": true, "files.download": true },
      provider: "codex" as const, alias: "planner", authMode: "subscription" as const, allowedChatIds: ["chat-planner"],
    };
    vi.mocked(listMCPConnectors).mockResolvedValueOnce([connector]);
    vi.mocked(getChat).mockResolvedValueOnce({ id: "chat-planner", avatarMode: undefined, avatarSymbolId: undefined, avatarColorId: undefined, chatPhoto: null } as never);
    vi.mocked(updateChat).mockResolvedValueOnce({ id: "chat-planner", avatarMode: "symbol", avatarSymbolId: "book-open", avatarColorId: "orange" } as never);
    await act(async () => root.render(
      <MCPConnectorsPanel
        accessToken="test-token"
        authRequest={async <T,>() => [] as T}
        spaceName="Дом"
        createDedicatedAgentChat
        onError={vi.fn()}
        onNotice={vi.fn()}
      />
    ));
    expect(updateChat).toHaveBeenCalledWith("test-token", "chat-planner", expect.objectContaining({
      avatarMode: "symbol",
      avatarSymbolId: expect.any(String),
      avatarColorId: expect.any(String),
    }));
    expect(container.querySelector(".mcp-connector-avatar")?.getAttribute("data-avatar-color")).toBe("orange");
    expect(container.querySelector(".mcp-connector-avatar .entity-avatar__symbol")?.getAttribute("class")).toContain("lucide-book-open");
  });

  it("gives each agent a distinct avatar color and SVG symbol", async () => {
    const connector = (id: string, name: string) => ({
      id, name, actorUserId: `agent-${id}`, enabled: true, revoked: false,
      createdBy: "owner", createdAt: "2026-11-18T00:00:00Z", lastUsedAt: null, maxHistoryMessages: 50,
      permissions: { "chats.list": true, "messages.read": true, "messages.search": true, "messages.send": true, "messages.edit": true, "messages.delete": true, "messages.react": true, "messages.forward": true, "messages.pin": true, "messages.unpin": true, "files.list": true, "files.download": true },
      provider: "codex" as const, alias: name.toLowerCase(), authMode: "subscription" as const, allowedChatIds: [`chat-${id}`],
    });
    vi.mocked(listMCPConnectors).mockResolvedValueOnce([
      connector("agent-1", "Writer"), connector("agent-2", "Planner"), connector("agent-3", "Researcher"),
    ]);
    await act(async () => root.render(
      <MCPConnectorsPanel
        accessToken="test-token"
        authRequest={async <T,>() => [] as T}
        spaceName="Дом"
        createDedicatedAgentChat
        onError={vi.fn()}
        onNotice={vi.fn()}
      />
    ));
    const avatars = [...container.querySelectorAll<HTMLElement>(".mcp-connector-avatar")];
    expect(avatars).toHaveLength(3);
    expect(new Set(avatars.map((avatar) => avatar.dataset.avatarColor)).size).toBe(3);
    const symbolClasses = avatars.map((avatar) => avatar.querySelector(".entity-avatar__symbol")?.getAttribute("class") ?? "");
    expect(new Set(symbolClasses).size).toBe(3);
    expect(symbolClasses.join(" ")).toContain("lucide-pen-line");
    expect(symbolClasses.join(" ")).toContain("lucide-calendar-days");
    expect(symbolClasses.join(" ")).toContain("lucide-search");
  });

  it("sets up the bridge for the requested alias and gives a restart verification prompt", () => {
    const { prompt } = buildUnifiedSetupPrompt({ alias: "codex", provider: "codex", mcpUrl: "https://example.com/mcp", token: "secret", allowInsightSearch: false });
    expect(prompt).toContain("node bin/stovo-connector.mjs setup");
    expect(prompt).not.toMatch(/config\.example\.json|tokenFile|botUserId|npm start/);
    expect(prompt).toContain("restart Codex");
    expect(prompt).toContain("do not try to reload or check MCP tools in this current session");
    expect(prompt).toContain("Do not call stovo_connection_status in this session");
    expect(prompt).toContain("stovo_connection_status");
    expect(prompt).toContain("validate the complete TOML");
    expect(prompt).not.toContain("Insight");
  });

  it("builds actionable Codex setup instructions and keeps the Insight command separate", () => {
    const result = buildUnifiedSetupPrompt({
      alias: "support-bot",
      provider: "Codex",
      mcpUrl: "https://example.com/s/demo/mcp",
      token: "secret-abc",
      allowInsightSearch: true,
    });

    expect(result.messengerMcpCommand).toBe('[mcp_servers.stovo-messenger]\nurl = "https://example.com/s/demo/mcp"\n\n[mcp_servers.stovo-messenger.http_headers]\nAuthorization = "Bearer secret-abc"');
    expect(result.insightCommand).toBe("codex mcp add insight --url https://intel.stovo.cc/mcp/");
    expect(result.prompt).not.toContain("Insight");
    expect(result.prompt).toContain("Local Codex Bridge to be configured for Messenger and running");
    expect(result.prompt).toContain("reads this MCP connection from the Codex config");
    expect(result.prompt).toContain("never ask for account tokens");
    expect(result.prompt).toContain("does not start a background listener");
    expect(result.prompt).toContain("Connect Codex to Stovo Messenger");
    expect(result.prompt).toContain(result.messengerMcpCommand);
    expect(result.prompt).not.toContain(result.insightCommand);
  });

  it("includes conditional local bridge setup in the generic coding-agent prompt", () => {
    const { prompt } = buildUnifiedSetupPrompt({ alias: "researcher", provider: "claude_code", mcpUrl: "https://example.com/mcp", token: "secret", allowInsightSearch: false });
    expect(prompt).toContain("If this client is Codex, set up the Local Codex Bridge");
    expect(prompt).toContain("node bin/stovo-connector.mjs setup");
    expect(prompt).toContain("@researcher");
  });

  it("keeps the optional client CLI command separate from the generic prompt", () => {
    const result = buildUnifiedSetupPrompt({
      alias: "codex",
      provider: "claude_code",
      mcpUrl: "https://example.com/s/demo/mcp",
      token: "messenger-token",
      allowInsightSearch: true,
    });

    expect(result.messengerMcpCommand).toBe('claude mcp add --transport http --scope user stovo-messenger https://example.com/s/demo/mcp --header "Authorization: Bearer messenger-token"');
    expect(result.insightCommand).toBe("claude mcp add --transport http --scope user insight https://intel.stovo.cc/mcp/");
    expect(result.prompt).toContain("Connect your coding agent");
    expect(result.prompt).not.toContain("claude mcp add");
    expect(result.prompt).toContain("If this is Codex");
    expect(result.prompt).toContain('[mcp_servers.stovo-messenger]');
    expect(result.prompt).toContain("configure it yourself");
    expect(result.prompt).toContain("Use the insight MCP server for knowledge base facts");
  });

  it("uses a generic label for the legacy Claude provider id", () => {
    expect(mcpProviderLabel("claude_code")).toBe("Coding agent");
  });
});
