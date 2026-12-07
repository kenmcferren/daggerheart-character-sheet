import { describe, it, expect } from 'vitest'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { buildCreation } from '../src/engine/creation'
import { validateCreation } from '../src/engine/rules'
import { classCard, classList, startingCardRule, swapWords, cardTypeProblem } from '../src/engine/classCards'
import { domainCardProblem, progressOf } from '../src/engine/levelup'
import { sheetView } from '../src/engine/sheetView'
import { validatePack } from '../src/engine/packs'
import { renderSheet, type SheetFonts } from '../src/pdf/sheet'
import { withRecording, outside } from './lib/record'
import { equipped } from './lib/levelup-paths'
import { ARMS } from './lib/packs'
import { describeRecord } from '../src/ui/describe'
import { characterTracks, heldCards } from '../src/engine/play'
import { emptyPlay, loadoutOf, moveCard, namesOf, pickOne, playProblems, rest, restoreSnapshot, saveSnapshot, setName, setValue, valueOf } from '../src/engine/playState'

const pack = (f: string) => JSON.parse(readFileSync(`packs/core/${f}.json`, 'utf8'))
const PACKS = [pack('srd-core'), pack('srd-frames'), pack('starfinder'), ...ARMS]
const plain = buildCreation(PACKS)
const sh = buildCreation(PACKS, { supplements: ['starfinder-classes'] })
const reg = sh.registry
const font = (f: string) => new Uint8Array(readFileSync(`assets/fonts/${f}`))
const fonts: SheetFonts = {
  body: font('source-sans-3-latin-400-normal.woff'), bold: font('source-sans-3-latin-700-normal.woff'),
  italic: font('source-sans-3-latin-400-italic.woff'), boldItalic: font('source-sans-3-latin-700-italic.woff'),
  heading: font('cinzel-latin-700-normal.woff'),
}
const STARHEART = ['envoy', 'mystic', 'operative', 'solarian', 'soldier', 'witchwarper', 'mechanic', 'technomancer', 'biohacker', 'aspis-sleeper']
const cls = (id: string) => reg.classes.get(id) as any
const card = (id: string) => reg.domainCards.get(id) as any

/** A valid level 1 character of the class: first subclass (or the one given), cards picked to fit the class's card rules. */
function hero(classId: string, subclassId?: string) {
  const ch = equipped('wizard')
  ch.sources.supplementIds = ['starfinder-classes']
  const c = cls(classId), sub = reg.subclasses.get(subclassId ?? c.subclasses[0]) as any
  ch.choices.classId = classId; ch.choices.subclassId = sub.id
  const { count, extraDomain } = startingCardRule(c, sub)
  const pool = ([...reg.domainCards.values()] as any[]).filter((d) => d.level === 1 && !cardTypeProblem(c, d))
  const extra = extraDomain ? [pool.find((d) => d.domain === extraDomain).id] : []
  ch.choices.domainCardIds = [...extra, ...pool.filter((d) => c.domains.includes(d.domain)).slice(0, count - extra.length).map((d) => d.id)]
  ch.creation = { ...ch.creation!, potion: 'health', classItem: c.classItems }
  return ch
}

