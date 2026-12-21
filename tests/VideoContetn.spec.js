import { test } from '@playwright/test'
import { login } from './helpers/session.js'
import fs from 'node:fs'
import path from 'node:path'
import { fetchVideoCodes, waitForNewCodes, addPendingCodes, extractCodes, keepCurrentMonthCodes, isKnownCode, syncPendingCodesToExcel, fetchAllMediaItems } from './helpers/codes.js'

const downloadsDirectory = 'C:\\Users\\DeepthiKonchada\\Downloads'
const videosDirectory = 'C:\\Users\\DeepthiKonchada\\Downloads\\Videos'
const imagesDirectory = 'C:\\Users\\DeepthiKonchada\\Downloads\\ImagesVC'
const mediaHistoryFile = 'C:\\Users\\DeepthiKonchada\\Downloads\\GC_New\\test-results\\video-media-history.json'

function getNextLocalFile(directory, extensions, historyKey) {
    const files = fs.readdirSync(directory)
        .filter(fileName => extensions.includes(path.extname(fileName).toLowerCase()))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))

    if (files.length === 0) {
        throw new Error(`No supported files found in ${directory}`)
    }

    let history = {}
    if (fs.existsSync(mediaHistoryFile)) {
        history = JSON.parse(fs.readFileSync(mediaHistoryFile, 'utf8'))
    }

    const previousIndex = history[historyKey]
    const nextIndex = previousIndex === undefined
        ? Math.floor(Math.random() * files.length)
        : (previousIndex + 1) % files.length

    history[historyKey] = nextIndex
    fs.mkdirSync(path.dirname(mediaHistoryFile), { recursive: true })
    fs.writeFileSync(mediaHistoryFile, JSON.stringify(history, null, 2))

    return path.join(directory, files[nextIndex])
}

function generateVideoData() {
    const timestamp = Date.now()
    const randomNumber = Math.floor(Math.random() * 100000)

    return {
        title: `Automated Reel ${timestamp}-${randomNumber}`,
        description: `Discover useful dental care information in this automated reel ${timestamp}-${randomNumber}. Learn about preventive oral health, modern treatment options, and ways to maintain a healthy smile with professional dental guidance.`,
        hashtags: `#DentalCare #OralHealth #Automation #Test${randomNumber}`,
    }
}

async function openContentVideosPage(page) {
    await page.goto('/content-media-list')
    // await page.getByRole('link', { name: ' Sign in with organization' }).click();
    const newContentButton = page.locator('#new-content-btn')
    await newContentButton.waitFor({ state: 'visible', timeout: 30000 })
    return newContentButton
}

