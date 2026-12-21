import { test } from '@playwright/test'
import { login } from './helpers/session.js'
import fs from 'node:fs'
import XLSX from 'xlsx'
import ExcelJS from 'exceljs'
import path from 'node:path'
import { fetchFeedCodes, fetchVideoCodes, loadPendingCodes, removePendingCodes, writeCodesToExcel, printExcelCodes, automationDataDir } from './helpers/codes.js'

const mappedFeedsTemplate = 'C:\\Users\\DeepthiKonchada\\Downloads\\mapped-feeds-template.xlsx'
const videoScheduleTemplate = 'C:\\Users\\DeepthiKonchada\\Downloads\\video-schedule-template.xlsx'
const gmbCreativeDirectory = 'C:\\Users\\DeepthiKonchada\\Downloads\\GMB'
const smCreativeDirectory = 'C:\\Users\\DeepthiKonchada\\Downloads\\SM'
const creativeHistoryFile = 'C:\\Users\\DeepthiKonchada\\Downloads\\GC_New\\test-results\\creative-history.json'

// ─── Codes already uploaded in earlier runs ────────────────────────────────────

const mappedFeedCodesCache = path.join(automationDataDir, 'mapped-feed-codes.json')
const mappedVideoCodesCache = path.join(automationDataDir, 'mapped-video-codes.json')

function loadCache(filePath) {
    if (!fs.existsSync(filePath)) return new Set()
    try {
        return new Set(JSON.parse(fs.readFileSync(filePath, 'utf8')))
    } catch {
        return new Set()
    }
}

function saveCache(filePath, codes) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true })
    fs.writeFileSync(filePath, JSON.stringify([...codes], null, 2))
}

async function saveWorkbookWithRetry(workbook, targetFile) {
    const tempFile = `${targetFile}.tmp.xlsx`
    await workbook.xlsx.writeFile(tempFile)

    // Retry in case Excel has the file open briefly
    for (let attempt = 1; attempt <= 5; attempt++) {
        try {
            fs.renameSync(tempFile, targetFile)
            break
        } catch (err) {
            if (attempt === 5) throw err
            await new Promise(r => setTimeout(r, 1000 * attempt))
        }
    }
}

// ─── PE (mapped feeds) Excel update ───────────────────────────────────────────

// One row per code. Every row is a copy of row 2 of the current file; only Publish Code changes.
async function updateMappedFeedsTemplate(codesToWrite) {
    if (!fs.existsSync(mappedFeedsTemplate)) {
        throw new Error(`Workbook not found: ${mappedFeedsTemplate}`)
    }

    const sourceWorkbook = new ExcelJS.Workbook()
    await sourceWorkbook.xlsx.readFile(mappedFeedsTemplate)

    const sourceSheet = sourceWorkbook.worksheets[0]
    if (!sourceSheet) throw new Error('Excel sheet is missing')
    if (sourceSheet.rowCount < 2) throw new Error('Excel row 2 (template row) is missing — restore the original template file')

    const headerValues = sourceSheet.getRow(1).values
    // row.values is 1-based, so the index found here is already the Excel column number
    const publishCodeColumn = headerValues.findIndex(h => /publish.?code/i.test(String(h || '')))
    if (publishCodeColumn === -1) throw new Error('Publish Code column not found in row 1')

    const templateRowValues = sourceSheet.getRow(2).values

    const cleanWorkbook = new ExcelJS.Workbook()
    cleanWorkbook.creator = 'Growth Console Automation'
    cleanWorkbook.created = new Date()

    const cleanSheet = cleanWorkbook.addWorksheet(sourceSheet.name)
    cleanSheet.addRow(headerValues.slice(1).map(v => v ?? ''))

    for (const code of codesToWrite) {
        const newRow = templateRowValues.slice(1).map(v => v ?? '')
        newRow[publishCodeColumn - 1] = code
        cleanSheet.addRow(newRow)
    }

    cleanSheet.getRow(1).eachCell(cell => {
        cell.font = { bold: true }
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9EAF7' } }
    })
    for (let col = 1; col <= cleanSheet.columnCount; col++) {
        cleanSheet.getColumn(col).width = 20
    }

    await saveWorkbookWithRetry(cleanWorkbook, mappedFeedsTemplate)
    return codesToWrite
}

function markFeedCodesAsUploaded(codes) {
    const cache = loadCache(mappedFeedCodesCache)
    for (const c of codes) cache.add(c)
    saveCache(mappedFeedCodesCache, cache)
}

