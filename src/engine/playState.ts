/**
 * Play state (Series 21, `Docs/save-format.md`): what is marked at the table, kept apart from the sheet (owner D3 B:
 * the printed sheet never shows it). Loose by design (owner D2): no undo or history, only snapshots the player saves.
 * A character's lives on its library record (D1 A), a ship's on the ship record.
 */
export interface PlayMarks {
  /** Track key -> current value. A track with no value reads as its start (0 marked, or the gear's starting count). */
  values: Record<string, number>
  /** Conditions on now: the SRD ones and any free text the player adds. */
  conditions: string[]
  /** Domain cards the player moved to the vault (Series 22). Missing = none moved: the loadout is the first five held. */
  vault?: string[]
  /** Written names by track key (Series 26, Cataloger): one per slot, '' = empty. The track's value is the current slot (0 = none). */
  names?: Record<string, string[]>
}
export interface PlaySnapshot extends PlayMarks { id: string; name: string; savedAt: string }
export interface PlayState extends PlayMarks { snapshots: PlaySnapshot[] }

export const CONDITIONS = ['Hidden', 'Restrained', 'Vulnerable'] as const
export const HOPE_SLOTS = 6
/** Domain cards a loadout holds at most (subclass, ancestry and community cards don't count), unless a feature raises it (`SheetView.loadoutMax`). */
export const LOADOUT_MAX = 5

export const emptyPlay = (): PlayState => ({ values: {}, conditions: [], snapshots: [] })

/**
 * One thing to count. `boxes` are marked from the left up to `max`; a `count` is a number with minus and plus
 * (`max` null = no upper limit). Series 26: a `choice` is one of `options` (value = its place, 0 = none); `names` is a
 * list of `max` written names, the value being the current one. Keys stay stable across level ups so marks carry over.
 */
export interface Track {
  key: string
  label: string
  section: 'marks' | 'items' | 'experiences' | 'features' | 'hull' | 'tokens'
  kind: 'boxes' | 'count' | 'choice' | 'names'
  max: number | null
  start: number
  options?: string[]
  /** `names`: the Experience whose blank the current name fills. */
  fills?: string
  /** Where it comes from, shown small under the label (a card, a feature, a unit such as "handfuls"). */
  note?: string
  /** The name to look up in the wiki (`src/wiki/links.ts` kinds). */
  wiki?: { kind: 'item' | 'card' | 'feature'; name: string; owner?: string }
  /** A rules page for a core mark, as a wiki address ("page/section"), when it has no pack name to look up. */
  rule?: string
  /** When it goes back to its start by itself (Series 22; use boxes clear, a count refills): a short or long rest ('rest'), a long rest only, or a ship's Refuel. */
  resets?: Reset
}

