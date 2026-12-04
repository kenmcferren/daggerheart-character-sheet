import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { formatRoute, parseRoute, tabOf } from '../src/ui/routes'
import { groupPath, pageContents, wikiTree, WIKI_HOME, type WikiData } from '../src/wiki/tree'

const data = JSON.parse(readFileSync('src/wiki/wiki.json', 'utf8')) as WikiData

describe('[s19] Wiki routes', () => {
  it('parses and formats the contents, a page and a section', () => {
    for (const [hash, route] of [
      ['#/wiki', { kind: 'wiki' }],
      ['#/wiki/srd-traits', { kind: 'wiki', page: 'srd-traits' }],
      ['#/wiki/srd-core-mechanics-conditions/vulnerable', { kind: 'wiki', page: 'srd-core-mechanics-conditions', section: 'vulnerable' }],
    ] as const) {
      expect(parseRoute(hash)).toEqual(route)
      expect(formatRoute(parseRoute(hash))).toBe(hash)
      expect(tabOf(parseRoute(hash))).toBe('wiki')
    }
  })

  it('falls back to the contents for a route with too many parts', () => {
    expect(parseRoute('#/wiki/a/b/c')).toEqual({ kind: 'wiki' })
  })
})

describe('[s19] Wiki contents', () => {
  const tree = wikiTree(data.pages)

  it('groups every page under the SRD and Starheart, in build order', () => {
    expect(tree.kids.map((k) => k.name)).toEqual(['Daggerheart SRD', 'Starheart'])
    expect(tree.count).toBe(data.pages.length)
    expect(tree.kids[0].kids[0].name).toBe('Getting Started')
    expect(tree.kids[0].kids[0].pages[0].id).toBe(WIKI_HOME)
    const adversaries = tree.kids[0].kids.find((k) => k.name === 'Adversaries')!
    expect(adversaries.kids.map((k) => k.name)).toEqual(['Tier 1', 'Tier 2', 'Tier 3', 'Tier 4'])
  })

  it('opens the contents down to a page', () => {
    const p = data.pages.find((x) => x.group.length === 3)!
    expect(groupPath(p)).toEqual([p.group[0], `${p.group[0]}/${p.group[1]}`, p.group.join('/')])
  })

  it('lists On this page headings only for pages with three or more sections', () => {
    const cond = data.pages.find((x) => x.id === 'srd-core-mechanics-conditions')!
    expect(pageContents(cond).map((h) => h.text)).toEqual(['Standard Conditions', 'Hidden', 'Restrained', 'Vulnerable', 'Temporary Tags'])
    expect(pageContents({ ...cond, toc: cond.toc.slice(0, 2) })).toEqual([])
  })
})