test('Login in the portal', async ({ page }) => {
    test.setTimeout(420000);
    const videoData = generateVideoData()
    const videoFile = getNextLocalFile(videosDirectory, ['.mp4', '.mov', '.avi', '.mkv', '.webm'], 'videoIndex')
    const thumbnailFile = getNextLocalFile(imagesDirectory, ['.jpg', '.jpeg', '.png', '.webp'], 'thumbnailIndex')

    // await page.goto('https://qa-growth-services2.whitecoats.com/login');
    // await page.getByRole('link', { name: ' Sign in with organization' }).click();
    await login(page)
    // await page.getByRole('textbox', { name: 'Username:' }).fill('deepthikkk@gmail.com');
    // await page.getByRole('textbox', { name: 'Password:' }).fill('qwertyui');
    // await page.getByRole('button', { name: 'Sign In' }).click();
    const testStartedAt = Date.now()
    const videoCodesBefore = await fetchVideoCodes(page)

    // Capture any code shown in a browser dialog (dialogs are still dismissed, as before)
    const codesFromDialog = []
    page.on('dialog', dialog => {
        console.log(`Dialog message: ${dialog.message()}`)
        codesFromDialog.push(...extractCodes(dialog.message()))
        dialog.dismiss().catch(() => {})
    })
    const newContentButton = await openContentVideosPage(page)
    await newContentButton.scrollIntoViewIfNeeded()
    await newContentButton.click()
    await page.getByRole('combobox', { name: 'Select Specialty' }).click();
    await page.getByRole('combobox', { name: 'Search' }).fill('Gener');
    await page.locator('#bs-select-11-15').click();
    await page.getByRole('combobox', { name: 'Select Condition' }).click();
    await page.locator('#bs-select-16-12').click();
    await page.getByRole('combobox', { name: 'Select Video Type' }).click();
    await page.locator('#bs-select-17-0').click();
    await page.locator('.card.card-body.p-2').first().fill(videoData.title);
    await page.locator('.card.card-body.p-2.mb-3.caption-edit.caption-description').fill(videoData.description);
    await page.locator('.card.card-body.p-2.mb-3.caption-edit.caption-hashtags').fill(videoData.hashtags);
    await page.getByRole('button', { name:'Choose File' }).first().setInputFiles(videoFile);
    await page.waitForTimeout(6000);
    await page.getByRole('button', { name: ' Submit' }).click();
    await page.locator('#thumbnail-upload').setInputFiles(thumbnailFile);
    await page.getByRole('button', { name: ' Submit' }).waitFor({
        state: 'visible',
        timeout: 150000
    });
    await page.getByRole('button', { name: ' Submit' }).click();
    // await page.waitForTimeout(25000);

    await page.getByText('Close').waitFor({
        state: 'visible',
        timeout: 150000
    });
    // The result popup may contain the code of the video that was just created
    const resultText = await page.locator('.modal.show, .modal.in, [role="dialog"], .swal2-popup')
        .filter({ hasText: 'Close' }).last().innerText().catch(() => '')
    console.log(`Video submit result: ${resultText.replace(/\s+/g, ' ').slice(0, 300)}`)
    const codesFromResult = extractCodes(resultText)

     await page.getByText('Close').click();
     await page.waitForTimeout(10000);

    // Record the code(s) of the video that was just created so MapRound.spec.js can put them in the Excel
    const foundCodes = keepCurrentMonthCodes([...new Set([...codesFromResult, ...codesFromDialog])])
    // A code seen in an earlier run can't belong to the video created now, so don't record it again
    const repeatedCodes = foundCodes.filter(c => isKnownCode('video', c))
    if (repeatedCodes.length > 0) {
        console.warn(`WARNING: popup shows code(s) already recorded in an earlier run, ignoring: ${repeatedCodes.join(', ')}`)
    }
    const capturedCodes = foundCodes.filter(c => !isKnownCode('video', c))
    // The Content Media List data (all pages) is the reliable source: the new video's code is the one
    // that wasn't there before. Watch it for the time left before this test's limit (keep 30s for the
    // steps below). The popup is only a fallback: it can show codes of other videos.
    const timeLeftMs = test.info().timeout - (Date.now() - testStartedAt) - 30000
    const waitMs = Math.min(60000, timeLeftMs)
    const codesFromList = waitMs > 0
        ? await waitForNewCodes(fetchVideoCodes, page, videoCodesBefore, { timeoutMs: waitMs })
        : []
    const newVideoCodes = codesFromList.length > 0 ? codesFromList : capturedCodes
    if (newVideoCodes.length === 0) {
        console.warn('WARNING: video was submitted but its code was not shown in the result popup and did not appear in the Content Media List')
    }
    addPendingCodes('video', newVideoCodes)
    console.log(`New video code(s) created: ${newVideoCodes.join(', ') || '(none captured)'}`)

    // Put every pending video code into the Video Excel now, so MapRound.spec.js uploads the latest codes
    await syncPendingCodesToExcel('video', 'Video Schedule')
});


