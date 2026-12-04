import type { KeyValueStore } from './saves'
import { playProblems, type PlayState } from './playState'

/** Save library (Series 18, `Docs/save-format.md`): one record per character, shared by every saved level. */

export const LINEAGE_PREFIX = 'lineage:'
export const LINEAGE_SCHEMA_VERSION = 1

/** The character's inventory (owner D1 A: one per character). Null on the lineage record = the creator's picks still print. */
export interface Gear {
  armorId: string | null
  /** Equipped weapons fill the sheet's weapon boxes (the entry's own weaponSlot says primary, secondary or wheelchair); the rest are carried. */
  weapons: { entryId: string; equipped: boolean }[]
  items: GearItem[]
  currency: { name: string; amount: number }
}

export interface GearItem { name: string; qty: number; entryId?: string; rules?: string }

/** One kit line on the sheet: "Name (rules)", with "(x3)" when more than one is held. */
export const itemLine = (i: GearItem) => `${i.name}${i.rules ? ` (${i.rules})` : ''}${i.qty > 1 ? ` (x${i.qty})` : ''}`

export interface LineageRecord {
  kind: 'lineage'
  schemaVersion: number
  lineageId: string
  updatedAt: string
  archived: boolean
  gear: Gear | null
  /** Marks at the table (Series 21 tracker, owner D1 A: one set per character, kept through level ups). Missing = nothing marked. */
  play?: PlayState
}

export class LineageError extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isWhole = (v: unknown) => Number.isInteger(v) && (v as number) >= 0

export function newLineage(lineageId: string, now = new Date().toISOString()): LineageRecord {
  return { kind: 'lineage', schemaVersion: LINEAGE_SCHEMA_VERSION, lineageId, updatedAt: now, archived: false, gear: null }
}

/** Shape problems in a gear block (empty = fine). */
export function gearProblems(g: unknown): string[] {
  if (!isObj(g)) return ['gear must be an object']
  const errs: string[] = []
  if (g.armorId !== null && typeof g.armorId !== 'string') errs.push('gear.armorId must be a string or null')
  if (!Array.isArray(g.weapons) || !g.weapons.every((w) => isObj(w) && typeof w.entryId === 'string' && typeof w.equipped === 'boolean')) errs.push('gear.weapons is malformed')
  if (!Array.isArray(g.items) || !g.items.every((i) => isObj(i) && typeof i.name === 'string' && isWhole(i.qty)
    && (i.entryId === undefined || typeof i.entryId === 'string') && (i.rules === undefined || typeof i.rules === 'string'))) errs.push('gear.items is malformed')
  const c = g.currency
  if (!isObj(c) || typeof c.name !== 'string' || typeof c.amount !== 'number' || !Number.isFinite(c.amount) || c.amount < 0) errs.push('gear.currency is malformed')
  return errs
}

/** Shape check for untrusted data (stored record, import file). */
export function validateLineage(input: unknown): LineageRecord {
  if (!isObj(input) || input.kind !== 'lineage') throw new LineageError('Not a character library record')
  if (input.schemaVersion !== LINEAGE_SCHEMA_VERSION) throw new LineageError(`Unsupported library record schemaVersion ${String(input.schemaVersion)}`)
  const errs: string[] = []
  if (typeof input.lineageId !== 'string' || input.lineageId === '') errs.push('lineageId must be a non-empty string')
  if (typeof input.updatedAt !== 'string') errs.push('updatedAt must be a string')
  if (typeof input.archived !== 'boolean') errs.push('archived must be true or false')
  if (input.gear !== null) errs.push(...gearProblems(input.gear))
  if (input.play !== undefined) errs.push(...playProblems(input.play))
  if (errs.length) throw new LineageError(`Invalid library record: ${errs.join('; ')}`)
  return input as unknown as LineageRecord
}

/** Lineage records are made on first need; a character without one behaves as before Series 18. */
export class LineageStore {
  private kv: KeyValueStore
  private now: () => string

  constructor(kv: KeyValueStore, now: () => string = () => new Date().toISOString()) {
    this.kv = kv
    this.now = now
  }

  async load(lineageId: string): Promise<LineageRecord | null> {
    const raw = await this.kv.get(LINEAGE_PREFIX + lineageId)
    return raw === undefined ? null : validateLineage(raw)
  }

  /** The stored record, or the defaults a character without one has. Never writes. */
  async get(lineageId: string): Promise<LineageRecord> {
    return (await this.load(lineageId)) ?? newLineage(lineageId, this.now())
  }

  async save(r: LineageRecord): Promise<LineageRecord> {
    const rec = validateLineage({ ...r, updatedAt: this.now() })
    await this.kv.set(LINEAGE_PREFIX + rec.lineageId, rec)
    return rec
  }

  /** Reads (or starts) the record, applies the change, saves. */
  async update(lineageId: string, change: (r: LineageRecord) => LineageRecord): Promise<LineageRecord> {
    return this.save(change(await this.get(lineageId)))
  }

  setArchived(lineageId: string, archived: boolean) { return this.update(lineageId, (r) => ({ ...r, archived })) }
  setGear(lineageId: string, gear: Gear | null) { return this.update(lineageId, (r) => ({ ...r, gear })) }
  setPlay(lineageId: string, play: PlayState) { return this.update(lineageId, (r) => ({ ...r, play })) }

  async remove(lineageId: string): Promise<void> {
    await this.kv.del(LINEAGE_PREFIX + lineageId)
  }

  /** Every stored record by lineage id. Corrupt records are skipped and reported, not fatal. */
  async all(): Promise<{ records: Map<string, LineageRecord>; corruptIds: string[] }> {
    const records = new Map<string, LineageRecord>()
    const corruptIds: string[] = []
    for (const key of (await this.kv.keys()).filter((k) => k.startsWith(LINEAGE_PREFIX))) {
      try {
        const r = validateLineage(await this.kv.get(key))
        records.set(r.lineageId, r)
      } catch {
        corruptIds.push(key.slice(LINEAGE_PREFIX.length))
      }
    }
    return { records, corruptIds }
  }
}
