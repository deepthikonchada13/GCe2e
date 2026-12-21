# Running the tests in GitHub Actions

The workflow `.github/workflows/playwright.yml` runs the tests on Azure Playwright Workspaces
on every push/PR to `main`/`master`, and on demand from the **Actions** tab (**Run workflow**).

## 1. Commit the test files

The tests upload images, videos and Excel templates. CI uses the copies in `test-data/`
(selected with `TEST_DATA_DIR=test-data`). Locally the tests still use your Downloads folder.

To refresh `test-data/` from your Downloads folder:

```
node scripts/prepare-test-data.cjs
```

It copies the 3 smallest files from `GMB`, `SM`, `Videos`, `ImagesVC` (max 25 MB each) plus the
single files the tests use by name. Commit the `test-data/` folder (about 42 MB, mostly the videos).

## 2. Repository settings (Settings → Secrets and variables → Actions)

| Name | Type | Value |
|---|---|---|
| `AZURE_CREDENTIALS` | secret | Azure service principal JSON (already used by the workflow) |
| `PLAYWRIGHT_SERVICE_URL` | variable | Your Playwright Workspaces URL |
| `PLAYWRIGHT_AUTH_STATE` | secret | Saved signed-in session, base64 (step 3) |
| `BASE_URL` | variable, optional | Environment under test. Default `https://qa-growth-services2.whitecoats.com` |
| `PLAYWRIGHT_WORKERS` | variable, optional | Parallel workers. Default `2`. Keep it low: the tests share data on QA |
| `MS_USERNAME`, `MS_PASSWORD` | secrets, optional | Microsoft account **without MFA**, for unattended sign-in |

## 3. Create / refresh `PLAYWRIGHT_AUTH_STATE`

A CI runner can't complete the Microsoft sign-in, so it reuses a session you create locally:

1. Sign in locally (complete the Microsoft sign-in in the browser that opens):
   ```
   npx playwright test --project=auth --headed
   ```
2. Copy the session as base64 (PowerShell):
   ```
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("automation-data\auth.json")) | Set-Clipboard
   ```
3. Paste it as the value of the `PLAYWRIGHT_AUTH_STATE` secret
   (or `gh secret set PLAYWRIGHT_AUTH_STATE` and paste).

The session expires after a while. When CI fails in the `auth` step with
"No valid session ... Refresh the PLAYWRIGHT_AUTH_STATE secret", repeat these steps.

`auth.json` contains your login cookies: keep it out of git (it's in `.gitignore`) and only store it as a secret.

## Notes

- Codes already mapped/uploaded are kept between CI runs with the GitHub cache, so runs don't reuse them.
  The CI copy is separate from your local `automation-data/`.
- Only one run executes at a time (`concurrency` in the workflow), because the tests create, map and delete data on QA.
