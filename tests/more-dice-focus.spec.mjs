import { test, expect } from './helpers/app.mjs';
// issue #4 follow-up (owner 2026-12-07): a tap on More dice must not raise the phone keyboard; Enter from the keyboard still lands in the N box (oddball-controls.spec)
test('@quick pointer open does not focus the N text box, the selected N option takes focus', async ({ app }) => {
  await app.open(); await app.nav.toPlay();
  await app.page.click('#mdbtn');
  await expect(app.page.locator('#mdpanel')).toBeVisible();
  await expect(app.page.locator('#mdn')).not.toBeFocused();
  await expect(app.page.locator('#mdnlist .mdnopt.on')).toBeFocused();
});
