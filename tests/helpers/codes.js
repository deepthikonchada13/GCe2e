import fs from 'node:fs'
import path from 'node:path'
import ExcelJS from 'exceljs'
import XLSX from 'xlsx'

export const mappedFeedsTemplate = 'C:\\Users\\DeepthiKonchada\\Downloads\\mapped-feeds-template.xlsx'
export const videoScheduleTemplate = 'C:\\Users\\DeepthiKonchada\\Downloads\\video-schedule-template.xlsx'

export const codePatterns = {
    feed: /publish.?code/i,
    video: /^(code|video.?code)$/i,
}

const excelFiles = {
    feed: mappedFeedsTemplate,
    video: videoScheduleTemplate,
}

// Rewrites the Excel with one row per code. Every row is a copy of row 2; only the code column changes.
// For the video file, Publish Date/Time are cleared so old schedule values don't carry over.
export async function writeCodesToExcel(kind, codes) {
    const filePath = excelFiles[kind]
    if (!fs.existsSync(filePath)) throw new Error(`Workbook not found: ${filePath}`)
    if (codes.length === 0) return

    const source = new ExcelJS.Workbook()
    await source.xlsx.readFile(filePath)
    const sheet = source.worksheets[0]
    if (!sheet || sheet.rowCount < 2) throw new Error(`Row 2 (template row) is missing in ${filePath}`)

    const headerNames = sheet.getRow(1).values.slice(1).map(v => String(v ?? '').trim())
    const codeIndex = headerNames.findIndex(h => codePatterns[kind].test(h))
    if (codeIndex === -1) throw new Error(`Code column not found in row 1 of ${filePath}`)

    const templateRow = sheet.getRow(2).values.slice(1)

    const out = new ExcelJS.Workbook()
    out.creator = 'Growth Console Automation'
    const outSheet = out.addWorksheet(sheet.name)
    outSheet.addRow(sheet.getRow(1).values.slice(1).map(v => v ?? ''))

    for (const code of codes) {
        const row = headerNames.map((_, i) => templateRow[i] ?? '')
        if (kind === 'video') {
            headerNames.forEach((h, i) => {
                if (/publish.?(date|time)/i.test(h)) row[i] = ''
            })
        }
        row[codeIndex] = code
        outSheet.addRow(row)
    }

    outSheet.getRow(1).eachCell(cell => {
        cell.font = { bold: true }
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9EAF7' } }
    })
    for (let col = 1; col <= outSheet.columnCount; col++) outSheet.getColumn(col).width = 20

    const tempFile = `${filePath}.tmp.xlsx`
    await out.xlsx.writeFile(tempFile)
    for (let attempt = 1; attempt <= 5; attempt++) {
        try {
            fs.renameSync(tempFile, filePath)
            break
        } catch (err) {
            if (attempt === 5) throw new Error(`Could not save ${filePath}. Close it in Excel and retry. (${err.message})`)
            await new Promise(r => setTimeout(r, 1000 * attempt))
        }
    }
}

// Reads the codes back from the saved Excel file
export function readCodesFromExcel(kind) {
    const wb = XLSX.readFile(excelFiles[kind])
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' })
    const header = Object.keys(rows[0] || {}).find(h => codePatterns[kind].test(String(h).trim()))
    if (!header) return []
    return rows.map(r => String(r[header] || '').trim()).filter(Boolean)
}

export function printExcelCodes(kind, label) {
    const codes = readCodesFromExcel(kind)
    console.log(`\n[${label}] Excel ${excelFiles[kind]} now contains ${codes.length} code(s):`)
    codes.forEach((c, i) => console.log(`  ${i + 1}. ${c}`))
    console.log('')
    return codes
}

