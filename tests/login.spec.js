import { test } from '@playwright/test'
import { login } from './helpers/session.js'
import fs from 'node:fs'
import path from 'node:path'
import { fetchFeedCodes, waitForNewCodes, addPendingCodes, extractCodes, keepCurrentMonthCodes, syncPendingCodesToExcel } from './helpers/codes.js'

const gmbDirectory = 'C:\\Users\\DeepthiKonchada\\Downloads\\GMB'
const metaDirectory = 'C:\\Users\\DeepthiKonchada\\Downloads\\SM'
const imageHistoryFile = 'C:\\Users\\DeepthiKonchada\\Downloads\\GC_New\\test-results\\image-history.json'

function getNextLocalImage(directory, historyKey) {
  const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp'])
  const images = fs.readdirSync(directory)
    .filter(fileName => imageExtensions.has(path.extname(fileName).toLowerCase()))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))

  if (images.length === 0) {
    throw new Error(`No supported images found in ${directory}`)
  }

  let history = {}
  if (fs.existsSync(imageHistoryFile)) {
    history = JSON.parse(fs.readFileSync(imageHistoryFile, 'utf8'))
  }

  const previousIndex = history[historyKey]
  const nextIndex = previousIndex === undefined
    ? Math.floor(Math.random() * images.length)
    : (previousIndex + 1) % images.length

  history[historyKey] = nextIndex
  fs.mkdirSync(path.dirname(imageHistoryFile), { recursive: true })
  fs.writeFileSync(imageHistoryFile, JSON.stringify(history, null, 2))

  return path.join(directory, images[nextIndex])
}

function generateFeedData() {
  const timestamp = Date.now()
  const randomNumber = Math.floor(Math.random() * 100000)
  const description = (
    `Discover professional dental care insights for your clinic. ` +
    `This automated feed ${timestamp}-${randomNumber} highlights personalized oral-health services, ` +
    `modern treatments, preventive care tips, and trusted guidance for patients. ` +
    `Learn how regular dental checkups, cleanings, advanced diagnostics, and customized care plans ` +
    `can support a healthier smile and long-term wellbeing. Schedule a consultation with our team ` +
    `to discuss your needs and receive expert recommendations. `
  ).slice(0, 1000)

  return {
    title: `Automation Feed ${timestamp}-${randomNumber}`,
    description,
    hashtags: `#Automation #Dental #Test${randomNumber}`,
  }
}

test('Login in the portal', async ({ page }) => {
  test.setTimeout(240000)
  await login(page)
  const feedData = generateFeedData()
  const codesFromDialog = []
  const gmbImage = getNextLocalImage(gmbDirectory, 'gmbIndex')
  const metaImage = getNextLocalImage(metaDirectory, 'metaIndex')

  // await page.goto('https://qa-growth-services2.whitecoats.com/')
  // await page.getByRole('link', { name: ' Sign in with organization' }).click();
  
  // await page.getByRole('textbox', { name: 'Username:' }).fill('deepthikkk@gmail.com')
  // await page.getByRole('textbox', { name: 'Password:' }).fill('qwertyui')

  //   await page.getByRole('textbox', { name: 'Username:' }).fill('deepthik@gmail.com');
  // - await page.getByRole('textbox', { name: 'Password:' }).fill('Admin@123');
  //   await page.getByRole('button', { name: 'Sign In' }).click();
  // await page.getByRole('button', { name: 'Sign In' }).click()
  await page.getByRole('button', { name: 'Feeds' }).waitFor({ state: 'visible', timeout: 50000 })

  // Snapshot the existing feed codes in a second tab so the create-feed form in this tab is untouched
  const snapshotPage = await page.context().newPage()
  const feedCodesBefore = await fetchFeedCodes(snapshotPage)
  await snapshotPage.close()

  await page.getByRole('button', { name: 'Feeds' }).click()
  await page.getByRole('link', { name: 'Create Feed' }).click()
  await page.getByRole('combobox', { name: 'Select Specialty' }).click()
  await page.getByRole('combobox', { name: 'Search' }).fill('gen')
  await page.locator('#bs-select-3-20').click()
  await page.getByRole('combobox', { name: 'Select Condition' }).click()
  await page.locator('#bs-select-4-4').click()
  await page.getByRole('combobox', { name: 'Select Segment Type' }).click()
  await page.locator('#bs-select-5-0').click()
  await page.getByRole('combobox', { name: 'Select Segment' }).click()
  await page.locator('#bs-select-6-0').click()
  await page.getByRole('textbox', { name: 'Title' }).fill(feedData.title)
  await page.getByRole('paragraph').filter({ hasText: /^$/ }).click()
  await page.locator('.ql-editor').fill(feedData.description.slice(0, 1000))
  await page.getByRole('textbox', { name: 'Hashtags' }).fill(feedData.hashtags)
  await page.getByText('Upload GMB Creative').setInputFiles(gmbImage)
  await page.getByText('Upload META Creative').setInputFiles(metaImage)

  page.once('dialog', dialog => {
    console.log(`Dialog message: ${dialog.message()}`)
    codesFromDialog.push(...extractCodes(dialog.message()))
    dialog.accept().catch(() => { })
  })

  await page.getByRole('button', { name: ' Save' }).click()
  await page.waitForTimeout(5000)

  // Record the code(s) of the feed that was just created so MapRound.spec.js can put them in the Excel
  const newFeedCodes = codesFromDialog.length > 0
    ? keepCurrentMonthCodes([...new Set(codesFromDialog)])
    : await waitForNewCodes(fetchFeedCodes, page, feedCodesBefore)
  if (newFeedCodes.length === 0) {
    throw new Error('Feed was saved but no new code appeared in the Feed List within 90s')
  }
  addPendingCodes('feed', newFeedCodes)
  console.log(`New feed code(s) created: ${newFeedCodes.join(', ')}`)

  // Put every pending feed code into the PE Excel now, so MapRound.spec.js uploads the latest codes
  await syncPendingCodesToExcel('feed', 'PE Mapped Feeds')
})