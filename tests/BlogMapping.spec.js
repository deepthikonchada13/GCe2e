// import { test } from '@playwright/test'
// import { dataPath } from './helpers/paths.js'
// import { login, openGenerateFeed, openBlogsList, mapUserToLatestBlog } from './helpers/blog.js'

// const mediaFile = dataPath('PreCAREDIAGNOSTICS.png')

// function getFutureSystemDateTime(daysAhead = 1) {
//     const future = new Date()
//     future.setDate(future.getDate() + daysAhead)
//     future.setMinutes(future.getMinutes() + 30)

//     const date = [
//         future.getFullYear(),
//         String(future.getMonth() + 1).padStart(2, '0'),
//         String(future.getDate()).padStart(2, '0'),
//     ].join('-')

//     const time = [
//         String(future.getHours()).padStart(2, '0'),
//         String(future.getMinutes()).padStart(2, '0'),
//     ].join(':')

//     return { date, time }
// }

// test.skip('Login in the portal', async ({ page }) => {
//     test.setTimeout(90000);
//     await login(page)
//     await mapUserToLatestBlog(page, { plan: 'B2B', userId: '4409', mediaFile })
// });

// test.skip('Login in the portal and genereate a blog', async ({ page }) => {
//     test.setTimeout(180000);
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

//     // Wait for the generated blog instead of a fixed 70s sleep
//     await page.getByRole('button', { name: ' Save this Version' }).first().waitFor({
//         state: 'visible',
//         timeout: 150000
//     });
//     await page.getByRole('button', { name: ' Save this Version' }).first().click();
// });

// test.skip('Login in the portal @mapping', async ({ page }) => {
//     test.setTimeout(90000);
//     await login(page)
//     await mapUserToLatestBlog(page, { plan: 'B2B', userId: '4409', mediaFile })
// });

// test.skip('Login and Search blogs and do a schedule', async ({ page }) => {
//     test.setTimeout(60000);
//     await login(page)
//     await openBlogsList(page)

//     const allUsersContainer = page.locator('#select2-user-filter-container')
//     await allUsersContainer.waitFor({ state: 'visible', timeout: 30000 })
//     await allUsersContainer.click()

//     const select2Search = page.locator('.select2-container--open input.select2-search__field, .select2-dropdown input.select2-search__field').first()
//     await select2Search.waitFor({ state: 'visible', timeout: 30000 })
//     await select2Search.fill('V V Dental Hospital')

//     const userOption = page.locator('.select2-container--open [role="option"]').filter({
//         hasText: 'V V Dental Hospital'
//     }).first()
//     await userOption.waitFor({ state: 'visible', timeout: 30000 })
//     await userOption.click()
//     await page.locator('#selectAll').check();
//     await page.getByRole('button', { name: 'Schedule', exact: true }).click();

//     const scheduleModal = page.getByLabel('Schedule Blogs')
//     await scheduleModal.waitFor({ state: 'visible', timeout: 30000 })

//     const scheduledDateTime = getFutureSystemDateTime(1)

//     await scheduleModal.locator('#bulk-schedule-common-date').evaluate((input, value) => {
//         input.value = value
//         input.dispatchEvent(new Event('input', { bubbles: true }))
//         input.dispatchEvent(new Event('change', { bubbles: true }))
//     }, scheduledDateTime.date)

//     await scheduleModal.locator('#bulk-schedule-common-time').evaluate((input, value) => {
//         input.value = value
//         input.dispatchEvent(new Event('input', { bubbles: true }))
//         input.dispatchEvent(new Event('change', { bubbles: true }))
//     }, scheduledDateTime.time)

//     await page.waitForFunction(() => document.querySelector('#bulk-schedule-blog') !== null, null, { timeout: 30000 })

//     await scheduleModal.locator('input[type="date"], input.bulk-date').evaluateAll((inputs, date) => {
//         for (const input of inputs) {
//             input.value = date
//             input.dispatchEvent(new Event('input', { bubbles: true }))
//             input.dispatchEvent(new Event('change', { bubbles: true }))
//         }
//     }, scheduledDateTime.date)

//     await scheduleModal.locator('input[type="time"], input.bulk-time').evaluateAll((inputs, time) => {
//         for (const input of inputs) {
//             input.value = time
//             input.dispatchEvent(new Event('input', { bubbles: true }))
//             input.dispatchEvent(new Event('change', { bubbles: true }))
//         }
//     }, scheduledDateTime.time)

//     await page.waitForFunction(({ date, time }) => {
//         const dateInput = document.querySelector('#bulk-schedule-common-date')
//         const timeInput = document.querySelector('#bulk-schedule-common-time')
//         return dateInput?.value === date && timeInput?.value === time
//     }, scheduledDateTime, { timeout: 30000 })

//     await scheduleModal.getByRole('button', { name: 'Schedule' }).click();
//     await page.getByRole('button', { name: 'Close' }).click();
// });
