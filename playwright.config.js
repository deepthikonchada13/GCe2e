import { defineConfig } from '@playwright/test'
import { BASE_URL, AUTH_FILE } from './tests/helpers/session.js'

// Reuse the saved signed-in session
const signedIn = { storageState: AUTH_FILE }

export default defineConfig({
    // Run tests one at a time
    workers: 1,

    use: {
        baseURL: BASE_URL,
        headless: false,
        viewport: { width: 1280, height: 720 },
    },

    projects: [
        // Step 0 — Sign in and save the session
        {
            name: 'auth',
            testMatch: 'tests/auth.setup.js',
        },

        // Step 1 — Create a new feed
        {
            name: 'setup-feed',
            testMatch: 'tests/login.spec.js',
            use: signedIn,
            dependencies: ['auth'],
        },

        // Step 2 — Create video content
        {
            name: 'setup-video',
            testMatch: 'tests/VideoContetn.spec.js',
            grepInvert: /@custom|@dele/,
            use: signedIn,
            dependencies: ['setup-feed'],
        },

        // Step 3 — Run remaining video tests (@custom and @dele)
        {
            name: 'video-other',
            testMatch: 'tests/VideoContetn.spec.js',
            grep: /@custom|@dele/,
            use: signedIn,
            dependencies: ['auth'],
        },

        // Step 4 — Map unused video codes
        {
            name: 'mapround',
            testMatch: 'tests/MapRound.spec.js',
            use: signedIn,
            dependencies: ['setup-feed', 'setup-video'],
        },

        // Step 5 — Run CreativeMapping tests
        {
            name: 'creative-mapping',
            testMatch: 'tests/CreativeMapping.spec.js',
            use: signedIn,
            dependencies: ['auth'],
        },
    ],
})