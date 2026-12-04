import { expect, ready, test } from "./fixtures";
import { screenshot } from "./scenarios";

const viewports = [
  { id: "SI-desktop", width: 1440, height: 900 },
  { id: "SI-mobile", width: 390, height: 844 },
];

for (const viewport of viewports) {
  test(`Stovo Insight unconnected Space ${viewport.id}`, async ({ page }, info) => {
    const scenario = {
      id: viewport.id,
      viewport: { width: viewport.width, height: viewport.height },
      theme: "light" as const,
      locale: "ru" as const,
      state: "not-connected",
    };

    await page.setViewportSize(scenario.viewport);
    await page.emulateMedia({ colorScheme: scenario.theme });
    await page.addInitScript(({ theme, locale }) => {
      localStorage.setItem("familyMessenger.appearance", JSON.stringify({ themeMode: theme }));
      localStorage.setItem("familyMessenger.devicePreferences", JSON.stringify({ language: locale }));
    }, { theme: scenario.theme, locale: scenario.locale });
    await page.goto("/app/admin/insight?mockUser=user-stovo-demo");
    await ready(page);

    await expect(page.getByRole("heading", { level: 1, name: "Stovo Insight" })).toBeVisible();
    await expect(page.getByText("Подключение базы знаний", { exact: true })).toBeVisible();
    await expect(page.getByText("Не подключено", { exact: true })).toBeVisible();
    await expect(page.getByText("Синхронизация сообщений")).toBeVisible();
    await expect(page.getByRole("link", { name: "Подключить Space" })).toBeVisible();
    await screenshot(page, info, scenario);
  });
}