// Writes every pending code of this kind to the Excel, then prints the file contents
export async function syncPendingCodesToExcel(kind, label) {
    const pending = loadPendingCodes()[kind]
    if (pending.length === 0) {
        console.log(`[${label}] No pending ${kind} codes, Excel left unchanged.`)
        return []
    }
    await writeCodesToExcel(kind, pending)
    const inExcel = printExcelCodes(kind, label)
    const missing = pending.filter(c => !inExcel.includes(c))
    if (missing.length > 0) throw new Error(`[${label}] Codes missing from Excel after save: ${missing.join(', ')}`)
    return inExcel
}

const codeRegex = /[A-Z]\d{2}_M\d+_[A-Z]_[A-Z0-9]+(?:_[A-Z0-9]+)*_V\d+/gi

export function extractCodes(text) {
    return [...new Set(String(text || '').toUpperCase().match(codeRegex) || [])]
}

// Codes start with Y<yy>_M<mm>_ (e.g. Y26_M11_). A page can contain older codes too, so when
// several are found, keep only the ones created this month.
export function keepCurrentMonthCodes(codes) {
    const now = new Date()
    // Match both zero-padded (M11) and non-padded (M11) month formats
    const month = now.getMonth() + 1
    const year = String(now.getFullYear()).slice(-2)
    const prefixes = [
        `Y${year}_M${String(month).padStart(2, '0')}_`,
        `Y${year}_M${month}_`,
    ]
    const current = codes.filter(c => prefixes.some(p => c.startsWith(p)))
    return current.length > 0 ? current : codes
}

// Codes created by login.spec.js / VideoContetn.spec.js are recorded here.
// MapRound.spec.js reads them, writes them to the Excel files, and clears them after upload.
// Not in test-results/: Playwright empties that folder at the start of every run.
export const automationDataDir = 'C:\\Users\\DeepthiKonchada\\Downloads\\GC_New\\automation-data'
const pendingCodesFile = path.join(automationDataDir, 'pending-codes.json')

export function loadPendingCodes() {
    try {
        const data = JSON.parse(fs.readFileSync(pendingCodesFile, 'utf8'))
        return { feed: data.feed || [], video: data.video || [] }
    } catch {
        return { feed: [], video: [] }
    }
}

function savePendingCodes(data) {
    fs.mkdirSync(path.dirname(pendingCodesFile), { recursive: true })
    fs.writeFileSync(pendingCodesFile, JSON.stringify(data, null, 2))
}

export function addPendingCodes(kind, codes) {
    const data = loadPendingCodes()
    for (const code of codes) {
        if (!data[kind].includes(code)) data[kind].push(code)
    }
    savePendingCodes(data)
}

export function removePendingCodes(kind, codes) {
    const data = loadPendingCodes()
    const remove = new Set(codes)
    data[kind] = data[kind].filter(code => !remove.has(code))
    savePendingCodes(data)
}

// True if the code was already recorded in an earlier run (pending or uploaded), i.e. it is not new.
export function isKnownCode(kind, code) {
    if (loadPendingCodes()[kind].includes(code)) return true
    const uploadedFile = path.join(automationDataDir, kind === 'feed' ? 'mapped-feed-codes.json' : 'mapped-video-codes.json')
    try {
        return JSON.parse(fs.readFileSync(uploadedFile, 'utf8')).includes(code)
    } catch {
        return false
    }
}

// Polls the list until at least one code that was not in `before` appears.
// Returns [] (instead of failing) if the page/browser closes while waiting.
export async function waitForNewCodes(fetchFn, page, before, { timeoutMs = 90000, intervalMs = 5000 } = {}) {
    const known = new Set(before)
    const deadline = Date.now() + timeoutMs

    try {
        while (true) {
            if (page.isClosed()) return []
            const current = await fetchFn(page)
            const fresh = current.filter(code => !known.has(code))
            if (fresh.length > 0) return fresh
            if (Date.now() > deadline) return []
            await page.waitForTimeout(intervalMs)
        }
    } catch (err) {
        if (page.isClosed() || /closed/i.test(String(err && err.message))) {
            console.warn('WARNING: the page closed while waiting for a new code; continuing without it')
            return []
        }
        throw err
    }
}

