import { describe, it, expect } from 'vitest'
import { characterIdOf, formatRoute, parseRoute, routeForLevel, shipIdOf, tabOf, type Route } from '../src/ui/routes'

const ALL: Route[] = [
  { kind: 'characters' },
  { kind: 'character', id: 'c1' },
  { kind: 'levelup', id: 'c1' },
  { kind: 'create' },
  { kind: 'creating', id: 'c2' },
  { kind: 'ship', id: 's1' },
  { kind: 'tracker' },
  { kind: 'wiki' },
]

describe('[s17] Hash routes', () => {
  it('every route formats and parses back to itself', () => {
    for (const r of ALL) expect(parseRoute(formatRoute(r))).toEqual(r)
  })

  it('formats the documented hashes', () => {
    expect(ALL.map(formatRoute)).toEqual([
      '#/characters', '#/characters/c1', '#/characters/c1/level-up', '#/create', '#/create/c2', '#/ships/s1', '#/tracker', '#/wiki',
    ])
  })

  it('an empty, unknown or malformed hash opens the character list', () => {
    for (const h of ['', '#', '#/', '#/nope', '#/characters/a/b', '#/characters/a/level-up/x', '#/ships', '#/ships/a/b'])
      expect(parseRoute(h)).toEqual({ kind: 'characters' })
  })

  it('tolerates a missing leading slash, trailing slashes and odd ids', () => {
    expect(parseRoute('#characters/c1/')).toEqual({ kind: 'character', id: 'c1' })
    const id = 'a b/c%d'
    expect(parseRoute(formatRoute({ kind: 'ship', id }))).toEqual({ kind: 'ship', id })
    expect(parseRoute('#/ships/%E0%A4%A')).toEqual({ kind: 'ship', id: '%E0%A4%A' })
  })

  it('maps routes to tabs: ships and level-up sit under Characters, the wizard under Create', () => {
    expect(ALL.map(tabOf)).toEqual(['characters', 'characters', 'characters', 'create', 'create', 'characters', 'tracker', 'wiki'])
  })

  it('names the character or ship each route needs loaded', () => {
    expect(ALL.map(characterIdOf)).toEqual([null, 'c1', 'c1', null, 'c2', null, null, null])
    expect(ALL.map(shipIdOf)).toEqual([null, null, null, null, null, 's1', null, null])
  })

  it('level 1 characters open in the creator and level 2+ in the view', () => {
    expect(routeForLevel({ kind: 'character', id: 'c' }, 1)).toEqual({ kind: 'creating', id: 'c' })
    expect(routeForLevel({ kind: 'creating', id: 'c' }, 3)).toEqual({ kind: 'character', id: 'c' })
    expect(routeForLevel({ kind: 'character', id: 'c' }, 2)).toBeNull()
    expect(routeForLevel({ kind: 'creating', id: 'c' }, 1)).toBeNull()
    expect(routeForLevel({ kind: 'levelup', id: 'c' }, 1)).toBeNull()
  })
})
