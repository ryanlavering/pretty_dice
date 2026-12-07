// Issue #2: help is served from inside the app; F1 opens it (also while typing in the roll box), Esc closes it.
import { test, expect } from './helpers/app.mjs';
test('@quick F1 opens the in-app help, a tab switches topic, Esc closes it', async ({ app }) => {
  await app.open(); await app.nav.toPlay();
  await expect(app.page.locator('#help')).toHaveCount(0);
  await app.page.focus('#rollbox'); await app.page.keyboard.press('F1');
  await expect(app.page.locator('#help')).toBeVisible();
  await expect(app.page.locator('#help .hlp-body')).toContainText('kh keeps the highest');
  await app.page.click('#help .hlp-nav button[data-id="faces"]');
  await expect(app.page.locator('#help .hlp-body')).toContainText('Memes');
  await app.page.keyboard.press('Escape');
  await expect(app.page.locator('#help')).toBeHidden();
  await app.page.keyboard.press('F1'); await expect(app.page.locator('#help')).toBeVisible();
  await app.page.keyboard.press('F1'); await expect(app.page.locator('#help')).toBeHidden();
});
test('@quick the utilities menu has a Help item', async ({ app }) => {
  await app.open(); await app.page.evaluate(() => document.getElementById('helpbtn').click());
  await expect(app.page.locator('#help')).toBeVisible();
});
