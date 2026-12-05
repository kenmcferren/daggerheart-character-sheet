import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { buildCreation } from '../src/engine/creation'
import { characterTracks, heldCards, shipTracks } from '../src/engine/play'
import {
  LOADOUT_MAX, emptyPlay, loadoutOf, moveCard, playProblems, rest, restoreSnapshot, resetOf, saveSnapshot, setValue, valueOf, type Track,
} from '../src/engine/playState'
import { loadPacks } from '../src/engine/packs'
import { newShip, shipRulesFrom, type Ship } from '../src/engine/ship'
import { characterRules } from '../src/ui/ruleGroups'
import { sheetView } from '../src/engine/sheetView'
import { equipped } from './lib/levelup-paths'
import { ARMS, SF_ARMS } from './lib/packs'

const pack = (f: string) => JSON.parse(readFileSync(`packs/core/${f}.json`, 'utf8'))
const setup = buildCreation([pack('srd-core'), pack('srd-frames'), ...ARMS])
const RULES = shipRulesFrom(loadPacks([pack('srd-core'), pack('srd-frames'), pack('starfinder'), ...ARMS, SF_ARMS]))!
const track = (tracks: Track[], key: string) => { const t = tracks.find((x) => x.key === key); if (!t) throw new Error(`no track ${key}`); return t }

function ship(): Ship {
  const s = newShip('ship-1', 'flier', RULES, '2026-11-09T00:00:00.000Z')
  s.choices = {
    configurationId: 'interceptor', primaryTrait: 'agility', secondaryTrait: 'finesse', frameId: 'standard', domainIds: ['flesh', 'energy'],
    cardIds: ['prey-drive', 'writhe', 'self-repair', 'volley-fire', 'erratic-pulse', 'innervation', 'position-scrambler'],
    freeHp: { transport: 1, weapons: 1, science: 0, engineering: 0 },
  }
  return s
}

describe('[s22] Rests: the buttons clear only the uses that refresh then', () => {
  it('reads the reset from the use label', () => {
    expect([resetOf('Once per rest'), resetOf('Once per long rest'), resetOf('Once per Refuel'), resetOf('Once per scene'), resetOf('Favor (max 6)')])
      .toEqual(['rest', 'long-rest', 'refuel', undefined, undefined])
  })

  it('a short rest clears "Once per rest"; a long rest also "Once per long rest"; Hit Points, Stress and Hope stay as marked', () => {
    const ch = equipped()
    ch.choices.domainCardIds = [...ch.choices.domainCardIds, 'scramble', 'premonition']
    const tracks = characterTracks(ch, setup, null)
    const perRest = track(tracks, 'card:scramble:scramble-use'), perLong = track(tracks, 'card:premonition:premonition-use')
    expect([perRest.resets, perLong.resets]).toEqual(['rest', 'long-rest'])
    let p = emptyPlay()
    for (const t of [perRest, perLong, track(tracks, 'hp'), track(tracks, 'stress'), track(tracks, 'hope')]) p = setValue(p, t, 1)
    const short = rest(p, tracks, 'short')
    expect([valueOf(short, perRest), valueOf(short, perLong), short.values.hp, short.values.stress, short.values.hope]).toEqual([0, 1, 1, 1, 1])
    const long = rest(p, tracks, 'long')
    expect([valueOf(long, perRest), valueOf(long, perLong), long.values.hp]).toEqual([0, 0, 1])
  })

  it('a ship\'s Refuel clears "Once per Refuel" uses and nothing else', () => {
    const tracks = shipTracks(RULES, ship())
    const use = track(tracks, 'use:self-repair'), tokens = track(tracks, 'tokens:position-scrambler'), stress = track(tracks, 'stress')
    expect(use.resets).toBe('refuel')
    let p = emptyPlay()
    for (const t of [use, tokens, stress]) p = setValue(p, t, 1)
    const after = rest(p, tracks, 'refuel')
    expect([valueOf(after, use), valueOf(after, tokens), valueOf(after, stress)]).toEqual([0, 1, 1])
    expect(rest(p, tracks, 'long')).toEqual(p)
  })
})