// ─── Video Excel update ────────────────────────────────────────────────────────

// One row per code. Every row is a copy of row 2 of the current file; only the Code column changes
// (publish date/time are cleared so old schedule values don't carry over).
async function updateVideoScheduleTemplate(codesToWrite) {
    if (!fs.existsSync(videoScheduleTemplate)) {
        throw new Error(`Workbook not found: ${videoScheduleTemplate}`)
    }

    const sourceWorkbook = new ExcelJS.Workbook()
    await sourceWorkbook.xlsx.readFile(videoScheduleTemplate)

    const sourceSheet = sourceWorkbook.worksheets[0]
    if (!sourceSheet) throw new Error('Video template sheet is missing')
    if (sourceSheet.rowCount < 2) throw new Error('Video Excel row 2 (template row) is missing — restore the original template file')

    const headerValues = sourceSheet.getRow(1).values
    const headerNames = headerValues.slice(1).map(v => String(v || '').trim())
    const codeIndex = headerNames.findIndex(h => /^(code|video.?code)$/i.test(h))
    if (codeIndex === -1) throw new Error('Code/Video Code column not found in row 1')

    const templateRowValues = sourceSheet.getRow(2).values

    const cleanWorkbook = new ExcelJS.Workbook()
    cleanWorkbook.creator = 'Growth Console Automation'
    cleanWorkbook.created = new Date()

    const cleanSheet = cleanWorkbook.addWorksheet(sourceSheet.name)
    cleanSheet.addRow(headerValues.slice(1).map(v => v ?? ''))

    for (const code of codesToWrite) {
        const newRow = templateRowValues.slice(1).map(v => v ?? '')
        for (let i = 0; i < headerNames.length; i++) {
            if (/publish.?date/i.test(headerNames[i]) || /publish.?time/i.test(headerNames[i])) {
                newRow[i] = ''
            }
        }
        newRow[codeIndex] = code
        cleanSheet.addRow(newRow)
    }

    cleanSheet.getRow(1).eachCell(cell => {
        cell.font = { bold: true }
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9EAF7' } }
    })
    for (let col = 1; col <= cleanSheet.columnCount; col++) {
        cleanSheet.getColumn(col).width = 20
    }

    await saveWorkbookWithRetry(cleanWorkbook, videoScheduleTemplate)
    return codesToWrite
}

function markVideoCodesAsUploaded(codes) {
    const cache = loadCache(mappedVideoCodesCache)
    for (const c of codes) cache.add(c.toUpperCase())
    saveCache(mappedVideoCodesCache, cache)
}

// ─── Verify & log what's in the Excel before upload ───────────────────────────

function verifyExcelBeforeUpload(filePath, codeColumnPattern, label) {
    const wb = XLSX.readFile(filePath)
    const sheet = wb.Sheets[wb.SheetNames[0]]
    const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' })

    const codeHeader = Object.keys(rows[0] || {}).find(h => codeColumnPattern.test(h))
    if (!codeHeader) {
        console.warn(`[${label}] WARNING: code column not found in Excel — aborting upload verification`)
        return []
    }

    const codes = rows
        .map(row => String(row[codeHeader] || '').trim())
        .filter(Boolean)

    console.log(`\n[${label}] ✅ Excel ready to upload — ${codes.length} code(s):`)
    codes.forEach((c, i) => console.log(`  ${i + 1}. ${c}`))
    console.log('')

    return codes
}

// ─── Shared helpers ────────────────────────────────────────────────────────────

function readPublishCodes(workbookPath) {
    const workbook = XLSX.readFile(workbookPath)
    const sheet = workbook.Sheets[workbook.SheetNames[0]]
    const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' })
    return {
        workbook, sheet, rows,
        publishCodeHeader: Object.keys(rows[0] || {}).find(h => /publish.?code/i.test(h)) || 'Publish Code'
    }
}

function generateFutureDateTime(daysAhead = 1) {
    const d = new Date()
    d.setDate(d.getDate() + daysAhead)
    d.setMinutes(d.getMinutes() + 30)
    return [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, '0'),
        String(d.getDate()).padStart(2, '0')
    ].join('-') + 'T' + [
        String(d.getHours()).padStart(2, '0'),
        String(d.getMinutes()).padStart(2, '0')
    ].join(':')
}

