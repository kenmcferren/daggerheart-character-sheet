import { CharacterError, validateCharacter, type Character } from './character'
import { validateLineage, type LineageRecord, type LineageStore } from './library'
import { importSaveFile, type CharacterStore, type ShipStore } from './saves'
import { validateShip, type Ship } from './ship'

/** Export file for one character or the whole library (Series 18, `Docs/save-format.md`). */
export interface LibraryFile {
  kind: 'dh-library'
  formatVersion: number
  exportedAt: string
  characters: Character[]
  lineages: LineageRecord[]
  ships: Ship[]
}

export const LIBRARY_FORMAT_VERSION = 1

export interface Stores { chars: CharacterStore; lineages: LineageStore; ships: ShipStore }

const fileOf = (characters: Character[], lineages: LineageRecord[], ships: Ship[], now: string): LibraryFile =>
  ({ kind: 'dh-library', formatVersion: LIBRARY_FORMAT_VERSION, exportedAt: now, characters, lineages, ships })

/** One character: every saved level, its library record (gear, archived), and its linked ships. */
export async function exportCharacterFile(s: Stores, lineageId: string, now = new Date().toISOString()): Promise<LibraryFile> {
  const characters = await s.chars.versionsOf(lineageId)
  if (!characters.length) throw new Error(`No character "${lineageId}"`)
  const rec = await s.lineages.load(lineageId)
  return fileOf(characters, rec ? [rec] : [], await s.ships.forCharacter(lineageId), now)
}

/** Everything saved, archived items included. Records that cannot be read are left out (the lists report them). */
export async function exportLibraryFile(s: Stores, now = new Date().toISOString()): Promise<LibraryFile> {
  const [{ characters }, { records }, { ships }] = await Promise.all([s.chars.list(), s.lineages.all(), s.ships.list()])
  return fileOf(characters, [...records.values()], ships, now)
}

export const fileText = (f: LibraryFile) => JSON.stringify(f, null, 2)

/** `<name>.dh.json` for one character, `daggerheart-library-<date>.dh.json` for everything. */
export function fileName(f: LibraryFile, whole: boolean): string {
  if (whole) return `daggerheart-library-${f.exportedAt.slice(0, 10)}.dh.json`
  const top = [...f.characters].sort((a, b) => b.level - a.level)[0]
  return `${(top?.name || 'character').replace(/[^\w-]+/g, '-')}.dh.json`
}

/**
 * Reads an export file: a library file, or an older single character or ship file. Everything is checked
 * before anything is saved; the first problem is reported with the item it is in.
 */
export function readImport(text: string): LibraryFile {
  let data: unknown
  try { data = JSON.parse(text) } catch { throw new CharacterError('File is not valid JSON') }
  const d = data as Partial<LibraryFile> | null
  if (!d || typeof d !== 'object' || d.kind !== 'dh-library') {
    const old = importSaveFile(text)
    return old.kind === 'ship' ? fileOf([], [], [old.ship], '') : fileOf([old.character], [], [], '')
  }
  if (d.formatVersion !== LIBRARY_FORMAT_VERSION) throw new CharacterError(`This file is from a newer version of the app (format ${String(d.formatVersion)})`)
  if (!Array.isArray(d.characters) || !Array.isArray(d.lineages) || !Array.isArray(d.ships)) throw new CharacterError('File is missing its characters, records or ships list')
  const check = <T>(list: unknown[], what: string, fn: (x: unknown) => T, label: (x: unknown) => string): T[] => list.map((x, i) => {
    try { return fn(x) } catch (e) { throw new CharacterError(`${what} ${i + 1} (${label(x)}): ${e instanceof Error ? e.message : String(e)}`) }
  })
  const nameOf = (x: unknown): string => { const n = (x as { name?: unknown } | null)?.name; return typeof n === 'string' && n ? n : 'no name' }
  const characters = check(d.characters, 'Character', validateCharacter, nameOf)
  const lineages = check(d.lineages, 'Character record', validateLineage, (x) => String((x as { lineageId?: unknown })?.lineageId ?? '?'))
  const ships = check(d.ships, 'Ship', validateShip, nameOf)
  return fileOf(characters, lineages, ships, String(d.exportedAt ?? ''))
}

export type Choice = 'replace' | 'keep' | 'skip'

/** Something in the file that is already saved: a character (by lineage, or any of its level ids) or a ship (by id). */
export interface Clash {
  key: string
  kind: 'character' | 'ship'
  name: string
  fileDate: string
  savedName: string
  savedDate: string
}

