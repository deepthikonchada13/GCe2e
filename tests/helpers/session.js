
import fs from 'node:fs'
import path from 'node:path'
import { projectPath } from './paths.js'

export const BASE_URL = (
    process.env.BASE_URL ||
    'https://qa-growth-services2.whitecoats.com'
).replace(/\/+$/, '')

export const AUTH_FILE = path.join(
    projectPath(),
    'automation-data',
    'auth.json'
)

export async function login(page) {
    await page.goto(`${BASE_URL}/`)
    await page.waitForLoadState('domcontentloaded')
    await page.waitForTimeout(5000)

    const state = await detectLoginState(page)

    console.log('========== LOGIN DEBUG ==========')
    console.log('URL:', page.url())
    console.log('Title:', await page.title())
    console.log('Login state:', state)
    console.log('Auth file exists:', fs.existsSync(AUTH_FILE))

    const cookies = await page.context().cookies(BASE_URL)
    console.log('Cookie names:', cookies.map(c => c.name))

    console.log('=================================')

    console.log('========== PAGE DIAGNOSTICS ==========')

console.log('Page URL:', page.url())
console.log('Page title:', await page.title())

console.log(
    'Body text:',
    (await page.locator('body').innerText()).slice(0, 2000)
)

console.log(
    'Feeds button:',
    await page.getByRole('button', { name: /Feeds/i }).count()
)

console.log(
    'Feeds text:',
    await page.getByText('Feeds', { exact: true }).count()
)

console.log(
    'All buttons:',
    await page.getByRole('button').allTextContents()
)

console.log('======================================')

    if (state === 'signed-in') return

    if (state === 'password') {
        return await signInWithPassword(page)
    }

    throw new Error(
        `Not signed in to ${BASE_URL}. Login state: ${state}.`
    )
}
export async function detectLoginState(page, timeout = 20000) {
    const ssoLink = page.getByRole('link', {
        name: /Sign in with organization/i
    })

    const usernameBox = page.getByRole('textbox', {
        name: 'Username:'
    })

    const feedsButton = page.getByRole('button', {
        name: /Feeds/i
    })

    const blogsHeading = page.getByRole('heading', {
        name: 'Blogs',
        exact: true
    })

    const dashboardHeading = page.getByRole('heading', {
        name: 'Dashboard',
        exact: true
    })

    await Promise.race([
        ssoLink.waitFor({ state: 'visible', timeout }).catch(() => {}),
        usernameBox.waitFor({ state: 'visible', timeout }).catch(() => {}),
        feedsButton.waitFor({ state: 'visible', timeout }).catch(() => {}),
        blogsHeading.waitFor({ state: 'visible', timeout }).catch(() => {}),
        dashboardHeading.waitFor({ state: 'visible', timeout }).catch(() => {})
    ])

    if (await ssoLink.isVisible().catch(() => false)) {
        return 'sso'
    }

    if (await usernameBox.isVisible().catch(() => false)) {
        return 'password'
    }

    if (
        await feedsButton.isVisible().catch(() => false) ||
        await blogsHeading.isVisible().catch(() => false)
    ) {
        return 'signed-in'
    }

    return 'unknown'
}