function getNextCreative(directory, historyKey) {
    const extensions = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp'])
    const files = fs.readdirSync(directory)
        .filter(f => extensions.has(path.extname(f).toLowerCase()))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))

    if (files.length === 0) throw new Error(`No creative images found in ${directory}`)

    let history = {}
    if (fs.existsSync(creativeHistoryFile)) {
        try { history = JSON.parse(fs.readFileSync(creativeHistoryFile, 'utf8')) } catch { history = {} }
    }

    const prev = history[historyKey]
    const next = prev === undefined ? Math.floor(Math.random() * files.length) : (prev + 1) % files.length

    history[historyKey] = next
    fs.mkdirSync(path.dirname(creativeHistoryFile), { recursive: true })
    fs.writeFileSync(creativeHistoryFile, JSON.stringify(history, null, 2))

    return path.join(directory, files[next])
}

async function openFirstMappedFeedForEdit(page) {
    const table = page.locator('table').filter({
        has: page.getByRole('columnheader', { name: /Comments/i })
    }).first()

    await table.waitFor({ state: 'visible', timeout: 30000 })

    const headerTexts = await table.locator('thead th').allTextContents()
    const commentIndex = headerTexts.findIndex(h => /comments/i.test(h))
    if (commentIndex === -1) throw new Error('Comments column not found in Mapped Feeds table')

    const firstRow = table.locator('tbody tr').first()
    await firstRow.waitFor({ state: 'visible', timeout: 30000 })

    const commentCell = firstRow.locator('td').nth(commentIndex)
    await commentCell.scrollIntoViewIfNeeded()
    await commentCell.hover()

    const editControl = firstRow.locator('button, a, link').filter({ hasText: /^\s*Edit\s*$/i }).first()
    await editControl.waitFor({ state: 'visible', timeout: 15000 })
    await editControl.click()
}

async function openPublishContentMenu(page) {
    await page.goto('/mappedFeeds')
    await page.waitForLoadState('domcontentloaded')
    await page.waitForURL(/\/mappedFeeds(?:\/)?(?:\?.*)?$/, { timeout: 30000 })

    await page.waitForFunction(() =>
        window.location.pathname.includes('/mappedFeeds') &&
        (document.querySelector('table') !== null || document.body?.innerText.includes('Mapped Feeds'))
        , null, { timeout: 30000 })

    await page.locator('table').first().waitFor({ state: 'visible', timeout: 30000 }).catch(() => { })
}

async function openAutoVideoRoundRobin(page) {
    await page.goto('/user-content-media-list')
    await page.waitForLoadState('domcontentloaded')

    const newButton = page.locator('#new-user-content-btn')
    await newButton.waitFor({ state: 'visible', timeout: 30000 })
    await newButton.scrollIntoViewIfNeeded()
    await newButton.click({ trial: false, timeout: 30000 }).catch(async () => {
        await newButton.dispatchEvent('click')
    })

    await page.locator('#round-robin-tab').waitFor({ state: 'visible', timeout: 30000 }).catch(async () => {
        await page.getByRole('tab', { name: /Round Robin/i }).waitFor({ state: 'visible', timeout: 30000 })
    })
}

async function openAutoVideoExcelUpload(page) {
    await page.goto('/user-content-media-list')
    await page.waitForLoadState('domcontentloaded')

    const newButton = page.locator('#new-user-content-btn')
    await newButton.waitFor({ state: 'visible', timeout: 30000 })
    await newButton.scrollIntoViewIfNeeded()
    await newButton.click({ trial: false, timeout: 30000 }).catch(async () => {
        await newButton.dispatchEvent('click')
    })

    await page.locator('#excel-tab').waitFor({ state: 'visible', timeout: 30000 }).catch(async () => {
        await page.getByRole('tab', { name: /Excel Upload/i }).waitFor({ state: 'visible', timeout: 30000 })
    })
}

// Newest unused feed code, preferring the specialty the manual-mapping tests select.
// Codes look like Y26_M11_C_GP_AC_..., where the 4th part is the specialty (GP = General Physician).
function pickUnusedFeedCode(feedListCodes, usedCodes, specialtyCode = 'GP') {
    const unused = feedListCodes.filter(c => !usedCodes.has(c))
    const sameSpecialty = unused.find(c => c.split('_')[3] === specialtyCode)
    const code = sameSpecialty || unused[0]

    if (!code) {
        throw new Error(
            `No unused feed code found: all ${feedListCodes.length} codes on the Feed List are already mapped, ` +
            'uploaded or reserved for the Excel upload. Create a new feed (run login.spec.js) and retry.')
    }
    if (!sameSpecialty) {
        console.warn(`WARNING: no unused ${specialtyCode} feed code left, using ${code}, which may not match the selected specialty`)
    }
    return code
}

