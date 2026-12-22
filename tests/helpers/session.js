export async function login(page) {
    await page.goto(`${BASE_URL}/`)
    await page.waitForLoadState('domcontentloaded')

    const state = await detectLoginState(page)

    console.log('========== LOGIN DEBUG ==========')
    console.log('URL:', page.url())
    console.log('Login state:', state)
    console.log('Auth file exists:', fs.existsSync(AUTH_FILE))

    const cookies = await page.context().cookies(BASE_URL)
    console.log('Application cookie count:', cookies.length)
    console.log('Cookie names:', cookies.map(c => c.name))

    console.log('=================================')

    if (state === 'signed-in') return
    if (state === 'password') return signInWithPassword(page)

    throw new Error(
        `Not signed in to ${BASE_URL}. Login state: ${state}.`
    )
}