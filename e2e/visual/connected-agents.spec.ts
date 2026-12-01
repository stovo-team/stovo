import { expect, test, ready } from "./fixtures";
import { screenshot, shellScenarios } from "./scenarios";

for (const scenario of shellScenarios) {
  test(`Connected Agents create and onboarding ${scenario.id} ${scenario.viewport.width}px ${scenario.theme} ${scenario.locale}`, async ({ page }, info) => {
    await page.setViewportSize(scenario.viewport);
    await page.emulateMedia({ colorScheme: scenario.theme });
    await page.addInitScript(({ theme, locale }) => {
      localStorage.setItem("familyMessenger.appearance", JSON.stringify({ themeMode: theme }));
      localStorage.setItem("familyMessenger.devicePreferences", JSON.stringify({ language: locale }));
    }, { theme: scenario.theme, locale: scenario.locale });

    await page.route("**/api/admin/mcp-connectors", async (route) => {
      if (route.request().method() === "GET") {
        await route.fulfill({ json: [] });
        return;
      }
      await route.fulfill({ json: {
        connector: {
          id: "visual-connected-agent", name: "Researcher", actorUserId: "local-agent", enabled: true,
          revoked: false, createdBy: "local-owner", createdAt: "2026-10-19T06:00:00Z", lastUsedAt: null,
          maxHistoryMessages: 50, permissions: {}, provider: "codex", alias: "researcher",
          authMode: "subscription", allowedChatIds: ["chat-planning-team"],
        },
        token: "visual-private-token", mcpUrl: "https://messenger.example/api/mcp/visual-connected-agent",
        setupPrompt: "Connect your coding agent to Stovo Messenger as @researcher.\n1. Add a Streamable HTTP MCP server named stovo-messenger.\nMCP URL: https://messenger.example/api/mcp/visual-connected-agent\nAuthorization: Bearer visual-private-token\nDo not add an env field or configure a local stdio command.\n\n2. Add a separate Streamable HTTP MCP server named insight.\nMCP URL: https://messenger.example/api/v2/intelligence/mcp\nComplete Insight's OAuth sign-in if prompted. Do not reuse the Messenger bearer token for Insight.\n\nTo verify the connection, call stovo_connection_status once and report whether it is ready. Do not list chats, read history, send messages, or perform any other verification or action.",
        cliCommand: "codex mcp add stovo-messenger", claudeCommand: "codex mcp add stovo-messenger",
      } });
    });

    await page.goto("/app/admin/mcp");
    await ready(page);

    const pageTitle = scenario.locale === "ru" ? "Подключённые агенты" : "Connected Agents";
    const nicknameLabel = scenario.locale === "ru" ? "Псевдоним агента" : "Agent nickname";
    const insightLabel = scenario.locale === "ru" ? "Добавить Stovo Insight в настройку" : "Include Stovo Insight in setup";
    const selectedChats = page.locator(".mcp-tag-fieldset input[type='checkbox']:checked");

    await expect(page.getByRole("heading", { level: 1, name: pageTitle })).toBeVisible();
    await expect(page.getByLabel(nicknameLabel)).toBeVisible();
    await expect(page.locator(".mcp-provider-choice")).toHaveCount(0);
    await expect(page.locator(".mcp-provider-tab")).toHaveCount(0);
    await expect(page.getByText(insightLabel)).toBeVisible();
    await expect(selectedChats).toHaveCount(0);
    await expect(page.getByRole("button", { name: scenario.locale === "ru" ? "Создать подключение" : "Create connection" })).toBeDisabled();
    await screenshot(page, info, { ...scenario, id: `CA-create-${scenario.id}` });

    await page.getByLabel(nicknameLabel).fill("Researcher");
    await page.locator(".mcp-tag").filter({ hasText: "Planning Team" }).locator("input").check();
    await page.getByRole("button", { name: scenario.locale === "ru" ? "Создать подключение" : "Create connection" }).click();

    await expect(page.getByText(scenario.locale === "ru" ? "Настройка: Researcher" : "Set up Researcher")).toBeVisible();
    await expect(page.locator(".mcp-secret-card .mcp-setup-prompt")).toHaveCount(1);
    await expect(page.locator(".mcp-secret-card .mcp-setup-prompt")).toHaveValue(/Connect your coding agent/);
    await expect(page.locator(".mcp-secret-card .mcp-setup-prompt")).toHaveValue(/call stovo_connection_status once/);
    await expect(page.locator(".mcp-secret-card .mcp-setup-prompt")).toHaveValue(/Do not reuse the Messenger bearer token for Insight/);
    await expect(page.locator(".mcp-secret-card .mcp-setup-prompt")).not.toHaveValue(/claude mcp add|codex mcp add|stovo_list_chats/i);
    await expect(page.locator(".mcp-setup-steps")).toContainText("coding agent's MCP settings");
    await expect(page.locator(".mcp-setup-steps")).toContainText("Streamable HTTP");
    await expect(page.locator(".mcp-setup-steps")).toContainText(scenario.locale === "ru" ? "не добавляйте env" : "do not add env");
    await expect(page.getByText(scenario.locale === "ru" ? "ШАГ 3 ИЗ 3" : "STEP 3 OF 3")).toHaveCount(0);
    await expect(page.getByRole("button", { name: scenario.locale === "ru" ? "Готово" : "Done", exact: true })).toBeVisible();
    await screenshot(page, info, { ...scenario, id: `CA-onboarding-${scenario.id}` });
  });
}

test("Codex setup screenshot", async ({ page }, info) => {
  const scenario = { id: "Codex-setup", viewport: { width: 1440, height: 900 }, theme: "light" as const, locale: "en" as const };
  await page.setViewportSize(scenario.viewport);
  await page.emulateMedia({ colorScheme: scenario.theme });
  await page.addInitScript(() => {
    localStorage.setItem("familyMessenger.appearance", JSON.stringify({ themeMode: "light" }));
    localStorage.setItem("familyMessenger.devicePreferences", JSON.stringify({ language: "en" }));
  });
  await page.goto("/app/admin/mcp");
  await ready(page);
  await page.getByLabel("Agent nickname").fill("Researcher");
  await page.locator(".mcp-tag").filter({ hasText: "Planning Team" }).locator("input").check();
  await page.getByRole("button", { name: "Create connection" }).click();
  await expect(page.locator(".mcp-secret-card .mcp-setup-prompt").first()).toBeVisible();
  await screenshot(page, info, scenario);
});

