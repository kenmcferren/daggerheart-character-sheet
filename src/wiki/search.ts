import type { WikiPage } from './tree'

/**
 * Wiki search (Series 19 step 4). Plain string work, so it runs the same in the app and in tests.
 * Page titles match first, then headings, then lines of text (one result per page, with its first matching
 * line). A line is a paragraph, list item, table row or heading; a text result links to the heading above it.
 */
interface Line { section?: string; text: string; low: string }
interface Doc { page: WikiPage; low: string; heads: { id: string; text: string; low: string }[]; lines: Line[] }

export interface WikiHit {
  kind: 'title' | 'heading' | 'text'
  page: WikiPage
  section?: string
  /** Heading text for a heading result; the matching line (trimmed around the match) for a text result. */
  text?: string
  /** Text results: how many lines on the page match. */
  more?: number
}

/** Curly quotes fold to straight ones so "can't" finds "can’t"; case is ignored. */
export const fold = (s: string) => s.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
export const searchTerms = (q: string) => fold(q).split(/\s+/).filter(Boolean)

const ENT: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" }
const NL = String.fromCharCode(10)

function docOf(page: WikiPage): Doc {
  const marked = page.html
    .replace(/<blockquote class="src">[\s\S]*?<\/blockquote>/g, '')
    .replace(/<h1>[\s\S]*?<\/h1>/g, '')
    .replace(/<h[2-6] id="[^"]*?--([^"]*)"[^>]*>/g, `${NL}\u0001$1\u0002`)
    .replace(/<\/(?:td|th)>/g, ' · ')
    .replace(/<\/(?:p|li|h[1-6]|tr|blockquote|div|ul|ol|table)>|<br\s*\/?>/g, NL)
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z#0-9]+;/g, (m) => ENT[m] ?? m)
  const heads: Doc['heads'] = [], lines: Line[] = []
  let section: string | undefined
  for (const raw of marked.split(NL)) {
    const h = /^\u0001([^\u0002]*)\u0002(.*)$/.exec(raw)
    if (h) { section = h[1]; const text = h[2].trim(); heads.push({ id: h[1], text, low: fold(text) }); continue }
    const text = raw.replace(/\s+/g, ' ').replace(/( ·)+\s*$/, '').trim()
    if (text) lines.push({ section, text, low: fold(text) })
  }
  return { page, low: fold(page.title), heads, lines }
}

const cache = new WeakMap<WikiPage[], Doc[]>()
const docs = (pages: WikiPage[]) => { let d = cache.get(pages); if (!d) cache.set(pages, (d = pages.map(docOf))); return d }

/** The part of a long line around its first match, about `width` characters. */
export function excerpt(line: string, terms: string[], width = 130): string {
  if (line.length <= width) return line
  const low = fold(line)
  const at = Math.min(...terms.map((t) => low.indexOf(t)).filter((i) => i >= 0))
  let start = Math.max(0, at - 40)
  if (start > 0) start = line.indexOf(' ', start) + 1 || start
  let end = Math.min(line.length, start + width)
  if (end < line.length) end = line.lastIndexOf(' ', end) > start ? line.lastIndexOf(' ', end) : end
  return `${start > 0 ? '… ' : ''}${line.slice(start, end)}${end < line.length ? ' …' : ''}`
}

export function searchWiki(pages: WikiPage[], query: string): WikiHit[] {
  const terms = searchTerms(query)
  if (!terms.length) return []
  const q = terms.join(' ')
  const all = (s: string) => terms.every((t) => s.includes(t))
  const ds = docs(pages)
  // Titles: the whole title, then titles starting with the query, then a word starting with it, then anywhere.
  const rank = (low: string) => (low === q ? 0 : low.startsWith(q) ? 1 : low.includes(` ${q}`) ? 2 : 3)
  // One letter matches only the start of a title word.
  const titles = ds.filter((d) => all(d.low) && (q.length > 1 || rank(d.low) < 3)).sort((a, b) => rank(a.low) - rank(b.low))
  const hits: WikiHit[] = titles.map((d) => ({ kind: 'title', page: d.page }))
  if (q.length < 2) return hits
  const seen = new Set(titles.map((d) => d.page.id))
  const heads: (WikiHit & { r: number })[] = []
  for (const d of ds) for (const h of d.heads) if (all(h.low) && h.low !== d.low) heads.push({ kind: 'heading', page: d.page, section: h.id, text: h.text, r: rank(h.low) })
  heads.sort((a, b) => a.r - b.r)
  for (const { r: _, ...h } of heads) { hits.push(h); seen.add(h.page.id) }
  // Text: a line that starts with the query (a definition such as "Breached: ...") first, then pages with more matching lines.
  const text: (WikiHit & { def: boolean })[] = []
  for (const d of ds) {
    if (seen.has(d.page.id)) continue
    const m = d.lines.filter((l) => all(l.low))
    if (!m.length) continue
    const best = m.find((l) => l.low.startsWith(q)) ?? m[0]
    text.push({ kind: 'text', page: d.page, section: best.section, text: excerpt(best.text, terms), more: m.length, def: best.low.startsWith(q) })
  }
  text.sort((a, b) => Number(b.def) - Number(a.def) || b.more! - a.more!)
  return hits.concat(text.map(({ def: _, ...h }) => h))
}