describe('[s13] Starheart classes', () => {
  it('the pack validates; ten classes with two subclasses each', () => {
    expect(() => validatePack(pack('starfinder'))).not.toThrow()
    for (const id of STARHEART) expect(cls(id).subclasses).toHaveLength(2)
  })

  it('offered only with the Starheart Classes option, alphabetical with the core classes', () => {
    expect(classList(plain).map((c) => c.id)).not.toContain('envoy')
    const on = classList(sh).map((c) => c.id)
    for (const id of STARHEART) expect(on).toContain(id)
    expect(on).toHaveLength(13 + 10)
    const off = hero('envoy'); off.sources.supplementIds = []
    expect(validateCreation(off, plain).some((i) => i.step === 'class' && /not available/.test(i.message))).toBe(true)
  })

  it('every class and subclass validates at level 1 and prints inside the margins', async () => {
    mkdirSync('TestArtifacts/sheet-samples', { recursive: true })
    for (const id of STARHEART) for (const sid of cls(id).subclasses) {
      const ch = hero(id, sid)
      expect(validateCreation(ch, sh), sid).toEqual([])
      const marks = await withRecording(async () => renderSheet(ch, sh, fonts))
      expect(marks.filter(outside), sid).toHaveLength(0)
      if (sid === cls(id).subclasses[0]) writeFileSync(`TestArtifacts/sheet-samples/starheart-${id}.pdf`, await renderSheet(ch, sh, fonts))
    }
  }, 120_000)

  it('card rules: Operative takes 3 cards, Witchwarper spells only, Neutronic adds a Splendor card', () => {
    const op = hero('operative')
    expect(op.choices.domainCardIds).toHaveLength(3)
    op.choices.domainCardIds = op.choices.domainCardIds.slice(0, 2)
    expect(validateCreation(op, sh).some((i) => i.step === 'domain-cards')).toBe(true)

    const ww = hero('witchwarper', 'witchwarper.electronic')
    ww.choices.domainCardIds = ['pick-and-pull', 'rain-of-blades', 'rune-ward']
    expect(validateCreation(ww, sh).some((i) => /only take spell/.test(i.message))).toBe(true)
    const neu = hero('witchwarper', 'witchwarper.neutronic')
    expect(neu.choices.domainCardIds.some((id) => card(id).domain === 'splendor')).toBe(true)
    neu.choices.domainCardIds = ['blighting-strike', 'umbral-veil', 'rain-of-blades']
    expect(validateCreation(neu, sh).some((i) => /Splendor/.test(i.message))).toBe(true)
    // Level up: the extra domain stays open, ability cards stay closed.
    const st = progressOf(hero('witchwarper', 'witchwarper.neutronic'), reg)
    expect(domainCardProblem(st, 2, cls('witchwarper'), reg, 'mending-touch', 2)).toBeNull()
    expect(domainCardProblem(st, 2, cls('witchwarper'), reg, 'reassurance', 2)).toMatch(/spell/)
  })

  it('word swaps on domain cards: Operative Spell/Magic -> Tech, Technomancer Codex Book -> Program, Soldier Dread Spellcast -> Strength', () => {
    expect(swapWords('Spells and spell, Spellcast Roll, magical', [{ from: 'spell', to: 'Tech' }])).toBe('Techs and Tech, Spellcast Roll, magical')
    const rune = classCard(card('rune-ward'), cls('operative'))
    expect(rune.rules).toContain('protective Tech')
    expect(rune.typeLabel).toBe('tech')
    const ava = classCard(card('book-of-ava'), cls('technomancer'))
    expect(ava.name).toBe('Program of Ava')
    expect(ava.typeLabel).toBe('program')
    expect(classCard(card('rune-ward'), cls('technomancer'))).toBe(card('rune-ward'))
    const strike = classCard(card('blighting-strike'), cls('soldier'))
    expect(strike.short ?? strike.rules).toMatch(/Strength Roll/)
    expect(strike.typeLabel).toBe('ability')
    expect(classCard(card('book-of-ava'), cls('wizard'))).toBe(card('book-of-ava'))
  })

  it('the printed card uses the swapped name and type', async () => {
    const ch = hero('technomancer')
    ch.choices.domainCardIds = ['book-of-ava', 'gifted-tracker']
    expect(validateCreation(ch, sh)).toEqual([])
    const text = (await withRecording(async () => renderSheet(ch, sh, fonts))).filter((m) => m.kind === 'text').map((m) => m.text).join(' ')
    expect(text).toContain('Program of Ava')
    expect(text).not.toContain('Book of Ava')
  }, 30_000)

  it('trackers: VP and Serum Tokens = Spellcast + Tier, Sidekick armor 4 + Tier, Envoy Tokens 6', () => {
    // Test traits: Presence +1, Knowledge +2; level 1 = Tier 1.
    const count = (classId: string, label: RegExp, sub?: string) => sheetView(hero(classId, sub), sh).resourceTrackers.find((t) => label.test(t.label))?.count
    expect(count('mystic', /^VP/, 'mystic.bondsmage')).toBe(1 + 1)
    expect(count('biohacker', /^Serum/)).toBe(2 + 1)
    expect(count('mechanic', /^Sidekick/)).toBe(4 + 1)
    expect(count('envoy', /^Envoy Tokens/)).toBe(6)
  })

  it('level-up history names cards as the class prints them (Technomancer: Program of Ava)', () => {
    const st = progressOf(hero('technomancer'), reg)
    const rec = { level: 2, advancements: [{ option: 'domain-card', fromTier: 2, cardId: 'book-of-ava' }], newCardId: 'book-of-ava', swap: { out: 'book-of-ava', in: 'book-of-ava' } } as any
    const lines = describeRecord(rec, st, reg, cls('technomancer')).join(' | ')
    expect(lines).toContain('Program of Ava')
    expect(lines).not.toContain('Book of Ava')
  })

  it('a later tracker with the same id replaces the earlier one (Tinker held objects 4 -> 6)', () => {
    const ch = hero('technomancer', 'technomancer.tinker')
    const view = sheetView(ch, sh)
    expect(view.resourceTrackers.filter((t) => /Held objects/.test(t.label)).map((t) => t.count)).toEqual([4])
  })
})

