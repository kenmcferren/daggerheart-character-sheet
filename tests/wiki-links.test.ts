import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
// @ts-expect-error plain .mjs build script
import { LINKS_FILE, linksText, unlinked } from '../scripts/wiki/build-wiki.mjs'
import { termParts, wikiHref, wikiSlug } from '../src/wiki/links'
import type { WikiData } from '../src/wiki/tree'

const wiki = JSON.parse(readFileSync('src/wiki/wiki.json', 'utf8')) as WikiData
const saved = JSON.parse(readFileSync(LINKS_FILE, 'utf8')) as Record<string, Record<string, string>> & { terms: [string, string][] }

describe('[s19] Wiki links', () => {
  it('match their sources (rerun node scripts/wiki/build-wiki.mjs after SRD or pack edits)', () => {
    expect(JSON.parse(linksText)).toEqual(saved)
  }, 60_000)

  it('give a wiki place to every pack name but two the wiki does not have', () => {
    expect(unlinked).toEqual({ feature: ['Warlock: Note'], item: ['Dynamite'] })
  })

  it('point at pages and sections that exist', () => {
    const html = new Map(wiki.pages.map((p) => [p.id, p.html]))
    const targets = [...Object.entries(saved).filter(([k]) => k !== 'terms' && k !== 'formatVersion').flatMap(([, m]) => Object.values(m)), ...saved.terms.map(([, t]) => t)]
    const bad = targets.filter((t) => {
      const [page, section] = t.split('/')
      return !html.has(page) || (section && !html.get(page)!.includes(`id="${page}--${section}"`))
    })
    expect(bad).toEqual([])
  })

  it('look names up by kind, and features under their owner', () => {
    expect(wikiHref('class', 'Druid')).toBe('#/wiki/srd-classes-druid-class')
    expect(wikiHref('card', 'Rune Ward')).toBe('#/wiki/srd-domains-arcana-domain/rune-ward')
    expect(wikiHref('item', 'Broadsword')).toBe('#/wiki/srd-equipment-primary-weapons-tier-1/broadsword')
    expect(wikiHref('ancestry', 'Android')).toBe('#/wiki/sh-ancestries/android')
    expect(wikiHref('feature', 'Hallowed Aura', 'Aetheris')).toBe('#/wiki/srd-ancestries-aetheris/hallowed-aura')
    expect(wikiHref('class', 'No Such Class')).toBeUndefined()
    expect(wikiSlug('Druid’s Hope Feature')).toBe('druids-hope-feature')
  })

  it('link each game term once, longest wording first, whole words only', () => {
    const parts = termParts('Make a target within Very Close range temporarily Vulnerable. A Vulnerable target is Breached and Locked, not Unlockable.')
    const links = parts.filter((p) => typeof p !== 'string')
    expect(links.map((l) => l.text)).toEqual(['Very Close range', 'temporarily', 'Vulnerable', 'Breached', 'Locked'])
    expect(links[2].href).toBe('#/wiki/srd-core-mechanics-conditions/vulnerable')
    expect(links[3].href).toBe('#/wiki/sh-ship-keywords/breached')
    expect(parts.map((p) => (typeof p === 'string' ? p : p.text)).join('')).toContain('not Unlockable.')
  })
})