test('Create video for custom doctor @custom', async ({ page }) => {
    test.setTimeout(420000);
    const videoData = generateVideoData()
    const videoFile = getNextLocalFile(videosDirectory, ['.mp4', '.mov', '.avi', '.mkv', '.webm'], 'videoIndex')
    const thumbnailFile = getNextLocalFile(imagesDirectory, ['.jpg', '.jpeg', '.png', '.webp'], 'thumbnailIndex')

    // await page.goto('https://qa-growth-services2.whitecoats.com/login');
    // await page.getByRole('link', { name: ' Sign in with organization' }).click();
    await login(page)
    // await page.getByRole('textbox', { name: 'Username:' }).fill('deepthikkk@gmail.com');
    // await page.getByRole('textbox', { name: 'Password:' }).fill('qwertyui');
    // await page.getByRole('button', { name: 'Sign In' }).click();
    const newContentButton = await openContentVideosPage(page)
    await newContentButton.scrollIntoViewIfNeeded()
    await newContentButton.click()
    await page.locator('#custom').click();
    await page.locator('button[data-id="user-select"]').click();
    await page.locator('#bs-select-18-1').click();
    await page.getByRole('combobox', { name: 'Select Specialty' }).click();
    await page.getByRole('combobox', { name: 'Search' }).fill('Gener');
    await page.locator('#bs-select-19-15').click();
    await page.getByRole('combobox', { name: 'Select Condition' }).click();
    await page.locator('#bs-select-23-4').click();
    await page.getByRole('combobox', { name: 'Select Video Type' }).click();
    await page.locator('#bs-select-24-0').click();
    await page.locator('.card.card-body.p-2').first().fill(videoData.title);
    await page.locator('.card.card-body.p-2.mb-3.caption-edit.caption-description').fill(videoData.description);
    await page.locator('.card.card-body.p-2.mb-3.caption-edit.caption-hashtags').fill(videoData.hashtags);
    await page.getByRole('button', { name:'Choose File' }).first().setInputFiles(videoFile);
    await page.waitForTimeout(6000);
    await page.getByRole('button', { name: ' Submit' }).click();
    await page.locator('#thumbnail-upload').setInputFiles(thumbnailFile);
    await page.getByRole('button', { name: ' Submit' }).waitFor({
        state: 'visible',
        timeout: 150000
    });
    await page.getByRole('button', { name: ' Submit' }).click();
    // await page.waitForTimeout(25000);

    await page.getByText('Close').waitFor({
        state: 'visible',
        timeout: 150000
    });
     await page.getByText('Close').click();
     await page.waitForTimeout(10000);
});


// Deletes MAX_DELETE videos from the Content Media List, one record at a time.
// Records are tried newest first: older records are mostly published reels, which can't be deleted.
// A record that can't be deleted is skipped and the next one is tried, until MAX_DELETE are deleted
// or every record has been tried. Each deletion is confirmed against the list's data.
// test('delete the video @dele', async ({ page }) => {
//     const MAX_DELETE = 10
//     test.setTimeout(30 * 60 * 1000);   // trying every record can take a while

//     const listUrl = 'https://qa-growth-services2.whitecoats.com/content-media-list'
//     const viewButtons = page.locator('button.view-media[data-video-attachment-id]')
//     const modal = page.locator('#view-content-modal')

//     // Accept the delete confirmation. Registered before any click: a dialog without a handler
//     // is dismissed automatically, which cancels the delete.
//     const dialogMessages = []
//     page.on('dialog', dialog => {
//         dialogMessages.push(dialog.message())
//         dialog.accept().catch(() => {})
//     })

//     async function listedIds() {
//         return viewButtons.evaluateAll(buttons => buttons.map(b => b.dataset.videoAttachmentId))
//     }

//     async function idsInData() {
//         return new Set((await fetchAllMediaItems(page)).map(i => String(i.id)))
//     }

//     // Opens the list and scrolls (10 more records load each time) until this record's View button
//     // is on the page (true), or scrolling loads nothing new (false)
//     async function showRecord(id) {
//         await page.goto(listUrl)
//         await page.waitForLoadState('domcontentloaded')
//         await viewButtons.first().waitFor({ state: 'visible', timeout: 30000 }).catch(() => {})

