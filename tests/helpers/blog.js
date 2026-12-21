import { BASE_URL, login } from './session.js'

// Kept so existing imports (`import { login } from './helpers/blog.js'`) keep working
export { login }

// The sidebar is collapsed, so submenu links (e.g. "Generate Feed") stay hidden until the menu is
// hovered/expanded, and clicking them fails. Read the link's address (works while hidden) and go there.
// Only if it has no usable address, expand the menu and click.
export async function openSidebarLink(page, menuName, linkName) {
    const link = page.locator('a').filter({ hasText: new RegExp(`^\\s*${linkName}\\s*$`) }).first()
    await link.waitFor({ state: 'attached', timeout: 30000 })

    const href = await link.getAttribute('href')
    if (href && !href.startsWith('#') && !href.startsWith('javascript')) {
        await page.goto(new URL(href, page.url()).toString())
    } else {
        const menuButton = page.getByRole('button', { name: menuName })
        await menuButton.scrollIntoViewIfNeeded()
        await menuButton.hover()
        await menuButton.click()
        await link.waitFor({ state: 'visible', timeout: 15000 })
        await link.click()
    }
    await page.waitForLoadState('domcontentloaded')
}

export async function openGenerateFeed(page) {
    await openSidebarLink(page, 'Feeds', 'Generate Feed')
    await page.getByRole('combobox', { name: 'Select Specialty' }).waitFor({ state: 'visible', timeout: 30000 })
}

export async function openBlogsList(page) {
    await page.goto(`${BASE_URL}/blogslist`)
    await page.waitForURL(/\/blogslist(?:\/)?(?:\?.*)?$/, { timeout: 30000 })
    await page.waitForLoadState('domcontentloaded')

    const table = page.locator('#blogtable')
    await table.waitFor({ state: 'attached', timeout: 30000 })

    const editLink = table.locator('tbody tr a.editbtn').first()
    try {
        await editLink.waitFor({ state: 'visible', timeout: 30000 })
    } catch {
        await page.reload({ waitUntil: 'domcontentloaded' })
        await editLink.waitFor({ state: 'visible', timeout: 30000 })
    }
    return table
}

// Clicks Save on the edit form and returns the save response (POST /blogs/update-blog/<id>).
// Accepts the result dialog: dismissing a confirm would cancel the save.
async function saveBlogForm(page, modal) {
    page.once('dialog', dialog => {
        console.log(`Dialog message: ${dialog.message()}`)
        dialog.accept().catch(() => {})
    })
    const saveResponse = page.waitForResponse(
        r => r.request().method() !== 'GET' && r.url().includes('/blogs/') && !r.url().includes('/slug/'),
        { timeout: 30000 }
    ).catch(() => null)
    await modal.locator('#edit-blog-button').click()

    const response = await saveResponse
    if (response) {
        console.log(`Save request: ${response.request().method()} ${response.url()} -> ${response.status()}`)
    }
    return response
}

// Slug rules shown on the form: lowercase letters, digits and single hyphens, max 60 characters.
// Appends "-<short timestamp>" and trims the base so the result still fits.
async function makeSlugUnique(modal) {
    const slugInput = modal.locator('#edit-slug')
    const current = (await slugInput.inputValue()).trim()
    const suffix = Date.now().toString(36).slice(-5)
    const base = (current || 'blog')
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/-+/g, '-')
        .slice(0, 60 - suffix.length - 1)
        .replace(/^-+|-+$/g, '')
    const newSlug = `${base}-${suffix}`

    // The slug field sits in a collapsed section, so set it directly and fire the page's events
    await slugInput.evaluate((input, value) => {
        input.value = value
        input.dispatchEvent(new Event('input', { bubbles: true }))
        input.dispatchEvent(new Event('change', { bubbles: true }))
        if (window.jQuery) window.jQuery(input).trigger('input').trigger('change')
    }, newSlug)
    return newSlug
}

