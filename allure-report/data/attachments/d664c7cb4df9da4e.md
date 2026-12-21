# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: tests\VideoContetn.spec.js >> Login in the portal
- Location: tests\VideoContetn.spec.js:55:5

# Error details

```
Error: page.waitForTimeout: Target page, context or browser has been closed
```

# Test source

```ts
  74  |     const wb = XLSX.readFile(excelFiles[kind])
  75  |     const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' })
  76  |     const header = Object.keys(rows[0] || {}).find(h => codePatterns[kind].test(String(h).trim()))
  77  |     if (!header) return []
  78  |     return rows.map(r => String(r[header] || '').trim()).filter(Boolean)
  79  | }
  80  | 
  81  | export function printExcelCodes(kind, label) {
  82  |     const codes = readCodesFromExcel(kind)
  83  |     console.log(`\n[${label}] Excel ${excelFiles[kind]} now contains ${codes.length} code(s):`)
  84  |     codes.forEach((c, i) => console.log(`  ${i + 1}. ${c}`))
  85  |     console.log('')
  86  |     return codes
  87  | }
  88  | 
  89  | // Writes every pending code of this kind to the Excel, then prints the file contents
  90  | export async function syncPendingCodesToExcel(kind, label) {
  91  |     const pending = loadPendingCodes()[kind]
  92  |     if (pending.length === 0) {
  93  |         console.log(`[${label}] No pending ${kind} codes, Excel left unchanged.`)
  94  |         return []
  95  |     }
  96  |     await writeCodesToExcel(kind, pending)
  97  |     const inExcel = printExcelCodes(kind, label)
  98  |     const missing = pending.filter(c => !inExcel.includes(c))
  99  |     if (missing.length > 0) throw new Error(`[${label}] Codes missing from Excel after save: ${missing.join(', ')}`)
  100 |     return inExcel
  101 | }
  102 | 
  103 | const codeRegex = /[A-Z]\d{2}_M\d+_[A-Z]_[A-Z0-9]+(?:_[A-Z0-9]+)*_V\d+/g
  104 | 
  105 | export function extractCodes(text) {
  106 |     return [...new Set(String(text || '').toUpperCase().match(codeRegex) || [])]
  107 | }
  108 | 
  109 | // Codes start with Y<yy>_M<mm>_ (e.g. Y26_M11_). A page can contain older codes too, so when
  110 | // several are found, keep only the ones created this month.
  111 | export function keepCurrentMonthCodes(codes) {
  112 |     const now = new Date()
  113 |     const prefix = `Y${String(now.getFullYear()).slice(-2)}_M${String(now.getMonth() + 1).padStart(2, '0')}_`
  114 |     const current = codes.filter(c => c.startsWith(prefix))
  115 |     return current.length > 0 ? current : codes
  116 | }
  117 | 
  118 | // Codes created by login.spec.js / VideoContetn.spec.js are recorded here.
  119 | // MapRound.spec.js reads them, writes them to the Excel files, and clears them after upload.
  120 | // Not in test-results/: Playwright empties that folder at the start of every run.
  121 | export const automationDataDir = 'C:\\Users\\DeepthiKonchada\\Downloads\\GC_New\\automation-data'
  122 | const pendingCodesFile = path.join(automationDataDir, 'pending-codes.json')
  123 | 
  124 | export function loadPendingCodes() {
  125 |     try {
  126 |         const data = JSON.parse(fs.readFileSync(pendingCodesFile, 'utf8'))
  127 |         return { feed: data.feed || [], video: data.video || [] }
  128 |     } catch {
  129 |         return { feed: [], video: [] }
  130 |     }
  131 | }
  132 | 
  133 | function savePendingCodes(data) {
  134 |     fs.mkdirSync(path.dirname(pendingCodesFile), { recursive: true })
  135 |     fs.writeFileSync(pendingCodesFile, JSON.stringify(data, null, 2))
  136 | }
  137 | 
  138 | export function addPendingCodes(kind, codes) {
  139 |     const data = loadPendingCodes()
  140 |     for (const code of codes) {
  141 |         if (!data[kind].includes(code)) data[kind].push(code)
  142 |     }
  143 |     savePendingCodes(data)
  144 | }
  145 | 
  146 | export function removePendingCodes(kind, codes) {
  147 |     const data = loadPendingCodes()
  148 |     const remove = new Set(codes)
  149 |     data[kind] = data[kind].filter(code => !remove.has(code))
  150 |     savePendingCodes(data)
  151 | }
  152 | 
  153 | // True if the code was already recorded in an earlier run (pending or uploaded), i.e. it is not new.
  154 | export function isKnownCode(kind, code) {
  155 |     if (loadPendingCodes()[kind].includes(code)) return true
  156 |     const uploadedFile = path.join(automationDataDir, kind === 'feed' ? 'mapped-feed-codes.json' : 'mapped-video-codes.json')
  157 |     try {
  158 |         return JSON.parse(fs.readFileSync(uploadedFile, 'utf8')).includes(code)
  159 |     } catch {
  160 |         return false
  161 |     }
  162 | }
  163 | 
  164 | // Polls the list until at least one code that was not in `before` appears.
  165 | export async function waitForNewCodes(fetchFn, page, before, { timeoutMs = 90000, intervalMs = 5000 } = {}) {
  166 |     const known = new Set(before)
  167 |     const deadline = Date.now() + timeoutMs
  168 | 
  169 |     while (true) {
  170 |         const current = await fetchFn(page)
  171 |         const fresh = current.filter(code => !known.has(code))
  172 |         if (fresh.length > 0) return fresh
  173 |         if (Date.now() > deadline) return []
> 174 |         await page.waitForTimeout(intervalMs)
      |                    ^ Error: page.waitForTimeout: Target page, context or browser has been closed
  175 |     }
  176 | }
  177 | 
  178 | export async function fetchFeedCodes(page) {
  179 |     await page.goto('https://qa-growth-services.whitecoats.com/feedlist')
  180 |     await page.waitForLoadState('domcontentloaded')
  181 |     await page.locator('table tbody tr').first().waitFor({ state: 'visible', timeout: 60000 })
  182 | 
  183 |     const allFeedCodes = []
  184 |     const seen = new Set()
  185 | 
  186 |     for (let pageNum = 1; pageNum <= 200; pageNum++) {
  187 |         await page.locator('table tbody tr').first().waitFor({ state: 'visible', timeout: 30000 })
  188 | 
  189 |         const codes = await page.locator('table tbody tr td:first-child code').allTextContents()
  190 |         for (const raw of codes) {
  191 |             const code = raw.trim()
  192 |             if (code && !seen.has(code)) {
  193 |                 seen.add(code)
  194 |                 allFeedCodes.push(code)
  195 |             }
  196 |         }
  197 | 
  198 |         const nextBtn = page.locator('.pagination li:not(.disabled) a').filter({ hasText: /^(Next|›|»)$/i }).last()
  199 |         if (await nextBtn.count() === 0) break
  200 | 
  201 |         const parentClass = await nextBtn.locator('xpath=ancestor::li[1]').getAttribute('class').catch(() => '')
  202 |         if (/disabled/i.test(parentClass || '')) break
  203 | 
  204 |         const firstCodeBefore = codes[0]?.trim() || ''
  205 | 
  206 |         await nextBtn.click()
  207 | 
  208 |         await page.waitForFunction(
  209 |             (prev) => {
  210 |                 const el = document.querySelector('table tbody tr td:first-child code')
  211 |                 return el && el.textContent?.trim() !== prev
  212 |             },
  213 |             firstCodeBefore,
  214 |             { timeout: 30000 }
  215 |         ).catch(() => {})
  216 | 
  217 |         await page.locator('table tbody tr').first().waitFor({ state: 'visible', timeout: 30000 })
  218 | 
  219 |         const firstCodeAfter = (await page.locator('table tbody tr td:first-child code').first().textContent().catch(() => '')).trim()
  220 |         if (firstCodeAfter && firstCodeAfter === firstCodeBefore) break
  221 |     }
  222 | 
  223 |     // The Feed List shows only the newest 10 feeds and has no Next button. It loads its rows from
  224 |     // /feedlist/<pageNum>, so ask for the following pages directly (same login session).
  225 |     const pagesFetched = await fetchOlderFeedPages(page, seen, allFeedCodes)
  226 | 
  227 |     console.log(`Fetched ${allFeedCodes.length} feed codes from Feed List (${pagesFetched + 1} page(s))`)
  228 |     return allFeedCodes
  229 | }
  230 | 
  231 | // Adds codes from /feedlist/1, /feedlist/2, ... until a page returns no new codes.
  232 | // Codes are read from the response text, so it works whether the page returns HTML or JSON.
  233 | async function fetchOlderFeedPages(page, seen, allFeedCodes, maxPages = 50) {
  234 |     let fetched = 0
  235 |     for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
  236 |         const url = `https://qa-growth-services.whitecoats.com/feedlist/${pageNum}?withoutImages=false&withoutGMB=false&withoutFB=false&q=`
  237 |         const response = await page.request.get(url).catch(() => null)
  238 |         if (!response || !response.ok()) break
  239 | 
  240 |         const found = extractCodes(await response.text().catch(() => ''))
  241 |         const fresh = found.filter(c => !seen.has(c))
  242 |         if (fresh.length === 0) break
  243 | 
  244 |         for (const code of fresh) {
  245 |             seen.add(code)
  246 |             allFeedCodes.push(code)
  247 |         }
  248 |         fetched++
  249 |     }
  250 |     return fetched
  251 | }
  252 | 
  253 | export async function fetchVideoCodes(page) {
  254 |     await page.goto('https://qa-growth-services.whitecoats.com/content-media-list')
  255 |     await page.waitForLoadState('domcontentloaded')
  256 | 
  257 |     const tableBody = page.locator('table tbody')
  258 |     await tableBody.waitFor({ state: 'visible', timeout: 60000 })
  259 |     await page.waitForTimeout(500)
  260 | 
  261 |     const allVideoCodes = []
  262 |     const seen = new Set()
  263 |     const videoCodePattern = /^[A-Z]\d{2}_M\d+_[RV]_[A-Z0-9]+(?:_[A-Z0-9]+)*_V\d+$/
  264 | 
  265 |     // The page has no Status column today. If one is added, only "Unused" rows are collected.
  266 |     const headerCells = await page.locator('table thead tr th').allTextContents()
  267 |     const statusColIndex = headerCells.findIndex(h => /status/i.test(h.trim()))
  268 |     const codeColIndex = headerCells.findIndex(h => /^(video\s*)?code$/i.test(h.trim()))
  269 | 
  270 |     for (let pageNum = 1; pageNum <= 200; pageNum++) {
  271 |         await tableBody.waitFor({ state: 'visible', timeout: 30000 })
  272 |         await page.waitForTimeout(400)
  273 | 
  274 |         const rows = tableBody.locator('tr')
```