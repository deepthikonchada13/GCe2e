// Copies the files the tests upload into ./test-data, so they can be committed and used in CI.
// Usage:  node scripts/prepare-test-data.cjs  [sourceDir]   (default: your Downloads folder)
// Takes the smallest few files from each media folder and skips anything over the size limit,
// to keep the repository small (GitHub rejects files over 100 MB).
const fs = require('node:fs')
const path = require('node:path')

const source = process.argv[2] || 'C:\\Users\\DeepthiKonchada\\Downloads'
const target = path.resolve(__dirname, '..', 'test-data')
const MAX_BYTES = 25 * 1024 * 1024
const FILES_PER_FOLDER = 3

// Folders the tests pick a file from (they rotate through whatever is there)
const folders = ['GMB', 'SM', 'Videos', 'ImagesVC']
// Single files the tests use by name
const files = [
    'PreCAREDIAGNOSTICS.png',
    'mapped-feeds-template.xlsx',
    'video-schedule-template.xlsx',
    path.join('Paediatrics', 'janamashtami_pediatrics.jpg'),
    path.join('Excel', 'doctormergetemplate1.xlsx'),
]

const report = []
const mb = bytes => `${(bytes / 1024 / 1024).toFixed(1)} MB`

function copy(relative) {
    const from = path.join(source, relative)
    const to = path.join(target, relative)
    fs.mkdirSync(path.dirname(to), { recursive: true })
    fs.copyFileSync(from, to)
    report.push(`copied  ${relative} (${mb(fs.statSync(from).size)})`)
}

for (const folder of folders) {
    const dir = path.join(source, folder)
    if (!fs.existsSync(dir)) { report.push(`MISSING folder ${dir}`); continue }
    const candidates = fs.readdirSync(dir)
        .map(name => ({ name, size: fs.statSync(path.join(dir, name)).size }))
        .filter(f => fs.statSync(path.join(dir, f.name)).isFile())
        .sort((a, b) => a.size - b.size)
    const tooBig = candidates.filter(f => f.size > MAX_BYTES)
    const chosen = candidates.filter(f => f.size <= MAX_BYTES).slice(0, FILES_PER_FOLDER)
    if (chosen.length === 0) report.push(`WARNING ${folder}: no file under ${mb(MAX_BYTES)}`)
    for (const f of chosen) copy(path.join(folder, f.name))
    if (tooBig.length) report.push(`skipped ${tooBig.length} file(s) in ${folder} over ${mb(MAX_BYTES)}`)
}

for (const relative of files) {
    if (fs.existsSync(path.join(source, relative))) copy(relative)
    else report.push(`MISSING ${path.join(source, relative)}`)
}

const text = report.join('\n')
fs.writeFileSync(path.join(target, 'prepare-report.txt'), text)
console.log(text)