const groups = (chars: Character[]) => {
  const m = new Map<string, Character[]>()
  for (const c of chars) m.set(c.lineageId, [...(m.get(c.lineageId) ?? []), c])
  return m
}
const newest = (cs: Character[]) => [...cs].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]

export async function findClashes(f: LibraryFile, s: Stores): Promise<Clash[]> {
  const [{ characters: saved }, { ships: savedShips }] = await Promise.all([s.chars.list(), s.ships.list()])
  const out: Clash[] = []
  for (const [lineageId, cs] of groups(f.characters)) {
    const ids = new Set(cs.map((c) => c.id))
    const hit = saved.filter((c) => c.lineageId === lineageId || ids.has(c.id))
    if (!hit.length) continue
    const mine = newest(cs), theirs = newest(hit)
    out.push({ key: `character:${lineageId}`, kind: 'character', name: mine.name || 'Unnamed character', fileDate: mine.updatedAt, savedName: theirs.name || 'Unnamed character', savedDate: theirs.updatedAt })
  }
  for (const sh of f.ships) {
    const hit = savedShips.find((x) => x.id === sh.id)
    if (hit) out.push({ key: `ship:${sh.id}`, kind: 'ship', name: sh.name || 'Unnamed ship', fileDate: sh.updatedAt, savedName: hit.name || 'Unnamed ship', savedDate: hit.updatedAt })
  }
  return out
}

export interface ImportResult { added: number; replaced: number; copied: number; skipped: number; first: { character?: Character; ship?: Ship } }

const newId = () => globalThis.crypto.randomUUID()

/**
 * Saves the file. A clash without a choice is skipped. Replace: the file's copy wins (every saved level of that
 * character, and anything sharing a level id, is swapped for the file's). Keep both: the file's copy gets new ids
 * and " (imported)"; ships in the file follow their pilot's new id.
 */
export async function applyImport(f: LibraryFile, choices: Map<string, Choice>, s: Stores, makeId: () => string = newId): Promise<ImportResult> {
  const clashes = new Set((await findClashes(f, s)).map((c) => c.key))
  const r: ImportResult = { added: 0, replaced: 0, copied: 0, skipped: 0, first: {} }
  const recs = new Map(f.lineages.map((x) => [x.lineageId, x]))
  const moved = new Map<string, string>() // file lineage id -> new lineage id (keep both)
  const { characters: saved } = await s.chars.list()

  for (const [lineageId, cs] of groups(f.characters)) {
    const key = `character:${lineageId}`
    const choice: Choice | 'add' = clashes.has(key) ? choices.get(key) ?? 'skip' : 'add'
    if (choice === 'skip') { r.skipped++; continue }
    let out = cs
    let lineage = lineageId
    if (choice === 'keep') {
      lineage = makeId()
      moved.set(lineageId, lineage)
      const ids = new Map(cs.map((c) => [c.id, makeId()]))
      out = cs.map((c) => ({ ...c, id: ids.get(c.id)!, lineageId: lineage, parentId: c.parentId ? ids.get(c.parentId) ?? null : null, name: `${c.name || 'Unnamed character'} (imported)` }))
    }
    if (choice === 'replace') {
      const ids = new Set(cs.map((c) => c.id))
      for (const old of new Set(saved.filter((c) => c.lineageId === lineageId || ids.has(c.id)).map((c) => c.lineageId))) await s.chars.removeLineage(old)
    }
    for (const c of out) await s.chars.save(c)
    const rec = recs.get(lineageId)
    if (rec) await s.lineages.save({ ...rec, lineageId: lineage })
    r[choice === 'add' ? 'added' : choice === 'keep' ? 'copied' : 'replaced']++
    r.first.character ??= newest(out)
  }

  for (const sh of f.ships) {
    const key = `ship:${sh.id}`
    const choice: Choice | 'add' = clashes.has(key) ? choices.get(key) ?? 'skip' : 'add'
    if (choice === 'skip') { r.skipped++; continue }
    const pilot = sh.characterLineageId ? moved.get(sh.characterLineageId) ?? sh.characterLineageId : null
    const id = choice === 'keep' ? makeId() : sh.id
    const out = choice === 'keep'
      ? { ...sh, id, lineageId: id, parentId: null, characterLineageId: pilot, name: `${sh.name || 'Unnamed ship'} (imported)` }
      : { ...sh, characterLineageId: pilot }
    const stored = await s.ships.save(out)
    r.first.ship ??= stored
    r[choice === 'add' ? 'added' : choice === 'keep' ? 'copied' : 'replaced']++
  }
  return r
}
