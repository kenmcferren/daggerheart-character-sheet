import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
// @ts-expect-error plain .mjs build script, no types
import { WIKI_FILE, WIKI_FORMAT_VERSION, wikiText, unresolvedLinks } from '../scripts/wiki/build-wiki.mjs'

type Page = { id: string; title: string; group: string[]; html: string; toc: { lv: number; id: string; text: string }[] }
const saved = JSON.parse(readFileSync(WIKI_FILE, 'utf8')) as { formatVersion: number; pages: Page[] }

describe('[s19] Wiki data', () => {
  it('matches its sources (rerun node scripts/wiki/build-wiki.mjs after SRD or pack edits)', () => {
    expect(JSON.parse(wikiText())).toEqual(saved)
  }, 60_000)

  it('has the SRD and Starheart pages with unique ids', () => {
    expect(saved.formatVersion).toBe(WIKI_FORMAT_VERSION)
    const ids = saved.pages.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.filter((i) => i.startsWith('srd-')).length).toBeGreaterThan(400)
    expect(ids).toContain('srd-core-mechanics-conditions')
    expect(ids).toContain('sh-ship-keywords')
  })

  it('links only to pages and headings that exist', () => {
    const byId = new Map(saved.pages.map((p) => [p.id, p]))
    const bad: string[] = []
    for (const p of saved.pages) {
      for (const [, href] of p.html.matchAll(/href="([^"]*)"/g)) {
        if (/^https?:/.test(href)) continue
        const m = href.match(/^#\/wiki\/([^/]+)(?:\/(.+))?$/)
        const target = m && byId.get(m[1])
        if (!target || (m[2] && !target.html.includes(`id="${m[1]}--${m[2]}"`))) bad.push(`${p.id} -> ${href}`)
      }
    }
    expect(bad).toEqual([])
    expect(unresolvedLinks).toEqual([])
  })

  it('lists each page heading in its contents with the element id the page uses', () => {
    const p = saved.pages.find((x) => x.id === 'srd-core-mechanics-conditions')!
    expect(p.toc.map((t) => t.text)).toEqual(expect.arrayContaining(['Hidden', 'Restrained', 'Vulnerable']))
    for (const t of p.toc) expect(p.html).toContain(`id="${p.id}--${t.id}"`)
  })
})
