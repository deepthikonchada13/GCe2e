import fs from 'node:fs'
import { projectPath } from './paths.js'
import path from 'node:path'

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

    console.log(
        'Feeds button count:',
        await page.getByRole('button', { name: 'Feeds' }).count()
    )

    console.log(
        'Organization SSO link count:',
        await page.getByRole('link', {
            name: /Sign in with organization/
        }).count()
    )

    console.log(
        'Username textbox count:',
        await page.getByRole('textbox', { name: 'Username:' }).count()
    )

    console.log(
        'Page body text:',
        (await page.locator('body').innerText()).slice(0, 1500)
    )

    const cookies = await page.context().cookies(BASE_URL)
    console.log('Cookie names:', cookies.map(c => c.name))

    console.log('=================================')

    if (state === 'signed-in') return
    if (state === 'password') return signInWithPassword(page)

    throw new Error(
        `Not signed in to ${BASE_URL}. Login state: ${state}.`
    )
}
    

    
}
export async function detectLoginState(page, timeout = 20000) {
    const sidebarMarker = page.getByRole('button', { name: 'Feeds' })
    const ssoLink = page.getByRole('link', { name: /Sign in with organization/ })
    const usernameBox = page.getByRole('textbox', { name: 'Username:' })

    const marker = sidebarMarker.or(ssoLink).or(usernameBox).first()

    await marker.waitFor({ state: 'visible', timeout }).catch(() => {})

    if (await sidebarMarker.isVisible().catch(() => false)) return 'signed-in'
    if (await ssoLink.isVisible().catch(() => false)) return 'sso'
    if (await usernameBox.isVisible().catch(() => false)) return 'password'

    return 'unknown'
}

export async function signInWithPassword(page) {
    const username = process.env.GC_USERNAME
    const password = process.env.GC_PASSWORD

    if (!username || !password) {
        throw new Error('GC_USERNAME or GC_PASSWORD is missing.')
    }

    await page.getByRole('textbox', { name: 'Username:' }).fill(username)
    await page.getByRole('textbox', { name: 'Password:' }).fill(password)
    await page.getByRole('button', { name: 'Sign In' }).click()

    await page.waitForURL(
        url => !url.pathname.includes('/login'),
        { timeout: 30000 }
    )
}