describe('[s22] Loadout and vault', () => {
  const held = ['a', 'b', 'c', 'd', 'e', 'f', 'g']

  it('starts with the first five held in the loadout; a sixth card waits in the vault', () => {
    expect(loadoutOf(emptyPlay(), held)).toEqual({ loadout: ['a', 'b', 'c', 'd', 'e'], vault: ['f', 'g'] })
    expect(loadoutOf(null, ['a', 'b'])).toEqual({ loadout: ['a', 'b'], vault: [] })
    expect(LOADOUT_MAX).toBe(5)
  })

  it('moves cards: to the vault freely, into a full loadout only by sending one back', () => {
    let p = moveCard(emptyPlay(), held, 'b', 'vault')
    // Sending a card to the vault leaves its slot open; nothing comes out of the vault by itself.
    expect(loadoutOf(p, held)).toEqual({ loadout: ['a', 'c', 'd', 'e'], vault: ['b', 'f', 'g'] })
    p = moveCard(p, held, 'g', 'loadout')
    expect(loadoutOf(p, held)).toEqual({ loadout: ['a', 'c', 'd', 'e', 'g'], vault: ['b', 'f'] })
    expect(moveCard(p, held, 'f', 'loadout')).toBe(p)
    p = moveCard(p, held, 'f', 'loadout', 'a')
    expect(loadoutOf(p, held)).toEqual({ loadout: ['c', 'd', 'e', 'f', 'g'], vault: ['a', 'b'] }) // listed in the order gained
    // A card gained later joins the loadout when there is room, else the vault; a card no longer held drops out.
    const fewer = moveCard(moveCard(emptyPlay(), ['a', 'b', 'c'], 'a', 'vault'), ['a', 'b', 'c'], 'b', 'vault')
    expect(loadoutOf(fewer, ['a', 'b', 'c', 'h'])).toEqual({ loadout: ['c', 'h'], vault: ['a', 'b'] })
    expect(loadoutOf(fewer, ['b', 'c'])).toEqual({ loadout: ['c'], vault: ['b'] })
  })

  it('snapshots keep the vault; going back restores it; the shape is checked', () => {
    const p = saveSnapshot(moveCard(emptyPlay(), held, 'a', 'vault'), 'Before', '2026-12-05T10:00:00Z', 's1')
    const changed = moveCard(p, held, 'a', 'loadout', 'b')
    expect(loadoutOf(restoreSnapshot(changed, 's1'), held).vault).toEqual(['a', 'f', 'g'])
    expect(restoreSnapshot(saveSnapshot(emptyPlay(), '', 't', 's2'), 's2').vault).toBeUndefined()
    expect(playProblems(changed)).toEqual([])
    expect(playProblems({ ...emptyPlay(), vault: [1] })).toHaveLength(1)
  })

  it('a character\'s held cards come in the order gained, with Recall Cost', () => {
    const ch = equipped()
    ch.choices.domainCardIds = [...ch.choices.domainCardIds, 'premonition']
    const cards = heldCards(ch, setup)
    expect(cards.map((c) => c.id)).toEqual(ch.choices.domainCardIds)
    const pre = cards.find((c) => c.id === 'premonition')!
    expect(pre.name).toBe('Premonition')
    expect(typeof pre.recallCost).toBe('number')
  })
})

describe('[s22] Tracker References and headings', () => {
  it('the Domain cards group carries the id and Recall Cost of each card, so Loadout and Vault split it exactly', () => {
    const ch = equipped()
    ch.choices.domainCardIds = [...ch.choices.domainCardIds, 'scramble', 'premonition', 'book-of-sitil', 'book-of-vagras']
    const group = characterRules(ch, setup).find((g) => g.title === 'Domain cards')!
    const ids = group.items.map((f) => f.card!.id)
    expect(new Set(ids)).toEqual(new Set(ch.choices.domainCardIds))
    for (const f of group.items) expect(typeof f.card!.recallCost).toBe('number')
    const held = heldCards(ch, setup).map((c) => c.id)
    const { loadout, vault } = loadoutOf(emptyPlay(), held)
    expect([loadout.length, vault.length]).toEqual([5, 1])
    expect(new Set([...loadout, ...vault])).toEqual(new Set(ids))
  })

  it('the Traits and Experiences headings point at real wiki pages; the sheet view gives all six traits and the experiences', () => {
    const wiki = JSON.parse(readFileSync('src/wiki/wiki.json', 'utf8'))
    const pages: { id: string }[] = Array.isArray(wiki.pages ?? wiki) ? (wiki.pages ?? wiki) : Object.values(wiki.pages ?? wiki)
    for (const id of ['srd-traits', 'srd-experiences']) expect(pages.some((p) => p.id === id), id).toBe(true)
    const v = sheetView(equipped(), setup)
    expect(Object.keys(v.traits).sort()).toEqual(['agility', 'finesse', 'instinct', 'knowledge', 'presence', 'strength'])
    expect(v.experiences.map((e) => [e.text, e.bonus])).toEqual([['Sailor', 2], ['Liar', 2]])
  })
})
