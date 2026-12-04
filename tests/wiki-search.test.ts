import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { excerpt, searchWiki } from '../src/wiki/search'
import type { WikiData } from '../src/wiki/tree'

const { pages } = JSON.parse(readFileSync('src/wiki/wiki.json', 'utf8')) as WikiData
const first = (q: string) => searchWiki(pages, q)[0]

describe('[s19] Wiki search', () => {
  it('finds nothing for an empty query', () => {
    expect(searchWiki(pages, '   ')).toEqual([])
  })

  it('puts page titles first, then headings', () => {
    const hits = searchWiki(pages, 'hope')
    expect(hits[0]).toMatchObject({ kind: 'title', page: { title: 'Hope and Fear' } })
    const kinds = hits.map((h) => h.kind)
    expect(kinds.indexOf('heading')).toBeGreaterThan(kinds.lastIndexOf('title'))
    expect(kinds.indexOf('text')).toBeGreaterThan(kinds.lastIndexOf('heading'))
  })

  it('links a heading result to its section', () => {
    expect(first('vulnerable')).toMatchObject({ kind: 'heading', page: { id: 'srd-core-mechanics-conditions' }, section: 'vulnerable' })
  })

  it('shows a definition line first for a Starheart term', () => {
    const h = first('breached')
    expect(h.kind).toBe('text')
    expect(h.text).toMatch(/^Breached: /)
  })

  it('matches straight apostrophes to curly ones and links to the heading above the line', () => {
    const h = searchWiki(pages, "can't move").find((x) => x.page.id === 'srd-core-mechanics-conditions')
    expect(h).toMatchObject({ kind: 'text', section: 'restrained' })
  })

  it('leaves out the page title and source lines', () => {
    expect(searchWiki(pages, 'Source: Daggerheart SRD 2.0, p. 52')).toEqual([])
  })

  it('trims a long line around the match', () => {
    const line = `${'word '.repeat(60)}needle ${'more '.repeat(60)}`.trim()
    const e = excerpt(line, ['needle'])
    expect(e.length).toBeLessThan(140)
    expect(e).toContain('needle')
    expect(e.startsWith('… ')).toBe(true)
    expect(e.endsWith(' …')).toBe(true)
  })
})
