import { defineConfig } from '@playwright/test'
import { createAzurePlaywrightConfig, ServiceOS } from '@azure/playwright'
import { DefaultAzureCredential } from '@azure/identity'
import config from './playwright.config.js'

// A space or line break pasted into the variable ends up in the browser URL ("/browsers%20" -> 400 Bad Request)
if (process.env.PLAYWRIGHT_SERVICE_URL) {
  process.env.PLAYWRIGHT_SERVICE_URL = process.env.PLAYWRIGHT_SERVICE_URL.trim()
}
if (!process.env.PLAYWRIGHT_SERVICE_URL) {
  throw new Error('PLAYWRIGHT_SERVICE_URL is not set. Copy the browser endpoint (wss://...) from your Playwright workspace in the Azure portal.')
}

/* Learn more about service configuration at https://aka.ms/pww/docs/config */
export default defineConfig(
  config,
  createAzurePlaywrightConfig(config, {
    exposeNetwork: '<loopback>',
    connectTimeout: 3 * 60 * 1000, // 3 minutes
    os: ServiceOS.LINUX,
    credential: new DefaultAzureCredential(),
  }),
  {
    // Browsers run in the cloud, where nobody can watch or click them
    use: { headless: true },

    // Console output plus an HTML report (playwright-report/), which the CI workflow uploads
    reporter: [['list'], ['html', { open: 'never' }]],

    /*
    Enable Playwright Workspaces Reporter:
    Uncomment the reporter section below to upload test results and reports to Playwright Workspaces.

    Note: The HTML reporter must be included before Playwright Workspaces Reporter.
    This configuration will replace any existing reporter settings from your base config.
    If you're already using other reporters, add them to this array.
    */
    // reporter: [
    //   ["html", { open: "never" }],
    //   ["@azure/playwright/reporter"],
    // ],
  }
)
