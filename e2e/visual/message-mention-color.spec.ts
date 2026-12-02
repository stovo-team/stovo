import { expect, test } from '@playwright/test';

for (const theme of ['dark', 'light'] as const) {
  test(`message mentions use the theme text color in ${theme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.addInitScript((mode) => {
      localStorage.setItem('familyMessenger.appearance', JSON.stringify({ themeMode: mode }));
      localStorage.setItem('familyMessenger.devicePreferences', JSON.stringify({ language: 'en' }));
    }, theme);
    await page.goto('/app/chats/chat-planning-team');
    await expect(page.getByText('Kickoff notes are ready for review.').first()).toBeVisible();
    const composer = page.locator('textarea');
    await composer.fill('@codex hi');
    await composer.press('Enter');
    const mention = page.locator('.message-mention').filter({ hasText: '@codex' });
    await expect(mention).toBeVisible();
    await page.waitForTimeout(1000);
    await expect(mention).toHaveCSS('color', theme === 'dark' ? 'rgb(255, 255, 255)' : 'rgb(17, 24, 39)');
  });
}
