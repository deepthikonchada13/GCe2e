// import { test, expect } from '@playwright/test';
// import { dataPath } from './helpers/paths.js'
// import { login, mapUserToLatestBlog } from './helpers/blog.js';

// async function openBlogsList(page) {
//     await page.goto('/blogslist')
//     await page.waitForURL(/\/blogslist(?:\/)?(?:\?.*)?$/, { timeout: 30000 })

//     const table = page.locator('#blogtable')
//     await table.waitFor({ state: 'visible', timeout: 30000 })

//     await page.getByText('Loading...', { exact: true })
//         .waitFor({ state: 'detached', timeout: 30000 })
//         .catch(() => {})

//     return table
// }

// async function getLatestBlogRow(page) {
//     const table = await openBlogsList(page)

//     const rows = table.locator('tbody tr[id^="blog-"]')
//     await rows.first().waitFor({ state: 'visible', timeout: 30000 })

//     const rowId = await rows.first().getAttribute('id')
//     if (!rowId) {
//         throw new Error('Latest blog row ID was not found')
//     }

//     return page.locator(`#${rowId}`)
// }

// async function openEditLatestBlog(page) {
//     const row = await getLatestBlogRow(page)
//     const editLink = row.locator('a.editbtn')
//     await editLink.waitFor({ state: 'visible', timeout: 30000 })
//     await editLink.scrollIntoViewIfNeeded()
//     await editLink.click()
// }

// async function openAndWaitForBlogsList(page) {
//     await page.goto('/blogslist')
//     await page.waitForURL(/\/blogslist(?:\/)?(?:\?.*)?$/, { timeout: 30000 })
//     await page.waitForLoadState('domcontentloaded')

//     const table = page.locator('#blogtable')
//     await table.waitFor({ state: 'attached', timeout: 30000 })

//     const editLink = table.locator('tbody tr a.editbtn').first()

//     try {
//         await editLink.waitFor({ state: 'visible', timeout: 30000 })
//     } catch {
//         await page.reload({ waitUntil: 'domcontentloaded' })
//         await page.waitForLoadState('domcontentloaded')
//         await editLink.waitFor({ state: 'visible', timeout: 30000 })
//     }

//     return table
// }

// async function getLatestEnabledBlogRow(page) {
//     const table = await openBlogsList(page)

//     const rows = table.locator('tbody tr[id^="blog-"]')
//     await rows.first().waitFor({ state: 'visible', timeout: 30000 })

//     const enabledRows = rows.locator('input.rowCheckbox:not([disabled])')
//     await enabledRows.first().waitFor({ state: 'visible', timeout: 30000 }).catch(() => {})

//     const enabledCount = await enabledRows.count()
//     if (enabledCount === 0) {
//         throw new Error('No enabled Blog row is available for publishing')
//     }

//     const checkbox = enabledRows.first()
//     const row = checkbox.locator('xpath=ancestor::tr[1]')
//     return row
// }

// test('Login in the portal @mapping', async ({ page }) => {
//     test.setTimeout(90000);
//     await login(page)
//     await mapUserToLatestBlog(page, {
//         plan: 'B2B',
//         userId: '4409',
//         mediaFile: dataPath('PreCAREDIAGNOSTICS.png'),
//     })
// });

// test.skip('Blog download @download', async ({ page }) => {
//     test.setTimeout(120000)
//     await login(page)

//     // await page.getByRole('textbox', { name: 'Username:' }).fill('deepthikkk@gmail.com');
//     // await page.getByRole('textbox', { name: 'Password:' }).fill('qwertyui');
//     // await page.getByRole('button', { name: 'Sign In' }).click();

//     const row = await getLatestBlogRow(page)
//     const downloadPromise = page.waitForEvent('download', { timeout: 60000 })
//     await row.locator('a.downloadbtn').click()
//     await downloadPromise
// });

// test.skip('Blog publish @publish', async ({ page }) => {
//     test.setTimeout(120000)
//     await login(page)

//     // await page.getByRole('textbox', { name: 'Username:' }).fill('deepthikkk@gmail.com');
//     // await page.getByRole('textbox', { name: 'Password:' }).fill('qwertyui');
//     // await page.getByRole('button', { name: 'Sign In' }).click();

//     const row = await getLatestEnabledBlogRow(page)
//     await row.locator('input.rowCheckbox').check()

//     page.once('dialog', dialog => dialog.accept().catch(() => {}))

//     const [response] = await Promise.all([
//         page.waitForResponse(
//             res => res.url().includes('/blogs') && res.request().method() === 'POST',
//             { timeout: 60000 }
//         ),
//         page.getByRole('button', { name: 'Publish', exact: true }).click()
//     ])

//     expect(response.status()).toBeLessThan(400)
// });
// test.skip('Blog mark manually publish @markmanuallypublish', async ({ page }) => {
//     test.setTimeout(120000)
//     await login(page)

//             // await page.getByRole('textbox', { name: 'Username:' }).fill('deepthikkk@gmail.com');
//             // await page.getByRole('textbox', { name: 'Password:' }).fill('qwertyui');
//             // await page.getByRole('button', { name: 'Sign In' }).click();

//     await openEditLatestBlog(page)
//     await page.getByRole('checkbox', { name: 'Mark as Manually Published' }).check()

//     page.once('dialog', dialog => dialog.accept().catch(() => {}))
//     await page.getByRole('button', { name: 'Confirm', exact: true }).click()
//     await page.getByRole('button', { name: 'Save', exact: true }).click()
// });

// // test('Blog already published @markmanuallypublish', async ({ page }) => {
// //     test.setTimeout(120000)
// //     await page.goto('https://qa-growth-services.whitecoats.com/login');

// //     await page.getByRole('textbox', { name: 'Username:' }).fill('deepthikkk@gmail.com');
// //     await page.getByRole('textbox', { name: 'Password:' }).fill('qwertyui');
// //     await page.getByRole('button', { name: 'Sign In' }).click();

// //     await openEditLatestBlog(page)
// //     await page.getByRole('checkbox', { name: 'Mark as Manually Published' }).toBeChecked();
// //     await page.getByRole('button', { name: 'Close', exact: true }).click()
// // });

// test.skip('Blog delete @delete', async ({ page }) => {
//     test.setTimeout(120000)
//     await login(page)


//     const row = await getLatestBlogRow(page)
//     page.once('dialog', dialog => dialog.accept().catch(() => {}))
//     await row.locator('a.deletebtn').click()
//     await page.getByRole('button', { name: ' Delete', exact: true }).waitFor({ state: 'visible', timeout: 30000 })
//     await page.getByRole('button', { name: ' Delete', exact: true }).click()
// });