export async function fetchFeedCodes(page) {
    await page.goto('/feedlist')
    await page.waitForLoadState('domcontentloaded')
    await page.locator('table tbody tr').first().waitFor({ state: 'visible', timeout: 60000 })

    const allFeedCodes = []
    const seen = new Set()

    for (let pageNum = 1; pageNum <= 200; pageNum++) {
        await page.locator('table tbody tr').first().waitFor({ state: 'visible', timeout: 30000 })

        const codes = await page.locator('table tbody tr td:first-child code').allTextContents()
        for (const raw of codes) {
            const code = raw.trim()
            if (code && !seen.has(code)) {
                seen.add(code)
                allFeedCodes.push(code)
            }
        }

        const nextBtn = page.locator('.pagination li:not(.disabled) a').filter({ hasText: /^(Next|›|»)$/i }).last()
        if (await nextBtn.count() === 0) break

        const parentClass = await nextBtn.locator('xpath=ancestor::li[1]').getAttribute('class').catch(() => '')
        if (/disabled/i.test(parentClass || '')) break

        const firstCodeBefore = codes[0]?.trim() || ''

        await nextBtn.click()

        await page.waitForFunction(
            (prev) => {
                const el = document.querySelector('table tbody tr td:first-child code')
                return el && el.textContent?.trim() !== prev
            },
            firstCodeBefore,
            { timeout: 30000 }
        ).catch(() => {})

        await page.locator('table tbody tr').first().waitFor({ state: 'visible', timeout: 30000 })

        const firstCodeAfter = (await page.locator('table tbody tr td:first-child code').first().textContent().catch(() => '')).trim()
        if (firstCodeAfter && firstCodeAfter === firstCodeBefore) break
    }

    // The Feed List shows only the newest 10 feeds and has no Next button. It loads its rows from
    // /feedlist/<pageNum>, so ask for the following pages directly (same login session).
    const pagesFetched = await fetchOlderFeedPages(page, seen, allFeedCodes)

    console.log(`Fetched ${allFeedCodes.length} feed codes from Feed List (${pagesFetched + 1} page(s))`)
    return allFeedCodes
}

// Adds codes from /feedlist/1, /feedlist/2, ... until a page returns no new codes.
// Codes are read from the response text, so it works whether the page returns HTML or JSON.
async function fetchOlderFeedPages(page, seen, allFeedCodes, maxPages = 50) {
    let fetched = 0
    for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
        const url = `/feedlist/${pageNum}?withoutImages=false&withoutGMB=false&withoutFB=false&q=`
        const response = await page.request.get(url).catch(() => null)
        if (!response || !response.ok()) break

        const found = extractCodes(await response.text().catch(() => ''))
        const fresh = found.filter(c => !seen.has(c))
        if (fresh.length === 0) break

        for (const code of fresh) {
            seen.add(code)
            allFeedCodes.push(code)
        }
        fetched++
    }
    return fetched
}

// Every record on the Content Media List, oldest first. The page shows 10 at a time and loads the
// next 10 on scroll from /content-media-list/<pageNum>?q= (JSON: { content: [...], last, totalPages }).
// Each item has id, videoCode, videoType, mappedUserId, ...
export async function fetchAllMediaItems(page) {
    const items = []
    for (let pageNum = 0; pageNum < 100; pageNum++) {
        const response = await page.request.get(
            `/content-media-list/${pageNum}?q=`)
        if (!response.ok()) throw new Error(`content-media-list/${pageNum} returned HTTP ${response.status()}`)
        const json = await response.json()
        const content = json.content || []
        items.push(...content)
        if (json.last || content.length === 0) break
    }
    return items
}

