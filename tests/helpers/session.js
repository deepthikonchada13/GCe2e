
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
export async function detectLoginState(page, timeout = 30000) {
    await page.locator('body').waitFor({
        state: 'visible',
        timeout
    })

    const bodyText = await page.locator('body').innerText()

    console.log('Checking WhiteCoats login state...')

    // Authenticated WhiteCoats dashboard
    if (
        bodyText.includes('Dashboard Home') &&
        bodyText.includes('OAuth & Publishing Stats Dashboard')
    ) {
        console.log('Authenticated WhiteCoats dashboard detected.')
        return 'signed-in'
    }

    // Microsoft SSO login
    const ssoLink = page.getByRole('link', {
        name: /Sign in with organization/i
    })

    if (await ssoLink.isVisible().catch(() => false)) {
        return 'sso'
    }

    // Application username/password login
    const usernameBox = page.getByRole('textbox', {
        name: 'Username:'
    })

    if (await usernameBox.isVisible().catch(() => false)) {
        return 'password'
    }

    return 'unknown'
}