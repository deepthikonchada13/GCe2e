import fs from 'node:fs'
import { projectPath } from './paths.js'
import path from 'node:path'

// One place for the environment. Override with:  $env:BASE_URL = 'https://qa-growth-services.whitecoats.com'
export const BASE_URL = (process.env.BASE_URL || 'https://qa-growth-services2.whitecoats.com').replace(/\/+$/, '')

// Saved signed-in session (cookies). Created by tests/auth.setup.js. Contains your login session:
// don't share or commit it.
export const AUTH_FILE = path.join(projectPath(), 'automation-data', 'auth.json')

// Only used on environments with the old username/password form (qa-growth-services)
const USERNAME = process.env.GC_USERNAME || 'deepthikkk@gmail.com'
const PASSWORD = process.env.GC_PASSWORD || 'qwertyui'

const sidebarMarker = page => page.getByRole('button', { name: 'Feeds' })
const ssoLink = page => page.getByRole('link', { name: /Sign in with organization/ })
const usernameBox = page => page.getByRole('textbox', { name: 'Username:' })

// 'signed-in' | 'sso' | 'password' | 'unknown'
export async function detectLoginState(page, timeout = 20000) {
    const marker = sidebarMarker(page).or(ssoLink(page)).or(usernameBox(page)).first()
    await marker.waitFor({ state: 'visible', timeout }).catch(() => {})
    if (await sidebarMarker(page).isVisible().catch(() => false)) return 'signed-in'
    if (await ssoLink(page).isVisible().catch(() => false)) return 'sso'
    if (await usernameBox(page).isVisible().catch(() => false)) return 'password'
    return 'unknown'
}

export async function signInWithPassword(page) {
    await usernameBox(page).fill(USERNAME)
    await page.getByRole('textbox', { name: 'Password:' }).fill(PASSWORD)
    await page.getByRole('button', { name: 'Sign In' }).click()
    await page.waitForURL(url => !url.pathname.includes('/login'), { timeout: 30000 })
}

// Opens the home page and makes sure the browser is signed in.
// - Saved Microsoft session (normal case on qa-growth-services2): nothing to do.
// - Username/password form (qa-growth-services): fills it in.
// - Microsoft sign-in needed: fails with instructions, because it can't be completed automatically.
export async function login(page) {
    await page.goto(`${BASE_URL}/`)
    await page.waitForLoadState('domcontentloaded')

    const state = await detectLoginState(page)
    if (state === 'signed-in') return
    if (state === 'password') return signInWithPassword(page)

    throw new Error(
        `Not signed in to ${BASE_URL}: the saved Microsoft session is missing or expired. ` +
        'Run:  npx playwright test --project=auth --headed  and complete the Microsoft sign-in in the browser.' +
        (fs.existsSync(AUTH_FILE) ? '' : ` (${AUTH_FILE} does not exist yet)`))
}
