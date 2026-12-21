import { test, expect } from '@playwright/test';
import { login } from './helpers/session.js'

// The sidebar is collapsed, so "New Merge" is hidden until the menu is hovered/expanded.
// Read the link's address from the page (works while hidden) and go there directly.
async function openNewMerge(page) {
    const newMergeLink = page.locator('a').filter({ hasText: /^\s*New Merge\s*$/ }).first()
    await newMergeLink.waitFor({ state: 'attached', timeout: 30000 })

    const href = await newMergeLink.getAttribute('href')
    if (href && !href.startsWith('#') && !href.startsWith('javascript')) {
        await page.goto(new URL(href, page.url()).toString())
    } else {
        // No usable address: expand the menu and click the link instead
        const menuButton = page.getByRole('button', { name: 'Creative Merging' })
        await menuButton.scrollIntoViewIfNeeded()
        await menuButton.hover()
        await menuButton.click()
        await newMergeLink.waitFor({ state: 'visible', timeout: 15000 })
        await newMergeLink.click()
    }

    await page.locator('#occasion-name').waitFor({ state: 'visible', timeout: 30000 })
}

test('test', async ({ page }) => {
    await login(page)
    // await page.getByRole('textbox', { name: 'Username:' }).fill('deepthikkk@gmail.com');
    // await page.getByRole('textbox', { name: 'Password:' }).fill('qwertyui');
    // await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(url => !url.pathname.includes('/login'), { timeout: 30000 })

    await openNewMerge(page)

    const mergeNameInput = page.locator('#occasion-name')
    await mergeNameInput.waitFor({ state: 'visible', timeout: 30000 })
    await mergeNameInput.click()
    await mergeNameInput.fill('')
    await mergeNameInput.pressSequentially('dentistrydayNEW', { delay: 50 })

    await page.waitForFunction(() => {
        const input = document.querySelector('#occasion-name')
        return input?.value?.trim().length > 0
    }, null, { timeout: 30000 })

    await mergeNameInput.dispatchEvent('input')
    await mergeNameInput.dispatchEvent('change')
    await mergeNameInput.blur()
    const creativeInput = page.locator('#creatives-input')
    await creativeInput.waitFor({ state: 'attached', timeout: 30000 })

    const exactCreativePath = 'C:\\Users\\DeepthiKonchada\\Downloads\\Paediatrics\\janamashtami_pediatrics.jpg'
    await creativeInput.setInputFiles(exactCreativePath)

    await page.getByText('janamashtami_pediatrics.jpg', { exact: true })
        .waitFor({ state: 'visible', timeout: 30000 })

    await creativeInput.dispatchEvent('change')

    const excelInput = page.locator('#excel-input')
    await excelInput.evaluate((input) => input.setAttribute('accept', '*/*'))
    await excelInput.setInputFiles("C:\\Users\\DeepthiKonchada\\Downloads\\Excel\\doctormergetemplate1.xlsx");

    const mergeButton = page.locator('#merge-btn')
    await mergeButton.waitFor({ state: 'visible', timeout: 30000 })

    await page.waitForFunction(() => {
        const button = document.querySelector('#merge-btn')
        return button && !button.disabled
    }, null, { timeout: 60000 })

    await mergeButton.scrollIntoViewIfNeeded()
    await mergeButton.click({ timeout: 30000 })

    await page.locator('#download-zip-btn').waitFor({ state: 'visible', timeout: 30000 });


});