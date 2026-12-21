import { test as setup } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { BASE_URL, AUTH_FILE, detectLoginState, signInWithPassword } from './helpers/session.js'

// Signs in once and saves the session to automation-data/auth.json for every other test.
// If the saved session still works, it is reused and nothing needs to be done.
// If Microsoft sign-in is needed, the browser waits (up to 10 minutes) for you to complete it.
setup('sign in', async ({ browser }) => {
    setup.setTimeout(12 * 60 * 1000)

    const context = await browser.newContext({
        baseURL: BASE_URL,
        storageState: fs.existsSync(AUTH_FILE) ? AUTH_FILE : undefined,
    })
    const page = await context.newPage()

    await page.goto(`${BASE_URL}/`)
    await page.waitForLoadState('domcontentloaded')
    const state = await detectLoginState(page)

    if (state === 'signed-in') {
        console.log(`Saved session for ${BASE_URL} is still valid`)
    } else if (state === 'password') {
        await signInWithPassword(page)
        console.log(`Signed in to ${BASE_URL} with username and password`)
    } else {
        if (state === 'sso') await page.getByRole('link', { name: /Sign in with organization/ }).click()

        const host = new URL(BASE_URL).host
        const backInApp = url => url.host === host && !url.pathname.includes('/login')

        if (process.env.MS_USERNAME && process.env.MS_PASSWORD) {
            // Unattended Microsoft sign-in (CI). Only works for an account without MFA.
            await microsoftSignIn(page, process.env.MS_USERNAME, process.env.MS_PASSWORD)
            await page.waitForURL(backInApp, { timeout: 2 * 60 * 1000 })
        } else if (process.env.CI) {
            throw new Error(
                `No valid session for ${BASE_URL} and nobody can sign in on a CI runner. ` +
                'Refresh the PLAYWRIGHT_AUTH_STATE secret (see CI-SETUP.md), or set MS_USERNAME/MS_PASSWORD for an account without MFA.')
        } else {
            console.log('\n>>> Complete the Microsoft sign-in in the browser window (email, password, MFA if asked).')
            console.log('>>> The tests continue automatically once the app has loaded. Waiting up to 10 minutes...\n')
            await page.waitForURL(backInApp, { timeout: 10 * 60 * 1000 })
        }
        if ((await detectLoginState(page, 60000)) !== 'signed-in') {
            throw new Error(`Microsoft sign-in finished but ${BASE_URL} did not show the signed-in app`)
        }
        console.log(`Signed in to ${BASE_URL}`)
    }

    fs.mkdirSync(path.dirname(AUTH_FILE), { recursive: true })
    await context.storageState({ path: AUTH_FILE })
    console.log(`Session saved to ${AUTH_FILE}`)
    await context.close()
})

// Fills the standard Microsoft (login.microsoftonline.com) sign-in pages
async function microsoftSignIn(page, username, password) {
    const next = page.locator('#idSIButton9')

    const email = page.locator('input[name="loginfmt"]')
    await email.waitFor({ state: 'visible', timeout: 60000 })
    await email.fill(username)
    await next.click()

    const pass = page.locator('input[name="passwd"]')
    await pass.waitFor({ state: 'visible', timeout: 60000 })
    await pass.fill(password)
    await next.click()

    // "Stay signed in?" prompt (optional)
    const staySignedIn = page.getByText('Stay signed in?')
    if (await staySignedIn.isVisible({ timeout: 10000 }).catch(() => false)) await next.click()

    // MFA or another challenge can't be completed unattended
    const mfa = page.getByText(/Approve sign in request|Enter code|Verify your identity|More information required/i)
    if (await mfa.first().isVisible({ timeout: 5000 }).catch(() => false)) {
        throw new Error('Microsoft asked for MFA, which cannot be completed in CI. Use the PLAYWRIGHT_AUTH_STATE secret instead.')
    }
}
