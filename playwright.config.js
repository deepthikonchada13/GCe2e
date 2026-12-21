import { defineConfig } from '@playwright/test'
import { BASE_URL, AUTH_FILE } from './tests/helpers/session.js'

// Every project starts from the saved signed-in session (see tests/auth.setup.js)
const signedIn = { storageState: AUTH_FILE }

export default defineConfig({
    // Run each test file serially (one worker at a time)
    workers: 1,

    use: {
        // All page.goto('/...') and page.request calls go to this environment.
        // Change it with:  $env:BASE_URL = 'https://qa-growth-services.whitecoats.com'
        baseURL: BASE_URL,
        headless: false,
        viewport: { width: 1280, height: 720 },
    },

    projects: [
        // Step 0 — Sign in once and save the session (reused if still valid)
        {
            name: 'auth',
            testMatch: 'tests/auth.setup.js',
        },

        // All other spec files (BlogGenrator, Bloglist, BlogMapping, CreativeMapping, users, ...)
        {
            name: 'other',
            testMatch: 'tests/**/*.spec.js',
            testIgnore: ['tests/login.spec.js', 'tests/VideoContetn.spec.js', 'tests/MapRound.spec.js'],
            use: signedIn,
            dependencies: ['auth'],
        },

        // Step 1 — Create a new feed (login.spec.js)
        {
            name: 'setup-feed',
            testMatch: 'tests/login.spec.js',
            use: signedIn,
            dependencies: ['auth'],
        },

        // Step 2 — Create new video content (VideoContetn.spec.js)
        {
            name: 'setup-video',
            testMatch: 'tests/VideoContetn.spec.js',
            // Only the first video test records a code. @custom and @dele are not needed before MapRound
            // (@dele deletes videos), so they run in the 'video-other' project below instead.
            grepInvert: /@custom|@dele/,
            use: signedIn,
            dependencies: ['setup-feed'],
        },

        // The other VideoContetn.spec.js tests (@custom, @dele), run on their own
        {
            name: 'video-other',
            testMatch: 'tests/VideoContetn.spec.js',
            grep: /@custom|@dele/,
            use: signedIn,
            dependencies: ['auth'],
        },

        // Step 3 — Fetch unused codes and map them (MapRound.spec.js)
        {
            name: 'mapround',
            testMatch: 'tests/MapRound.spec.js',
            use: signedIn,
            dependencies: ['setup-feed', 'setup-video'],
        },
    ],
})
