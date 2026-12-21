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

        console.log('\n>>> Complete the Microsoft sign-in in the browser window (email, password, MFA if asked).')
        console.log('>>> The tests continue automatically once the app has loaded. Waiting up to 10 minutes...\n')

        const host = new URL(BASE_URL).host
        await page.waitForURL(url => url.host === host && !url.pathname.includes('/login'), { timeout: 10 * 60 * 1000 })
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
