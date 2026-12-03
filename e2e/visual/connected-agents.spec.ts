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
        cliCommand: "", claudeCommand: "",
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
    await expect(page.locator(".mcp-local-codex-admin-section")).toHaveCount(0);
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
    await expect(page.locator(".mcp-secret-card .mcp-setup-prompt")).toHaveValue(/call stovo_connection_status exactly once/);
    await expect(page.locator(".mcp-secret-card .mcp-setup-prompt")).toHaveValue(/Do not reuse the Messenger bearer token for Insight/);
    await expect(page.locator(".mcp-secret-card .mcp-setup-prompt")).not.toHaveValue(/claude mcp add|codex mcp add|stovo_list_chats/i);
    await page.locator(".mcp-wizard-details summary").click();
    await expect(page.locator(".mcp-setup-steps")).toContainText(scenario.locale === "ru" ? "настройки MCP" : "MCP settings");
    await expect(page.locator(".mcp-setup-steps")).toContainText("Streamable HTTP");
    await expect(page.locator(".mcp-setup-steps")).toContainText(scenario.locale === "ru" ? "локальный мост" : "local bridge");
    await expect(page.locator(".mcp-setup-steps")).toContainText(scenario.locale === "ru" ? "не добавляйте env" : "do not add env");
    await expect(page.locator(".mcp-wizard-step-tab")).toHaveCount(4);
    await page.locator(".mcp-wizard-step-tab").nth(2).click();
    await expect(page.locator(".mcp-onboarding-step")).toContainText("Local Codex Bridge");
    await expect(page.locator(".mcp-onboarding-step")).toContainText("npm start -- ./config.json");
    const bridgePrompt = page.locator(".mcp-onboarding-step textarea");
    await expect(bridgePrompt).toHaveValue(/@researcher/);
    await expect(bridgePrompt).toHaveValue(/verify it remains running/);
    const copyBridgePrompt = page.getByRole("button", { name: scenario.locale === "ru" ? "Скопировать запрос настройки моста" : "Copy bridge setup prompt" });
    await expect(copyBridgePrompt).toBeVisible();
    await page.evaluate(() => {
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text: string) => { (window as unknown as { copiedBridgePrompt: string }).copiedBridgePrompt = text; } } });
    });
    await copyBridgePrompt.click();
    expect(await page.evaluate(() => (window as unknown as { copiedBridgePrompt: string }).copiedBridgePrompt)).toBe(await bridgePrompt.inputValue());
    await expect(page.locator(".mcp-onboarding-step")).toContainText("git clone --branch ao/stovo-mcp-setup/messenger-only-bridge");
    await expect(page.getByRole("button", { name: scenario.locale === "ru" ? "Скопировать команду клонирования" : "Copy clone command" })).toBeVisible();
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

test("Connected Agents settings dialog has an opaque surface", async ({ page }, info) => {
  const scenario = { id: "Connected-agents-settings-background", viewport: { width: 1040, height: 926 }, theme: "dark" as const, locale: "en" as const };
  await page.setViewportSize(scenario.viewport);
  await page.emulateMedia({ colorScheme: scenario.theme });
  await page.addInitScript(() => {
    localStorage.setItem("familyMessenger.appearance", JSON.stringify({ themeMode: "dark" }));
    localStorage.setItem("familyMessenger.devicePreferences", JSON.stringify({ language: "en" }));
  });
  await page.goto("/app/admin/mcp");
  await ready(page);
  await page.getByLabel("Agent nickname").fill("codex");
  await page.locator(".mcp-tag").filter({ hasText: "Planning Team" }).locator("input").check();
  await page.getByRole("button", { name: "Create connection" }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  const settingsButton = page.getByRole("button", { name: /Configure connection/i });
  const buttonStyle = () => settingsButton.evaluate((element) => {
    const style = getComputedStyle(element);
    return [style.backgroundColor, style.borderColor, style.color];
  });
  await page.mouse.move(0, 0);
  const restingStyle = await buttonStyle();
  await settingsButton.hover();
  await expect.poll(buttonStyle).toEqual(restingStyle);
  await settingsButton.click();

  const dialog = page.getByRole("dialog", { name: "Configure codex" });
  await expect(dialog).toBeVisible();
  await expect.poll(() => dialog.evaluate((element) => getComputedStyle(element).padding)).toBe("24px");
  await expect.poll(() => dialog.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe("rgb(28, 28, 30)");
  await screenshot(page, info, scenario);
});

test("Connected Agents chat-type icons appear on chat rows, not group headings", async ({ page }, info) => {
  const scenario = { id: "Connected-agents-group-icons", viewport: { width: 1040, height: 926 }, theme: "dark" as const, locale: "en" as const };
  await page.setViewportSize(scenario.viewport);
  await page.emulateMedia({ colorScheme: scenario.theme });
  await page.addInitScript(() => {
    localStorage.setItem("familyMessenger.appearance", JSON.stringify({ themeMode: "dark" }));
    localStorage.setItem("familyMessenger.devicePreferences", JSON.stringify({ language: "en" }));
  });
  await page.goto("/app/admin/mcp");
  await ready(page);

  const group = page.locator(".mcp-option-group").filter({
    has: page.locator(".mcp-option-group-title", { hasText: /^Groups$/ }),
  });
  await expect(group.locator(".mcp-tag").filter({ hasText: "Planning Team" })).toBeVisible();
  await screenshot(page, info, scenario);
  await expect(group.locator(".mcp-option-group-title svg")).toHaveCount(0);
  await expect(group.locator(".mcp-tag svg")).toHaveCount(1);
});

test("revoked Connected Agents can be permanently removed from history", async ({ page }, info) => {
  const scenario = { id: "Connected-agents-revoked-delete", viewport: { width: 1040, height: 926 }, theme: "dark" as const, locale: "en" as const };
  const confirmations: string[] = [];
  await page.setViewportSize(scenario.viewport);
  await page.emulateMedia({ colorScheme: scenario.theme });
  await page.addInitScript(() => {
    localStorage.setItem("familyMessenger.appearance", JSON.stringify({ themeMode: "dark" }));
    localStorage.setItem("familyMessenger.devicePreferences", JSON.stringify({ language: "en" }));
  });
  page.on("dialog", (dialog) => {
    confirmations.push(dialog.message());
    void dialog.accept();
  });

  await page.goto("/app/admin/mcp");
  await ready(page);
  await page.getByLabel("Agent nickname").fill("Revoked Codex");
  await page.locator(".mcp-tag").filter({ hasText: "Planning Team" }).locator("input").check();
  await page.getByRole("button", { name: "Create connection" }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();

  const revokedCard = page.locator(".mcp-connector-card").filter({ hasText: "Revoked Codex" });
  await expect(revokedCard).toBeVisible();
  await expect(revokedCard.getByRole("button", { name: "Delete from history" })).toHaveCount(0);
  await revokedCard.getByRole("button", { name: "Revoke" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Revoke" }).click();
  await expect(revokedCard.getByText("Revoked", { exact: true })).toBeVisible();
  const deleteButton = revokedCard.getByRole("button", { name: "Delete from history" });
  await expect(deleteButton).toBeVisible();
  await revokedCard.scrollIntoViewIfNeeded();
  await deleteButton.hover();
  await screenshot(page, info, scenario);
  await info.attach("revoked-connection-with-delete-control", {
    body: await revokedCard.screenshot({ animations: "disabled" }),
    contentType: "image/png",
  });
  await expect(revokedCard).toBeVisible();
  await deleteButton.click();

  await expect(revokedCard).toHaveCount(0);
  expect(confirmations).toEqual([]);
});