export type Reset = 'rest' | 'long-rest' | 'refuel'
/** A use tracker's reset, read from its label ("Once per rest", "Once per long rest"); anything else clears by hand. */
export function resetOf(label: string | undefined): Reset | undefined {
  const l = (label ?? '').trim().toLowerCase()
  return l === 'once per rest' ? 'rest' : l === 'once per long rest' ? 'long-rest' : l === 'once per refuel' ? 'refuel' : undefined
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isCount = (v: unknown) => Number.isInteger(v) && (v as number) >= 0
const marksProblems = (m: Record<string, unknown>, at: string): string[] => {
  const errs: string[] = []
  if (!isObj(m.values) || !Object.values(m.values).every(isCount)) errs.push(`${at}.values must map names to whole numbers`)
  if (!Array.isArray(m.conditions) || !m.conditions.every((c) => typeof c === 'string')) errs.push(`${at}.conditions must be a list of names`)
  if (m.vault !== undefined && (!Array.isArray(m.vault) || !m.vault.every((c) => typeof c === 'string'))) errs.push(`${at}.vault must be a list of card ids`)
  if (m.names !== undefined && (!isObj(m.names) || !Object.values(m.names).every((l) => Array.isArray(l) && l.every((n) => typeof n === 'string')))) errs.push(`${at}.names must map names to lists of text`)
  return errs
}

/** Shape problems in a play block (empty = fine). */
export function playProblems(p: unknown): string[] {
  if (!isObj(p)) return ['play must be an object']
  const errs = marksProblems(p, 'play')
  if (!Array.isArray(p.snapshots)) return [...errs, 'play.snapshots must be a list']
  p.snapshots.forEach((s, i) => {
    if (!isObj(s) || typeof s.id !== 'string' || typeof s.name !== 'string' || typeof s.savedAt !== 'string') errs.push(`play.snapshots[${i}] needs an id, name and savedAt`)
    else errs.push(...marksProblems(s, `play.snapshots[${i}]`))
  })
  return errs
}

const clamp = (t: Track, v: number) => Math.max(0, Math.min(t.max ?? Infinity, Math.round(v)))
/** The track's value now: the stored one if any, else its start, kept inside its limits (a level change can lower a max). */
export const valueOf = (p: PlayMarks | null | undefined, t: Track) => clamp(t, p?.values[t.key] ?? t.start)

export function setValue(p: PlayState, t: Track, v: number): PlayState {
  return { ...p, values: { ...p.values, [t.key]: clamp(t, v) } }
}

/** Tapping box `i` (0-based) marks up to it; tapping the last marked box clears it. */
export const tapBox = (p: PlayState, t: Track, i: number) => setValue(p, t, valueOf(p, t) === i + 1 ? i : i + 1)

/** Picking option or name `n` (1-based) makes it the current one; picking the current one again clears it. */
export const pickOne = (p: PlayState, t: Track, n: number) => setValue(p, t, valueOf(p, t) === n ? 0 : n)

/** The written names of a `names` track, one per slot. */
export const namesOf = (p: PlayMarks | null | undefined, t: Track): string[] => Array.from({ length: t.max ?? 0 }, (_, i) => p?.names?.[t.key]?.[i] ?? '')

/** Writes the name in slot `i` (0-based). Emptying the current slot leaves no current name. */
export function setName(p: PlayState, t: Track, i: number, name: string): PlayState {
  const list = namesOf(p, t)
  if (i < 0 || i >= list.length) return p
  list[i] = name
  const next = { ...p, names: { ...p.names, [t.key]: list } }
  return !name.trim() && valueOf(p, t) === i + 1 ? setValue(next, t, 0) : next
}

export function toggleCondition(p: PlayState, name: string): PlayState {
  const n = name.trim()
  if (!n) return p
  return { ...p, conditions: p.conditions.includes(n) ? p.conditions.filter((c) => c !== n) : [...p.conditions, n] }
}

/** Saves the marks now as a snapshot, newest first. */
export function saveSnapshot(p: PlayState, name: string, savedAt: string, id: string): PlayState {
  const snap: PlaySnapshot = { id, name: name.trim() || 'Saved state', savedAt, values: { ...p.values }, conditions: [...p.conditions], ...(p.vault ? { vault: [...p.vault] } : {}), ...(p.names ? { names: structuredClone(p.names) } : {}) }
  return { ...p, snapshots: [snap, ...p.snapshots] }
}

/** Goes back to a snapshot: its marks replace the current ones; the snapshot list stays as it is. */
export function restoreSnapshot(p: PlayState, id: string): PlayState {
  const s = p.snapshots.find((x) => x.id === id)
  if (!s) return p
  const { vault: _vault, names: _names, ...rest } = p
  return { ...rest, values: { ...s.values }, conditions: [...s.conditions], ...(s.vault ? { vault: [...s.vault] } : {}), ...(s.names ? { names: structuredClone(s.names) } : {}) }
}

export const deleteSnapshot = (p: PlayState, id: string): PlayState => ({ ...p, snapshots: p.snapshots.filter((x) => x.id !== id) })

/**
 * Rests and Refuel (Series 22, owner D1 B and D5): they only clear the use boxes that refresh then, and refill Asanan Learner on a long rest (Series 26). A short rest clears
 * "Once per rest"; a long rest also "Once per long rest"; a ship's Refuel clears "Once per Refuel". The player clears
 * Hit Points, Stress, Armor and Hope by hand.
 */
export function rest(p: PlayState, tracks: Track[], kind: 'short' | 'long' | 'refuel'): PlayState {
  const clears = (r: Reset | undefined) => (kind === 'refuel' ? r === 'refuel' : r === 'rest' || (kind === 'long' && r === 'long-rest'))
  const values = { ...p.values }
  for (const t of tracks) if (clears(t.resets)) values[t.key] = t.start
  return { ...p, values }
}

/**
 * The loadout and vault now, from the domain cards held (in the order gained). Cards the player moved to the vault stay
 * there; the rest fill the loadout in order, and any past `max` wait in the vault (a card gained with a full loadout).
 */
export function loadoutOf(p: PlayMarks | null | undefined, held: string[], max = LOADOUT_MAX): { loadout: string[]; vault: string[] } {
  const moved = new Set(p?.vault ?? [])
  const free = held.filter((id) => !moved.has(id))
  const loadout = free.slice(0, max)
  return { loadout, vault: held.filter((id) => !loadout.includes(id)) }
}

/**
 * Moves a card between loadout and vault (owner D3: no Stress is marked for the player). Into a full loadout it needs a
 * card to send back (`swapOut`); without one nothing changes. The vault is stored whole, so the split stays as shown.
 */
export function moveCard(p: PlayState, held: string[], id: string, to: 'loadout' | 'vault', swapOut?: string, max = LOADOUT_MAX): PlayState {
  const { loadout } = loadoutOf(p, held, max)
  if (!held.includes(id)) return p
  let next = loadout.filter((x) => x !== id)
  if (to === 'loadout') {
    if (loadout.includes(id)) return p
    if (next.length >= max) {
      if (!swapOut || !next.includes(swapOut)) return p
      next = next.filter((x) => x !== swapOut)
    }
    next = [...next, id]
  } else if (!loadout.includes(id)) return p
  return { ...p, vault: held.filter((x) => !next.includes(x)) }
}
