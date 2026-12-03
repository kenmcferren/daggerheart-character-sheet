// Builds the app icons in public/ from scripts/app-icons/icon.svg (Series 17 step 5).
//   node scripts/app-icons/make-app-icons.mjs
// Writes favicon.svg (rounded), icon-192.png, icon-512.png (rounded, transparent corners),
// icon-maskable-512.png (full bleed, glyph inside the safe zone) and apple-touch-icon.png (180, full bleed).
// PNGs are rendered by headless Chrome (Edge as a fallback); no npm dependency.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = resolve(import.meta.dirname, '../..')
const pub = join(root, 'public')
const src = readFileSync(join(import.meta.dirname, 'icon.svg'), 'utf8')
const BG = '#7a2fd0'
const svg = (rounded, scale) => src
  .replace('BG_SHAPE', rounded ? `<rect width="512" height="512" rx="112" fill="${BG}"/>` : `<rect width="512" height="512" fill="${BG}"/>`)
  .replace('GLYPH_SCALE', String(scale))

// Chrome first: on this machine headless Edge exits 0 without writing the screenshot (2026-12-02).
const browser = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].find(existsSync)
if (!browser) { console.error('No Edge or Chrome found for rendering PNGs.'); process.exit(1) }

const tmp = mkdtempSync(join(tmpdir(), 'app-icons-'))
function png(name, size, rounded, scale) {
  const html = join(tmp, `${name}.html`)
  writeFileSync(html, `<!doctype html><html><body style="margin:0;background:transparent">${svg(rounded, scale).replace('<svg ', `<svg width="${size}" height="${size}" style="display:block" `)}</body></html>`)
  const out = join(pub, name)
  rmSync(out, { force: true })
  execFileSync(browser, ['--headless=new', `--user-data-dir=${join(tmp, 'profile-' + name)}`, '--no-first-run', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000',
    `--window-size=${size},${size}`, `--screenshot=${out}`, pathToFileURL(html).href], { stdio: 'ignore' })
  if (!existsSync(out)) throw new Error(`${name} was not written`)
  return `${name} ${size}px`
}

writeFileSync(join(pub, 'favicon.svg'), svg(true, 1))
const made = [
  png('icon-192.png', 192, true, 1),
  png('icon-512.png', 512, true, 1),
  png('icon-maskable-512.png', 512, false, 0.78),
  png('apple-touch-icon.png', 180, false, 0.86),
]
rmSync(tmp, { recursive: true, force: true })
console.log(`App icons written to public/: favicon.svg, ${made.join(', ')}`)