//         for (let scrolls = 0; scrolls <= 100; scrolls++) {
//             const ids = await listedIds()
//             if (ids.includes(id)) return true

//             const countBefore = ids.length
//             await page.mouse.wheel(0, 20000)
//             await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
//             const grew = await page.waitForFunction(
//                 count => document.querySelectorAll('button.view-media[data-video-attachment-id]').length > count,
//                 countBefore,
//                 { timeout: 8000 }
//             ).then(() => true).catch(() => false)
//             if (!grew) return false
//         }
//         return false
//     }

//     await page.goto('https://qa-growth-services2.whitecoats.com/');
//     await page.getByRole('textbox', { name: 'Username:' }).fill('deepthikkk@gmail.com');
//     await page.getByRole('textbox', { name: 'Password:' }).fill('qwertyui');
//     await page.getByRole('button', { name: 'Sign In' }).click();
//     await page.waitForURL(url => !url.pathname.includes('/login'), { timeout: 30000 })

//     // Every record, newest first
//     const candidates = (await fetchAllMediaItems(page)).map(i => String(i.id)).reverse()
//     console.log(`${candidates.length} records on the Content Media List; trying newest first`)

//     const deleted = []
//     const skipped = new Map()   // id -> reason

//     for (const id of candidates) {
//         if (deleted.length >= MAX_DELETE) break

//         // 1. Find and open this record
//         if (!(await showRecord(id))) {
//             skipped.set(id, 'not found on the page')
//             console.log(`Video ${id}: skipped (not found on the page)`)
//             continue
//         }
//         const viewButton = page.locator(`button.view-media[data-video-attachment-id="${id}"]`)
//         await viewButton.scrollIntoViewIfNeeded()
//         await viewButton.click()
//         await modal.waitFor({ state: 'visible', timeout: 15000 })
//         const deleteButton = modal.locator('#video-delete-btn')
//         if (!(await deleteButton.isVisible().catch(() => false))) {
//             skipped.set(id, 'no Delete button')
//             console.log(`Video ${id}: skipped (no Delete button)`)
//             continue
//         }

//         // 2. Delete it
//         dialogMessages.length = 0
//         await deleteButton.click()
//         await page.waitForTimeout(2000)

//         const pageError = await page.getByText('Unable to delete published reel.').isVisible().catch(() => false)
//         const dialogError = dialogMessages.find(m => /unable|cannot|can't|error|fail/i.test(m))

//         // 3. Confirm against the list's data; give a slow delete one more chance before deciding
//         let stillThere = (await idsInData()).has(id)
//         if (stillThere && !pageError && !dialogError) {
//             await page.waitForTimeout(3000)
//             stillThere = (await idsInData()).has(id)
//         }

//         if (!stillThere) {
//             deleted.push(id)
//             console.log(`Video ${id}: deleted (${deleted.length}/${MAX_DELETE})`)
//         } else {
//             const reason = pageError ? 'published reel' : dialogError || 'still on the list after delete'
//             skipped.set(id, reason)
//             console.log(`Video ${id}: not deleted (${reason}), trying the next record`)
//         }
//     }

//     console.log(`Deleted ${deleted.length} video(s): ${deleted.join(', ') || '(none)'}`)
//     if (skipped.size > 0) {
//         console.log(`Skipped ${skipped.size}: ${[...skipped].map(([i, r]) => `${i} (${r})`).join(', ')}`)
//     }

//     // The goal is MAX_DELETE deletions; fail with the reason if it wasn't reached
//     if (deleted.length < MAX_DELETE) {
//         const tried = deleted.length + skipped.size
//         throw new Error(
//             `Deleted only ${deleted.length} of ${MAX_DELETE} videos: all ${tried} records on the list were tried ` +
//             `and the rest can't be deleted (${[...new Set(skipped.values())].join(', ')}).`)
//     }
// });