// ─── Tests ─────────────────────────────────────────────────────────────────────

test('test @singlefeed', async ({ page }) => {
    test.setTimeout(120000)

    await login(page)
    // await page.getByRole('textbox', { name: 'Username:' }).fill('deepthikkk@gmail.com')
    // await page.getByRole('textbox', { name: 'Password:' }).fill('qwertyui')
    // await page.getByRole('button', { name: 'Sign In' }).click()

    const feedListCodes = await fetchFeedCodes(page)

    if (!fs.existsSync(mappedFeedsTemplate)) throw new Error(`Workbook not found: ${mappedFeedsTemplate}`)

    const { rows, publishCodeHeader } = readPublishCodes(mappedFeedsTemplate)
    const usedCodes = new Set([
        ...rows.map(r => String(r[publishCodeHeader] || '').trim()).filter(Boolean),
        ...loadCache(mappedFeedCodesCache),
        ...loadPendingCodes().feed,   // reserved for the Excel upload
    ])

    const unusedCode = pickUnusedFeedCode(feedListCodes, usedCodes)

    await login(page)
    await openPublishContentMenu(page)
    await page.getByRole('button', { name: ' Map Feed Codes' }).click()
    await page.getByRole('tab', { name: ' Manual Mapping' }).click()
    await page.getByLabel('Specialty').selectOption('General Physician')
    await page.getByRole('textbox', { name: 'Feed Code' }).fill(unusedCode)
    await page.locator('#round-robin-scheduled-date-input').fill(generateFutureDateTime(1))
    await page.getByRole('button', { name: 'Add' }).click()
    await page.getByRole('button', { name: ' Map Round Robin' }).click()

    markFeedCodesAsUploaded([unusedCode])   // so the next run doesn't pick it again
    console.log(`Mapped feed code: ${unusedCode}`)
})

test('PEexcel upload @excel', async ({ page }) => {
    test.setTimeout(180000)

    // 1. Feed codes created by login.spec.js that are waiting to be uploaded
    const pendingFeedCodes = loadPendingCodes().feed
    if (pendingFeedCodes.length === 0) {
        console.log('No pending feed codes. Run login.spec.js first, it records the feed code it creates.')
        return
    }

    await login(page)
    // await page.getByRole('textbox', { name: 'Username:' }).fill('deepthikkk@gmail.com')
    // await page.getByRole('textbox', { name: 'Password:' }).fill('qwertyui')
    // await page.getByRole('button', { name: 'Sign In' }).click()

    // 2. Drop codes already uploaded in an earlier run (they are not unused any more)
    const alreadyUploaded = loadCache(mappedFeedCodesCache)
    const alreadyDone = pendingFeedCodes.filter(c => alreadyUploaded.has(c))
    if (alreadyDone.length > 0) removePendingCodes('feed', alreadyDone)

    const codesToWrite = pendingFeedCodes.filter(c => !alreadyUploaded.has(c))
    if (codesToWrite.length === 0) {
        console.log('All pending feed codes were already uploaded — skipping.')
        return
    }

    // 3. Reconfirm against the live Feed List (warning only; the list may show just the latest page)
    const liveFeedCodes = new Set(await fetchFeedCodes(page))
    const notListed = codesToWrite.filter(c => !liveFeedCodes.has(c))
    if (notListed.length > 0) console.warn(`Not on the visible Feed List page (still uploading): ${notListed.join(', ')}`)

    // 4. Make sure the Excel holds exactly these codes, then print it
    await writeCodesToExcel('feed', codesToWrite)
    const codesInExcel = printExcelCodes('feed', 'PE Mapped Feeds')
    const missingInExcel = codesToWrite.filter(c => !codesInExcel.includes(c))
    if (missingInExcel.length > 0) throw new Error(`Codes missing from the Excel: ${missingInExcel.join(', ')}`)

    // 5. Upload
    await openPublishContentMenu(page)
    await page.getByRole('button', { name: ' Map Feed Codes' }).click()
    // await page.pause()
    await page.getByRole('button', { name: 'Excel File' }).setInputFiles(mappedFeedsTemplate)
    await page.getByRole('button', { name: ' Upload' }).click()
    await page.getByRole('button', { name: 'Done' }).waitFor({ state: 'visible', timeout: 60000 })
    await page.getByRole('button', { name: 'Done' }).click()

    // 6. Mark as uploaded and clear from the pending list
    markFeedCodesAsUploaded(codesToWrite)
    removePendingCodes('feed', codesToWrite)
    console.log(`Uploaded ${codesToWrite.length} feed code(s): ${codesToWrite.join(', ')}`)
})

