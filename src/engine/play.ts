import type { Character } from './character'
import type { CreationSetup } from './creation'
import { seedGear, withGear } from './gear'
import type { Gear } from './library'
import { HOPE_SLOTS, resetOf, type Track } from './playState'
import type { Tracker } from './rules'
import { sheetView } from './sheetView'
import { SYSTEMS, shipCardsHeld, shipStats, type Ship, type ShipRules } from './ship'

/** What a character or ship can count at the table (Series 21); the marks themselves are in `playState.ts`. */
type Any = any

const trackerMax = (t: Tracker, traits: Partial<Record<string, number>>) =>
  typeof t.count === 'number' ? t.count : Math.max(1, (t.count.trait ? traits[t.count.trait] : 1) ?? 1)

/** Everything a character can count at the table, read from its sheet at this level with this gear. */
export function characterTracks(ch: Character, setup: CreationSetup, gear: Gear | null): Track[] {
  const reg = setup.registry
  const view = sheetView(withGear(ch, gear), setup)
  const st = view.stats
  const g = gear ?? seedGear(ch, setup)
  // "Gold (handfuls)" reads as Gold with the unit underneath; a frame currency without a unit stays whole.
  const money = g.currency.name.match(/^(.*?)\s*\((.+)\)$/) ?? [g.currency.name, g.currency.name || 'Gold', undefined]
  const out: Track[] = [
    { key: 'hp', label: 'Hit Points', section: 'marks', kind: 'boxes', max: st.hitPoints, start: 0, rule: 'srd-core-mechanics-combat/hit-points-damage-thresholds' },
    { key: 'stress', label: 'Stress', section: 'marks', kind: 'boxes', max: st.stress, start: 0, rule: 'srd-core-mechanics-combat/stress' },
    { key: 'hope', label: 'Hope', section: 'marks', kind: 'boxes', max: HOPE_SLOTS + view.extraHope, start: 0, rule: 'srd-core-mechanics-hope-and-fear/hope' },
    { key: 'armor', label: 'Armor Slots', section: 'marks', kind: 'boxes', max: st.armorScore, start: 0 },
    { key: 'gold', label: money[1], section: 'items', kind: 'count', max: null, start: g.currency.amount, note: money[2], rule: 'srd-equipment-gold' },
  ]
  for (const i of g.items) {
    out.push({ key: `item:${i.entryId ?? i.name}`, label: i.name, section: 'items', kind: 'count', max: null, start: i.qty, wiki: { kind: 'item', name: i.name } })
  }
  for (const t of view.resourceTrackers) out.push({ key: `res:${t.label}`, label: t.label, section: 'features', kind: 'boxes', max: t.count, start: 0, resets: resetOf(t.label) })
  for (const { label, max } of view.countBoxes) out.push({ key: `count:${label}`, label, section: 'features', kind: 'count', max: max ?? null, start: 0, note: max ? `max ${max}` : undefined })
  const best = Math.max(0, ...view.experiences.map((e) => e.bonus))
  for (const t of view.playTrackers) {
    const base = { key: `play:${t.id}`, label: t.label, start: 0, note: t.note }
    if (t.kind === 'choice') out.push({ ...base, section: 'features', kind: 'choice', options: t.options ?? [], max: t.options?.length ?? 0 })
    else if (t.kind === 'toggle') out.push({ ...base, section: 'features', kind: 'boxes', max: 1 })
    else if (t.kind === 'names') out.push({ ...base, section: 'features', kind: 'names', max: t.count ?? 1, fills: t.fills })
    else out.push({ ...base, section: 'experiences', kind: 'count', max: best, start: best, resets: 'long-rest' })
  }
  if (view.companion) out.push({ key: 'companion-stress', label: 'Companion Stress', section: 'features', kind: 'boxes', max: view.companion.stress, start: 0, note: view.companion.name || undefined })
  // Frame trackers (add-tracker ops), then the trackers on held domain cards, each under its card.
  const opIds = new Set(setup.ops.filter((o: Any) => o.op === 'add-tracker').map((o: Any) => String(o.id)))
  for (const t of st.trackers.filter((x) => opIds.has(x.id))) out.push({ key: `frame:${t.id}`, label: t.label, section: 'features', kind: 'boxes', max: trackerMax(t, view.traits), start: 0, resets: resetOf(t.label) })
  for (const id of view.domainCardIds) {
    const c: Any = reg.domainCards.get(id)
    for (const t of (c?.trackers ?? []) as Tracker[]) {
      out.push({ key: `card:${id}:${t.id}`, label: c.name, section: 'features', kind: 'boxes', max: trackerMax(t, view.traits), start: 0, note: t.label, wiki: { kind: 'card', name: c.name }, resets: resetOf(t.label) })
    }
  }
  return out.filter(shown)
}

/** A row of boxes with no boxes (no armor, an unfinished ship) is left out. */
const shown = (t: Track) => t.kind === 'count' || (t.max ?? 0) > 0

const TOKEN_LABEL = { analysis: 'Analysis Tokens', power: 'Power Tokens' } as const

/** Everything a ship can count: Hull Points per system, Stress, ship-wide tokens and tokens on its cards. */
export function shipTracks(rules: ShipRules, ship: Ship): Track[] {
  const st = shipStats(rules, ship)
  const name = (y: string) => rules.systems.find((s) => s.id === y)?.name ?? y
  const out: Track[] = SYSTEMS.filter((y) => st.hp[y] > 0).map((y) => ({ key: `hp:${y}`, label: name(y), section: 'hull' as const, kind: 'boxes' as const, max: st.hp[y], start: 0, note: 'Hull Points' }))
  out.push({ key: 'stress', label: 'Stress', section: 'hull', kind: 'boxes', max: st.stress, start: 0 })
  for (const t of st.tokenTrackers) out.push({ key: `token:${t.token}`, label: TOKEN_LABEL[t.token], section: 'tokens', kind: 'boxes', max: t.max, start: 0 })
  for (const c of shipCardsHeld(rules, ship)) {
    const card = { kind: 'card' as const, name: c.name }
    if (c.reloadTokens) out.push({ key: `reload:${c.id}`, label: c.name, section: 'tokens', kind: 'boxes', max: c.reloadTokens, start: 0, note: 'Reload Tokens', wiki: card })
    if (c.cardTokens) out.push({ key: `tokens:${c.id}`, label: c.name, section: 'tokens', kind: 'boxes', max: c.cardTokens.max, start: 0, note: `${c.cardTokens.name} Tokens`, wiki: card })
    if (c.usesPer) out.push({ key: `use:${c.id}`, label: c.name, section: 'tokens', kind: 'boxes', max: 1, start: 0, note: c.usesPer === 'scene' ? 'Once per scene' : 'Once per Refuel', wiki: card, resets: c.usesPer === 'refuel' ? 'refuel' : undefined })
  }
  return out.filter(shown)
}

/** The domain cards a character holds, in the order gained, with what the loadout view shows (Series 22). */
export function heldCards(ch: Character, setup: CreationSetup): { id: string; name: string; level: number | null; recallCost: number | null }[] {
  const view = sheetView(ch, setup)
  return view.domainCardIds.map((id) => {
    const c: Any = setup.registry.domainCards.get(id)
    return { id, name: c?.name ?? id, level: typeof c?.level === 'number' ? c.level : null, recallCost: typeof c?.recallCost === 'number' ? c.recallCost : null }
  })
}