// Opens the latest blog's edit form, picks the plan and user the way a person does, uploads the
// image, saves, and then confirms on the Blogs List that the blog now has a user.
//
// Page structure (checked on the live page):
//   plan  : <select id="userPlan">  options "B2B" / "B2C"; changing it loads the users for the
//           blog's specialty (GET /blogs/userPlanlist?plan=B2B&specialityid=...)
//   user  : <select id="userListDropdown"> is hidden behind a bootstrap-select; the visible control
//           is <button data-id="userListDropdown"> ("Select User") with a search box in its menu
//   save  : <button id="edit-blog-button" type="submit">
//   list  : row id "blog-<id>"; its checkbox stays disabled until a user is assigned
export async function mapUserToLatestBlog(page, {
    plan = 'B2B',
    userId = '4409',
    userName = 'V V Dental Hospital',
    mediaFile,
} = {}) {
    const table = await openBlogsList(page)

    const editLink = table.locator('tbody tr a.editbtn').first()
    const blogId = ((await editLink.getAttribute('href')) || '').match(/(\d+)\s*$/)?.[1]
    const blogTitle = (await table.locator('tbody tr').first().innerText()).replace(/\s+/g, ' ').trim()
    console.log(`Mapping user to blog ${blogId}: ${blogTitle.slice(0, 80)}`)

    await editLink.scrollIntoViewIfNeeded()
    await editLink.click()

    const modal = page.locator('#edit-blog')
    await modal.waitFor({ state: 'visible', timeout: 30000 })
    await modal.locator('#edit-title').waitFor({ state: 'visible', timeout: 30000 })

    // 1. Plan, and wait for the user list that it loads
    const usersLoaded = page.waitForResponse(
        r => r.url().includes('/blogs/userPlanlist') && r.url().includes(`plan=${plan}`),
        { timeout: 30000 }
    )
    await modal.locator('#userPlan').selectOption(plan)
    await usersLoaded

    const userSelect = modal.locator('#userListDropdown')
    const userInList = await page.waitForFunction(id => {
        const select = document.querySelector('#edit-blog #userListDropdown')
        return !!select && [...select.options].some(o => o.value === id)
    }, userId, { timeout: 15000 }).then(() => true).catch(() => false)

    if (!userInList) {
        const options = await userSelect.evaluate(s =>
            [...s.options].filter(o => o.value).map(o => `${o.value}=${o.textContent.trim()}`).slice(0, 15))
        throw new Error(
            `${userName} (${userId}) is not in the ${plan} user list for this blog. ` +
            `The list depends on the blog's specialty. Users offered: ${options.join(' | ') || '(none)'}`)
    }

    // 2. User: open the dropdown, search, click the user (same as doing it by hand)
    const picker = modal.locator('.bootstrap-select').filter({ has: page.locator('button[data-id="userListDropdown"]') })
    await picker.locator('button[data-id="userListDropdown"]').click()

    const searchBox = picker.locator('.bs-searchbox input')
    if (await searchBox.count()) await searchBox.fill(userName)

    const option = picker.locator('.dropdown-menu li:not(.disabled):not(.hidden) a')
        .filter({ hasText: userName }).first()
    await option.waitFor({ state: 'visible', timeout: 15000 })
    await option.click()

    // If the click didn't register, set it through bootstrap-select's own API
    if ((await userSelect.inputValue()) !== userId) {
        await userSelect.evaluate((s, id) => {
            window.jQuery(s).selectpicker('val', id)
            window.jQuery(s).trigger('change')
        }, userId)
    }
    const selected = await userSelect.inputValue()
    if (selected !== userId) throw new Error(`User dropdown shows "${selected}" instead of ${userId}`)
    console.log(`Selected user: ${await picker.locator('button[data-id="userListDropdown"]').innerText()}`)

    // 3. Image
    if (mediaFile) await modal.locator('#mediaFile').setInputFiles(mediaFile)

    // 4. Save. If the slug is already used on this user's website (HTTP 409), give the slug a
    //    unique suffix and save once more. Saves without a conflict are unchanged.
    let response = await saveBlogForm(page, modal)
    if (response && response.status() === 409) {
        const body = await response.text().catch(() => '')
        if (!/slug/i.test(body)) {
            throw new Error(`Save failed with HTTP 409: ${body.slice(0, 300)}`)
        }
        const newSlug = await makeSlugUnique(modal)
        console.log(`Slug already used on this website, retrying with slug "${newSlug}"`)
        response = await saveBlogForm(page, modal)
    }
    if (response && response.status() >= 400) {
        throw new Error(`Save failed with HTTP ${response.status()}: ${(await response.text().catch(() => '')).slice(0, 300)}`)
    }
    await modal.waitFor({ state: 'hidden', timeout: 30000 }).catch(() => {})

    // 5. Confirm on the list: the blog's checkbox is enabled only once a user is assigned
    if (blogId) {
        await openBlogsList(page)
        const checkbox = page.locator(`#blog-${blogId} input.rowCheckbox`)
        if (await checkbox.count()) {
            if (await checkbox.isDisabled()) {
                throw new Error(`Blog ${blogId} still has no user after saving (its checkbox is disabled)`)
            }
            console.log(`Blog ${blogId} is now mapped to ${userName} (${userId})`)
        }
    }
}