test('Video test @videomanualnew', async ({ page }) => {
    test.setTimeout(120000)

    await login(page)
    // await page.getByRole('textbox', { name: 'Username:' }).fill('deepthikkk@gmail.com')
    // await page.getByRole('textbox', { name: 'Password:' }).fill('qwertyui')
    // await page.getByRole('button', { name: 'Sign In' }).click()

    const videoCodes = await fetchVideoCodes(page)

    if (!fs.existsSync(videoScheduleTemplate)) throw new Error(`Workbook not found: ${videoScheduleTemplate}`)

    const wb = XLSX.readFile(videoScheduleTemplate)
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' })
    const codeHeader = Object.keys(rows[0] || {}).find(h => /^(code|video.?code)$/i.test(String(h).trim()))
    if (!codeHeader) throw new Error('Code column not found in video workbook')

    const pendingVideoCodes = new Set(loadPendingCodes().video)   // reserved for the Excel upload
    const usedCodes = new Set([
        ...rows.map(r => String(r[codeHeader] || '').trim()).filter(Boolean),
        ...loadCache(mappedVideoCodesCache),
        ...pendingVideoCodes,
    ].map(c => c.toUpperCase()))

    let unusedCode = videoCodes.map(c => c.toUpperCase()).find(c => !usedCodes.has(c))

    if (!unusedCode) {
        // All codes present — use the most recently fetched one
        unusedCode = videoCodes.find(c => !pendingVideoCodes.has(c))?.toUpperCase()
        if (unusedCode) console.log(`All video codes mapped — using latest: ${unusedCode}`)
    }

    if (!unusedCode) throw new Error('No video code could be fetched')

    await openAutoVideoRoundRobin(page)
    await page.locator('#round-robin-tab').click()
    await page.locator('#rr-specialty-select').waitFor({ state: 'visible', timeout: 15000 }).catch(async () => {
        await page.locator('[id*="specialty"]').filter({ hasText: '' }).first().waitFor({ state: 'visible', timeout: 15000 })
    })
    await page.locator('#rr-specialty-select, select[id*="specialty"]').first().selectOption('General Physician')
    await page.locator('#rr-scheduled-date-input').fill(generateFutureDateTime(1))
    await page.getByRole('textbox', { name: 'Video Code', exact: true }).fill(unusedCode)
    await page.getByRole('button', { name: 'Add' }).click()
    await page.getByLabel('Round Robin').getByText('Skip Intro & Outro').click()
    await page.getByRole('button', { name: ' Map Round Robin' }).click()

    markVideoCodesAsUploaded([unusedCode])   // so the next run doesn't pick it again
    console.log(`Mapped video code: ${unusedCode}`)
})

test('excel upload @videoexcel', async ({ page }) => {
    test.setTimeout(180000)

    // 1. Video codes created by VideoContetn.spec.js that are waiting to be uploaded
    const pendingVideoCodes = loadPendingCodes().video
    if (pendingVideoCodes.length === 0) {
        console.log('No pending video codes. Run VideoContetn.spec.js first, it records the video code it creates.')
        return
    }

    await login(page)
    // await page.getByRole('textbox', { name: 'Username:' }).fill('deepthikkk@gmail.com')
    // await page.getByRole('textbox', { name: 'Password:' }).fill('qwertyui')
    // await page.getByRole('button', { name: 'Sign In' }).click()

    // 2. Drop codes already uploaded in an earlier run (they are not unused any more)
    const alreadyUploaded = loadCache(mappedVideoCodesCache)
    const alreadyDone = pendingVideoCodes.filter(c => alreadyUploaded.has(c))
    if (alreadyDone.length > 0) removePendingCodes('video', alreadyDone)

    const codesToWrite = pendingVideoCodes.filter(c => !alreadyUploaded.has(c))
    if (codesToWrite.length === 0) {
        console.log('All pending video codes were already uploaded — skipping.')
        return
    }

    // 3. Reconfirm against the live Content Media List (warning only; new videos may not be listed yet)
    const liveVideoCodes = new Set(await fetchVideoCodes(page))
    const notListed = codesToWrite.filter(c => !liveVideoCodes.has(c))
    if (notListed.length > 0) console.warn(`Not on the Content Media List yet (still uploading): ${notListed.join(', ')}`)

    // 4. Make sure the Excel holds exactly these codes, then print it
    await writeCodesToExcel('video', codesToWrite)
    const codesInExcel = printExcelCodes('video', 'Video Schedule')
    const missingInExcel = codesToWrite.filter(c => !codesInExcel.includes(c))
    if (missingInExcel.length > 0) throw new Error(`Codes missing from the Excel: ${missingInExcel.join(', ')}`)

    // 5. Upload
    await openAutoVideoExcelUpload(page)
    await page.getByRole('button', { name: 'Excel File' }).setInputFiles(videoScheduleTemplate)
    // await page.pause()
    await page.getByLabel('Excel Upload').locator('label').filter({ hasText: 'Skip Intro & Outro' }).click()

    // 6. Mark as uploaded and clear from the pending list
    markVideoCodesAsUploaded(codesToWrite)
    removePendingCodes('video', codesToWrite)
    console.log(`Uploaded ${codesToWrite.length} video code(s): ${codesToWrite.join(', ')}`)
})

