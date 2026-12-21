import path from 'node:path'

// Project root (the folder you run `npx playwright test` from)
export const PROJECT_DIR = path.resolve(process.env.PROJECT_DIR || process.cwd())

// Where the files the tests upload live (images, videos, Excel templates).
// Locally: your Downloads folder, unchanged. In CI: set TEST_DATA_DIR=test-data (files copied into the repo
// with `node scripts/prepare-test-data.cjs`).
export const DATA_DIR = process.env.TEST_DATA_DIR
    ? path.resolve(PROJECT_DIR, process.env.TEST_DATA_DIR)
    : 'C:\\Users\\DeepthiKonchada\\Downloads'

export const dataPath = (...parts) => path.join(DATA_DIR, ...parts)
export const projectPath = (...parts) => path.join(PROJECT_DIR, ...parts)
