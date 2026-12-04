import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { buildCreation } from '../src/engine/creation'
import { sheetView } from '../src/engine/sheetView'
import { characterRules } from '../src/ui/ruleGroups'
import { wikiHref } from '../src/wiki/links'
import { adv, equipped, toLevel, up } from './lib/levelup-paths'
import { ARMS } from './lib/packs'

const setup = buildCreation([JSON.parse(readFileSync('packs/core/srd-core.json', 'utf8')), JSON.parse(readFileSync('packs/core/srd-frames.json', 'utf8')), ...ARMS])
const mc = { classId: 'bard', domainId: 'grace', subclassId: 'bard.troubadour' }

describe('[s19] Character page cards and features', () => {
  const ch = up(toLevel(4, equipped()), [adv('multiclass', 3, { multiclass: mc })])   // level 5 Wizard, multiclass Bard

  it('groups the sheet\'s features and cards in sheet order, every card held', () => {
    const groups = characterRules(ch, setup)
    expect(groups.map((g) => g.title)).toEqual(['Heritage', 'Wizard', 'School of Knowledge', 'Multiclass: Bard', 'Multiclass: Troubadour', 'Domain cards'])
    expect(groups.at(-1)!.items).toHaveLength(sheetView(ch, setup).domainCardIds.length)
    expect(groups[1].items[0].label).toMatch(/^Hope feature: /)
  })

  it('finds every name in the wiki', () => {
    const missing = characterRules(ch, setup).flatMap((g) => [
      ...(g.wiki && !wikiHref(g.wiki.kind, g.wiki.name) ? [g.title] : []),
      ...g.items.filter((f) => (f.card ? !wikiHref('card', f.card.wikiName) : f.name && !wikiHref('feature', f.name, f.owner))).map((f) => `${g.title}: ${f.name}`),
    ])
    expect(missing).toEqual([])
  })
})