test('Edit Mapped feed @editfeed', async ({ page }) => {
    test.setTimeout(120000)

    await login(page)
    // await page.getByRole('textbox', { name: 'Username:' }).fill('deepthikkk@gmail.com')
    // await page.getByRole('textbox', { name: 'Password:' }).fill('qwertyui')
    // await page.getByRole('button', { name: 'Sign In' }).click()

    const feedListCodes = await fetchFeedCodes(page)

    if (!fs.existsSync(mappedFeedsTemplate)) throw new Error(`Workbook not found: ${mappedFeedsTemplate}`)

    const { rows, publishCodeHeader } = readPublishCodes(mappedFeedsTemplate)
    const usedCodes = new Set([
        ...rows.map(r => String(r[publishCodeHeader] || '').trim()).filter(Boolean),
        ...loadCache(mappedFeedCodesCache),
        ...loadPendingCodes().feed,   // reserved for the Excel upload
    ].map(c => c.toUpperCase()))
    const unusedCode = pickUnusedFeedCode(feedListCodes.map(c => c.toUpperCase()), usedCodes)

    await login(page)
    await openPublishContentMenu(page)
    await page.getByRole('button', { name: ' Map Feed Codes' }).click()
    await page.getByRole('tab', { name: ' Manual Mapping' }).click()
    await page.getByLabel('Specialty').selectOption('General Physician')
    await page.getByRole('textbox', { name: 'Feed Code' }).fill(unusedCode)
    await page.locator('#round-robin-scheduled-date-input').fill(generateFutureDateTime(1))
    await page.getByRole('button', { name: 'Add' }).click()
    await page.getByRole('button', { name: ' Map Round Robin' }).click()

    markFeedCodesAsUploaded([unusedCode])   // so the next run doesn't pick it again
    console.log(`Mapped feed code: ${unusedCode}`)
})

test('Edit Mapped feed and upload new creative @editfeed', async ({ page }) => {
    test.setTimeout(120000)

    const gmbCreative = getNextCreative(gmbCreativeDirectory, 'gmbCreativeIndex')
    const smCreative = getNextCreative(smCreativeDirectory, 'smCreativeIndex')

    await login(page)
    // await page.getByRole('textbox', { name: 'Username:' }).fill('deepthikkk@gmail.com')
    // await page.getByRole('textbox', { name: 'Password:' }).fill('qwertyui')
    // await page.getByRole('button', { name: 'Sign In' }).click()
    await openPublishContentMenu(page)
    await openFirstMappedFeedForEdit(page)
    await page.locator('#gmb-creative-upload').setInputFiles(gmbCreative)
    await page.locator('#fb-creative-upload').setInputFiles(smCreative)
    await page.getByRole('button', { name: ' Save' }).click()

    console.log(`Uploaded GMB creative: ${gmbCreative}`)
    console.log(`Uploaded SM creative: ${smCreative}`)
})

test('Edit Mapped feed with schedule date @editfeed', async ({ page }) => {
    await login(page)
    // await page.getByRole('textbox', { name: 'Username:' }).fill('deepthikkk@gmail.com')
    // await page.getByRole('textbox', { name: 'Password:' }).fill('qwertyui')
    // await page.getByRole('button', { name: 'Sign In' }).click()
    await openPublishContentMenu(page)
    await openFirstMappedFeedForEdit(page)
    await page.getByRole('textbox', { name: 'Scheduled Date/Time' }).fill(generateFutureDateTime(1))
    await page.getByRole('button', { name: ' Save' }).click()
})
