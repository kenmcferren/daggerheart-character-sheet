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
}
export interface PlaySnapshot extends PlayMarks { id: string; name: string; savedAt: string }
export interface PlayState extends PlayMarks { snapshots: PlaySnapshot[] }

export const CONDITIONS = ['Hidden', 'Restrained', 'Vulnerable'] as const
export const HOPE_SLOTS = 6

export const emptyPlay = (): PlayState => ({ values: {}, conditions: [], snapshots: [] })

/**
 * One thing to count. `boxes` are marked from the left up to `max`; a `count` is a number with minus and plus
 * (`max` null = no upper limit). Keys stay stable across level ups so marks carry over.
 */
export interface Track {
  key: string
  label: string
  section: 'marks' | 'items' | 'features' | 'hull' | 'tokens'
  kind: 'boxes' | 'count'
  max: number | null
  start: number
  /** Where it comes from, shown small under the label (a card, a feature, a unit such as "handfuls"). */
  note?: string
  /** The name to look up in the wiki (`src/wiki/links.ts` kinds). */
  wiki?: { kind: 'item' | 'card' | 'feature'; name: string; owner?: string }
  /** A rules page for a core mark, as a wiki address ("page/section"), when it has no pack name to look up. */
  rule?: string
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isCount = (v: unknown) => Number.isInteger(v) && (v as number) >= 0
const marksProblems = (m: Record<string, unknown>, at: string): string[] => {
  const errs: string[] = []
  if (!isObj(m.values) || !Object.values(m.values).every(isCount)) errs.push(`${at}.values must map names to whole numbers`)
  if (!Array.isArray(m.conditions) || !m.conditions.every((c) => typeof c === 'string')) errs.push(`${at}.conditions must be a list of names`)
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

export function toggleCondition(p: PlayState, name: string): PlayState {
  const n = name.trim()
  if (!n) return p
  return { ...p, conditions: p.conditions.includes(n) ? p.conditions.filter((c) => c !== n) : [...p.conditions, n] }
}

/** Saves the marks now as a snapshot, newest first. */
export function saveSnapshot(p: PlayState, name: string, savedAt: string, id: string): PlayState {
  const snap: PlaySnapshot = { id, name: name.trim() || 'Saved state', savedAt, values: { ...p.values }, conditions: [...p.conditions] }
  return { ...p, snapshots: [snap, ...p.snapshots] }
}

/** Goes back to a snapshot: its marks replace the current ones; the snapshot list stays as it is. */
export function restoreSnapshot(p: PlayState, id: string): PlayState {
  const s = p.snapshots.find((x) => x.id === id)
  return s ? { ...p, values: { ...s.values }, conditions: [...s.conditions] } : p
}

export const deleteSnapshot = (p: PlayState, id: string): PlayState => ({ ...p, snapshots: p.snapshots.filter((x) => x.id !== id) })