export async function fetchVideoCodes(page) {
    await page.goto('/content-media-list')
    await page.waitForLoadState('domcontentloaded')

    // Read every page of the list's data, so videos beyond the first 10 rows (the newest ones) are included
    try {
        const items = await fetchAllMediaItems(page)
        const videoCodePattern = /^[A-Z]\d{2}_M\d+_[RV]_[A-Z0-9]+(?:_[A-Z0-9]+)*_V\d+$/
        const codes = [...new Set(items
            .map(i => String(i.videoCode || '').trim().toUpperCase())
            .filter(c => videoCodePattern.test(c)))]
        console.log(`Fetched ${codes.length} video codes from Content Media List (${items.length} records)`)
        return codes
    } catch (err) {
        console.warn(`WARNING: could not read the Content Media List data (${err.message}); reading the visible rows instead`)
    }

    const tableBody = page.locator('table tbody')
    await tableBody.waitFor({ state: 'visible', timeout: 60000 })
    await page.waitForTimeout(500)

    const allVideoCodes = []
    const seen = new Set()
    const videoCodePattern = /^[A-Z]\d{2}_M\d+_[RV]_[A-Z0-9]+(?:_[A-Z0-9]+)*_V\d+$/

    // The page has no Status column today. If one is added, only "Unused" rows are collected.
    const headerCells = await page.locator('table thead tr th').allTextContents()
    const statusColIndex = headerCells.findIndex(h => /status/i.test(h.trim()))
    const codeColIndex = headerCells.findIndex(h => /^(video\s*)?code$/i.test(h.trim()))

    for (let pageNum = 1; pageNum <= 200; pageNum++) {
        await tableBody.waitFor({ state: 'visible', timeout: 30000 })
        await page.waitForTimeout(400)

        const rows = tableBody.locator('tr')
        const rowCount = await rows.count()

        for (let i = 0; i < rowCount; i++) {
            const row = rows.nth(i)
            const cells = row.locator('td')
            const cellCount = await cells.count()
            if (cellCount === 0) continue

            if (statusColIndex !== -1 && statusColIndex < cellCount) {
                const statusText = (await cells.nth(statusColIndex).innerText().catch(() => '')).trim()
                if (!/unused/i.test(statusText)) continue
            }

            let code = ''
            if (codeColIndex !== -1 && codeColIndex < cellCount) {
                code = (await cells.nth(codeColIndex).innerText().catch(() => '')).trim().toUpperCase()
            } else {
                const codeEl = row.locator('code').first()
                if (await codeEl.count() > 0) {
                    code = (await codeEl.innerText().catch(() => '')).trim().toUpperCase()
                }
            }

            if (videoCodePattern.test(code) && !seen.has(code)) {
                seen.add(code)
                allVideoCodes.push(code)
            }
        }

        const nextBtn = page.locator([
            'a[aria-label="Next"]',
            'li.next:not(.disabled) > a',
            '.paginate_button.next:not(.disabled)',
            '.pagination li:not(.disabled) a'
        ].join(',')).filter({ hasText: /^(Next|›|»)$/i }).last()

        if (await nextBtn.count() === 0) break

        const parentClass = await nextBtn.locator('xpath=ancestor::li[1]').getAttribute('class').catch(() => '')
        const ariaDisabled = await nextBtn.getAttribute('aria-disabled').catch(() => null)
        if (/disabled/i.test(parentClass || '') || ariaDisabled === 'true') break

        const firstCodes = await tableBody.locator('tr td code').allTextContents()
        const firstCodeBefore = firstCodes[0]?.trim().toUpperCase() || ''

        await nextBtn.scrollIntoViewIfNeeded()
        await nextBtn.click()

        await page.waitForFunction(
            (prev) => {
                const el = document.querySelector('table tbody tr td code')
                return el && el.textContent?.trim().toUpperCase() !== prev
            },
            firstCodeBefore,
            { timeout: 30000 }
        ).catch(() => {})

        await tableBody.waitFor({ state: 'visible', timeout: 30000 })
    }

    console.log(`Fetched ${allVideoCodes.length} video codes from Content Media List`)
    return allVideoCodes
}
