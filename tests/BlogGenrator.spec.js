// import { test } from '@playwright/test'
// import { login, openGenerateFeed } from './helpers/blog.js'


// test.skip('Login in the portal', async ({ page }) => {
//     test.setTimeout(180000);
//     // await page.goto('https://qa-growth-services2.whitecoats.com/login');
//     // await page.getByRole('link', { name: ' Sign in with organization' }).click();
//     await login(page)
//     await openGenerateFeed(page)

//     await page.getByRole('combobox', { name: 'Select Specialty' }).click();
//     await page.getByRole('combobox', { name: 'Search' }).fill('de');
//     //bs-select-3-15
//     await page.locator('#bs-select-3-8').click();
//     await page.locator('#focus-area-select').selectOption({ index: 3 });
//     // await page.locator('#bs-select-4-2').click();
//     await page.getByRole('combobox', { name: 'Select Topic' }).click();
//     await page.locator('#bs-select-5-1').click();
//     await page.getByRole('button', { name: ' Generate Blog in "English"' }).click();
//     // await page.locator('.form-control.form-control-sm').first().selectOption('Health Check');
//     // await page.locator('#cta-panel-0').getByRole('textbox', { name: 'E.g. Encourage booking a' }).fill('sample work');
//     // await page.locator('#cta-panel-0').getByRole('button', { name: 'Generate CTA' }).click();

//     // Wait for the generated blog instead of a fixed 70s sleep
//     await page.getByRole('button', { name: ' Save this Version' }).first().waitFor({
//         state: 'visible',
//         timeout: 150000
//     });
//     await page.getByRole('button', { name: ' Save this Version' }).first().click();
// });