describe('[s26] Starheart cleanup', () => {
  it('Electronic Phenomenal Effect (mastery) raises the loadout to 6; before mastery, and for Neutronic, it stays 5', () => {
    const leveled = (sid: string, level: number) => {
      const ch = hero('witchwarper', sid)
      const spells = ([...reg.domainCards.values()] as any[]).filter((d) => d.type === 'spell' && cls('witchwarper').domains.includes(d.domain) && d.level <= 2 && !ch.choices.domainCardIds.includes(d.id))
      ch.history = Array.from({ length: level - 1 }, (_, i) => {
        const l = i + 2, tier = l < 5 ? 2 : l < 8 ? 3 : 4
        return { level: l, advancements: [l === 5 || l === 8 ? { option: 'subclass-upgrade', fromTier: tier, subclassId: sid } : { option: 'hit-point', fromTier: tier }], newCardId: spells[i].id } as any
      })
      ch.level = level
      return ch
    }
    const max = (sid: string, level: number) => sheetView(leveled(sid, level), sh).loadoutMax
    expect([max('witchwarper.electronic', 7), max('witchwarper.electronic', 8), max('witchwarper.neutronic', 8)]).toEqual([5, 6, 5])
    const held = heldCards(leveled('witchwarper.electronic', 8), sh).map((c) => c.id)
    expect(held.length).toBeGreaterThan(6)
    expect(loadoutOf(emptyPlay(), held, 6).loadout).toEqual(held.slice(0, 6))
    // Marks saved at 5 of 5 (the sixth card in the vault): mastery opens one slot without a swap, and no more than one.
    const at5 = { ...emptyPlay(), vault: held.slice(5) }
    const at6 = moveCard(at5, held, held[5], 'loadout', undefined, 6)
    expect(loadoutOf(at6, held, 6).loadout).toHaveLength(6)
    expect(moveCard(at6, held, held[6], 'loadout', undefined, 6)).toBe(at6)
  })

  it('tracker extras: Solarian mode and conjurations, Asanan Learner, Junk capped at 20', () => {
    const both = buildCreation(PACKS, { supplements: ['starfinder-classes', 'starfinder-communities'] })
    const ch = hero('solarian')
    ch.choices.communityId = 'sf-asanan'
    const tracks = characterTracks(ch, both, null), t = (k: string) => tracks.find((x) => x.key === k)!
    const mode = t('play:solar-mode')
    expect(mode.options).toEqual(['Graviton', 'Photon'])
    expect([valueOf(pickOne(emptyPlay(), mode, 2), mode), valueOf(pickOne(pickOne(emptyPlay(), mode, 2), mode, 1), mode)]).toEqual([2, 1])
    for (const k of ['mote', 'weapon', 'aura']) expect(t(`play:solar-${k}`)).toMatchObject({ kind: 'boxes', max: 1 })

    const exp = t('play:asanan-learner')
    expect([exp.section, exp.start]).toEqual(['experiences', 2])
    const used = setValue(setValue(emptyPlay(), exp, 1), t('play:solar-mote'), 1)
    expect(valueOf(rest(used, tracks, 'short'), exp)).toBe(1)
    expect([valueOf(rest(used, tracks, 'long'), exp), valueOf(rest(used, tracks, 'long'), t('play:solar-mote'))]).toEqual([2, 1])

    ch.choices.communityId = 'sf-scrapborn'
    const junk = characterTracks(ch, both, null).find((x) => x.key === 'count:Junk Count')!
    expect(valueOf(setValue(emptyPlay(), junk, 25), junk)).toBe(20)
  })

  it('Cataloger: Tier + Knowledge slots at mastery, one current name, kept by snapshots and checked on import', () => {
    const ch = hero('biohacker', cls('biohacker').subclasses.find((s: string) => /gene/.test(s)))
    const cat = () => characterTracks(ch, sh, null).find((x) => x.key === 'play:cataloger')
    expect(cat()).toBeUndefined()
    ch.history = [2, 3, 4, 5, 6, 7, 8].map((l) => ({ level: l, advancements: [l === 5 || l === 8 ? { option: 'subclass-upgrade', fromTier: l === 5 ? 3 : 4, subclassId: ch.choices.subclassId } : { option: 'hit-point', fromTier: l < 5 ? 2 : 3 }], newCardId: 'rune-ward' }) as any)
    ch.level = 8
    const t = cat()!, view = sheetView(ch, sh)
    expect(t.max).toBe(4 + (view.traits.knowledge ?? 0))
    expect(view.experiences.some((e) => e.text === t.fills)).toBe(true)
    const p = pickOne(setName(setName(emptyPlay(), t, 0, 'Goblin'), t, 1, 'Ooze'), t, 2)
    expect([namesOf(p, t).slice(0, 3), valueOf(p, t)]).toEqual([['Goblin', 'Ooze', ''], 2])
    expect(valueOf(setName(p, t, 1, ''), t)).toBe(0)
    const saved = saveSnapshot(p, '', '2026-12-07T10:00:00Z', 's1')
    expect(namesOf(restoreSnapshot(setName(saved, t, 0, 'Dragon'), 's1'), t)[0]).toBe('Goblin')
    expect(playProblems(saved)).toEqual([])
    expect(playProblems({ ...saved, names: { x: [1] } })).toHaveLength(1)
  })
})
