import { test, expect } from '@playwright/test';
import { dataPath } from './helpers/paths.js'
import { login } from './helpers/session.js'

test('test', async ({ page }) => {
  await login(page)
  // await page.getByRole('textbox', { name: 'Username:' }).fill('deepthik@gmail.com');
  // //deepthikkk@gmail.com
  // await page.getByRole('textbox', { name: 'Password:' }).fill('Admin@123');
  // await page.getByRole('button', { name: 'Sign In' }).click();
  await page.getByRole('button', { name: 'Users' }).click();
  await page.locator('#userlist').click();
  await page.waitForTimeout(2000);

  const imagePath = dataPath('PreCAREDIAGNOSTICS.png');
  const updateFooterButtons = page.locator('[data-social-media-type="facebook"]').getByText("Update Footer");
  // await page.waitForTimeout(2000);
  const count = await updateFooterButtons.count();

  for (let i = 0; i < count; i++) {
    await updateFooterButtons.nth(i).click();
    await page.getByRole('button', { name: 'Choose File' }).setInputFiles(imagePath);
    await page.waitForTimeout(1000);
  }
});
