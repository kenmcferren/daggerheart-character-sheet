import { useEffect, useMemo, useState } from 'react'
import type { Character } from '../engine/character'
import { applyImport, exportLibraryFile, fileName, fileText, findClashes, readImport, type Choice, type Clash, type LibraryFile } from '../engine/libraryFile'
import { keepStorage } from '../engine/idbStore'
import { download } from './util'
import type { Ship, ShipRole } from '../engine/ship'
import { validateCreation } from '../engine/rules'
import { MAX_LEVEL } from '../engine/levelup'
import { duplicateCharacter, duplicateShip } from '../engine/duplicate'
import { allSupplements, libraryStores, lineageStore, setupFor, setupOf, shipLabel, shipStore, store } from './data'
import { Versions } from './Versions'

const CHECK_BLOCKED = 'Fix the conflicts above (deselect one of the sources) to start.'

/** A checkbox that stands for a whole group of supplements: checked when all are on, mixed when only some are. */
function GroupBox({ name, members, supps, onChange }: { name: string; members: string[]; supps: string[]; onChange: (members: string[], on: boolean) => void }) {
  const on = members.filter((id) => supps.includes(id)).length
  return (
    <label className="inline">
      <input type="checkbox" checked={on === members.length} ref={(el) => { if (el) el.indeterminate = on > 0 && on < members.length }} onChange={() => onChange(members, on !== members.length)} />
      <strong>{name}</strong>
    </label>
  )
}

/** The Characters tab (saved characters and ships, import) or the Create tab (Series 23 D3 A: New character and New ship tiles, campaign options folded). */
export function Start({ section, onStart, onOpen, onLevelUp, onOpenShip, onNewShip, onCreate }: {
  section: 'characters' | 'create'; onCreate: () => void
  onStart: (supplements: string[]) => void; onOpen: (c: Character) => void; onLevelUp: (c: Character) => void
  onOpenShip: (s: Ship) => void; onNewShip: (role: ShipRole) => void
}) {
  const supplements = useMemo(() => allSupplements(), [])
  const [supps, setSupps] = useState<string[]>([])
  const [saved, setSaved] = useState<{ latest: Character; versionCount: number }[]>([])
  const [showVersions, setShowVersions] = useState<string | null>(null)
  const [versions, setVersions] = useState<Character[]>([])
  const [corrupt, setCorrupt] = useState<string[]>([])
  const [msg, setMsg] = useState('')
  const [note, setNote] = useState('')
  /** An import waiting on the user's answer for each clash (owner D4: ask). */
  const [pending, setPending] = useState<{ file: LibraryFile; clashes: Clash[]; at: number; choices: Map<string, Choice>; rest: boolean } | null>(null)
  const [kept, setKept] = useState<boolean | null>(null)
  useEffect(() => { void keepStorage().then(setKept) }, [])
  const [ships, setShips] = useState<Ship[]>([])
  const [archived, setArchived] = useState<Set<string>>(new Set())
  const setup = useMemo(() => setupFor(null, supps), [supps])
  const refresh = () => Promise.all([store.lineages(), store.list(), shipStore.list(), lineageStore.all()]).then(([l, r, sh, lib]) => {
    setSaved(l); setCorrupt([...r.corruptIds, ...sh.corruptIds, ...lib.corruptIds]); setShips(sh.ships)
    setArchived(new Set([...lib.records.values()].filter((x) => x.archived).map((x) => x.lineageId)))
  }).catch((e) => setMsg(String(e)))
  /** Runs a list action, refreshes, and shows what happened (or the error). */
  const act = async (fn: () => Promise<string | void>) => { setMsg(''); try { const done = await fn(); await refresh(); setNote(done || '') } catch (e) { setNote(''); setMsg(e instanceof Error ? e.message : String(e)) } }
  const charName = (c: Character) => c.name || 'Unnamed character'
  const shipName = (sh: Ship) => sh.name || 'Unnamed ship'
  const deleteCharacter = (c: Character, versionCount: number) => act(async () => {
    if (!confirm(`Delete ${charName(c)} and all ${versionCount} saved version(s)? This cannot be undone.`)) return
    await store.removeLineage(c.lineageId); await shipStore.unlinkCharacter(c.lineageId)
    return `Deleted ${charName(c)}.`
  })
  const deleteShip = (sh: Ship) => act(async () => {
    if (!confirm(`Delete ${shipName(sh)}? This cannot be undone.`)) return
    await shipStore.remove(sh.id)
    return `Deleted ${shipName(sh)}.`
  })
  const activeChars = saved.filter((x) => !archived.has(x.latest.lineageId))
  const archivedChars = saved.filter((x) => archived.has(x.latest.lineageId))
  const activeShips = ships.filter((sh) => !sh.archived)
  const archivedShips = ships.filter((sh) => sh.archived)
  const pilotName = (lineageId: string | null) => (lineageId ? saved.find((x) => x.latest.lineageId === lineageId)?.latest.name || 'Unnamed character' : '')
  const openVersions = async (lineageId: string | null) => { setShowVersions(lineageId); setVersions(lineageId ? await store.versionsOf(lineageId) : []) }
  /** Level 1 characters can level up once creation is complete; the reason is shown otherwise. */
  const blockReason = (c: Character) => (c.level >= MAX_LEVEL ? 'Highest level reached' : validateCreation(c, setupOf(c)).length ? 'Finish creation first' : '')
  useEffect(() => { void refresh() }, [])

  const toggle = (id: string) => setSupps((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  const groups = useMemo(() => {
    const m = new Map<string, typeof supplements>()
    for (const s of supplements) if (s.group) m.set(s.group, [...(m.get(s.group) ?? []), s])
    return [...m.entries()]
  }, [supplements])
  /** Check or uncheck every member of a group at once. */
  const setGroup = (members: string[], on: boolean) => setSupps((s) => (on ? [...s, ...members.filter((id) => !s.includes(id))] : s.filter((x) => !members.includes(x))))
  const blocked = setup.conflicts.length > 0
  const [shipOpen, setShipOpen] = useState(false)
  /** What the folded campaign options line says: single options, then whole groups by their name and part of a group as "name (n of m)" (checklist order). */
  const optionsLine = useMemo(() => {
    const parts: string[] = []
    for (const x of supplements) if (!x.group && supps.includes(x.id)) parts.push(x.name)
    for (const [name, members] of groups) {
      const on = members.filter((m) => supps.includes(m.id)).length
      if (on) parts.push(on === members.length ? name : `${name} (${on} of ${members.length})`)
    }
    return parts.length ? parts.join(', ') : 'None'
  }, [groups, supplements, supps])
  const namesOf = (c: Character) => [c.sources.campaignFrameId, ...(c.sources.supplementIds ?? [])].map((id) => supplements.find((f) => f.id === id)?.name).filter(Boolean).join(', ')

  async function importFile(input: HTMLInputElement) {
    const file = input.files?.[0]
    input.value = '' // the same file can be picked again
    if (!file) return
    setMsg(''); setNote('')
    try {
      const f = readImport(await file.text())
      const clashes = await findClashes(f, libraryStores)
      if (clashes.length) setPending({ file: f, clashes, at: 0, choices: new Map(), rest: false })
      else await finishImport(f, new Map())
    } catch (e) { setMsg(e instanceof Error ? e.message : String(e)) }
  }
  async function finishImport(f: LibraryFile, choices: Map<string, Choice>) {
    setPending(null)
    try {
      const r = await applyImport(f, choices, libraryStores)
      await refresh()
      // An older one-item file opens what it held, as before; a library file reports what it did.
      if (!f.exportedAt && r.first.character) return onOpen(r.first.character)
      if (!f.exportedAt && r.first.ship) return onOpenShip(r.first.ship)
      const parts = [r.added && `${r.added} added`, r.replaced && `${r.replaced} replaced`, r.copied && `${r.copied} kept as copies`, r.skipped && `${r.skipped} skipped`].filter(Boolean)
      setNote(`Imported: ${parts.join(', ') || 'nothing'}.`)
    } catch (e) { setMsg(e instanceof Error ? e.message : String(e)) }
  }
  function answer(choice: Choice) {
    if (!pending) return
    const choices = new Map(pending.choices)
    const todo = pending.rest ? pending.clashes.slice(pending.at) : [pending.clashes[pending.at]]
    for (const c of todo) choices.set(c.key, choice)
    const at = pending.at + todo.length
    if (at >= pending.clashes.length) void finishImport(pending.file, choices)
    else setPending({ ...pending, at, choices })
  }
  const exportAll = () => act(async () => { const f = await exportLibraryFile(libraryStores); download(fileName(f, true), fileText(f)); return 'Backup file saved to your downloads.' })
  const when = (iso: string) => (iso ? new Date(iso).toLocaleString() : 'unknown')

  return (
    <div className="start">
      {section === 'create' && <section className="panel create">
        <h2>Create</h2>
        <div className="create-big">
          <button type="button" className="create-tile primary" disabled={blocked} onClick={() => onStart(supps)}>
            <strong>New character</strong><small>Guided creation from the SRD, step by step, then a printable sheet. Saved on this device.</small>
          </button>
          {shipOpen ? (
            <div className="create-tile create-ship">
              <strong>New ship</strong>
              <small>Starheart ships. A Solo Flier can also be made from a saved character's Ships section, to link its pilot.</small>
              <div className="ship-actions">
                <button type="button" className="primary" onClick={() => onNewShip('flier')}>Solo Flier</button>
                <button type="button" className="primary" onClick={() => onNewShip('hub')}>Hub Ship</button>
                <button type="button" onClick={() => setShipOpen(false)}>Cancel</button>
              </div>
            </div>
          ) : (
            <button type="button" className="create-tile" aria-expanded={false} onClick={() => setShipOpen(true)}>
              <strong>New ship</strong><small>A Starheart Solo Flier for one pilot, or the party's shared Hub Ship.</small>
            </button>
          )}
        </div>
        {blocked && (
          <div className="panel warn" role="alert">
            <h3>Conflicts</h3>
            <ul>{setup.conflicts.map((c, i) => <li key={i}>{c.message}</li>)}</ul>
            <p>{CHECK_BLOCKED}</p>
          </div>
        )}
        <details className="create-options" open={blocked || undefined}>
          <summary><strong>Campaign options</strong><span>{optionsLine}</span></summary>
          <div className="create-checks">
            {supplements.filter((s) => !s.group).map((s) => (
              <label key={s.id} className="inline"><input type="checkbox" checked={supps.includes(s.id)} onChange={() => toggle(s.id)} />{s.name}</label>
            ))}
            {groups.map(([name, members]) => (
              <div key={name}>
                <GroupBox name={name} members={members.map((m) => m.id)} supps={supps} onChange={setGroup} />
                <div className="group-members">
                  {members.map((s) => (
                    <label key={s.id} className="inline"><input type="checkbox" checked={supps.includes(s.id)} onChange={() => toggle(s.id)} />{s.name}</label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </details>
        <p className="hint">Campaign options add ancestries, classes, gear and rules from the campaign frames and supplements. They apply to the next character you start.</p>
      </section>}

      {section === 'characters' && <section className="panel">
        <div className="panel-head"><h2>Saved characters</h2><button type="button" className="primary" onClick={onCreate}>+ New</button></div>
        {msg && <p className="issues" role="alert">{msg}</p>}
        <p className="hint" role="status">{note}</p>
        {pending && (() => {
          const c = pending.clashes[pending.at], left = pending.clashes.length - pending.at - 1
          return (
            <div className="panel warn clash" role="group" aria-label="Import: already saved">
              <h3>Already saved{pending.clashes.length > 1 ? ` (${pending.at + 1} of ${pending.clashes.length})` : ''}</h3>
              <p>The file has the {c.kind} <strong>{c.name}</strong> (saved {when(c.fileDate)}). This device already has <strong>{c.savedName}</strong> (saved {when(c.savedDate)}).</p>
              <div className="clash-actions">
                <button type="button" onClick={() => answer('replace')} title="The file's copy replaces the saved one">Replace</button>
                <button type="button" className="primary" onClick={() => answer('keep')} title="Save the file's copy as well, marked (imported)">Keep both</button>
                <button type="button" onClick={() => answer('skip')} title="Leave the saved one as it is">Skip</button>
              </div>
              {left > 0 && <label className="inline"><input type="checkbox" checked={pending.rest} onChange={(e) => setPending({ ...pending, rest: e.target.checked })} /> Do this for the other {left}</label>}
              <button type="button" className="link" onClick={() => { setPending(null); setNote('Import cancelled; nothing was saved.') }}>Cancel import</button>
            </div>
          )
        })()}
        {kept === false && saved.length > 0 && <p className="hint">This browser may clear saved characters if the device runs low on space. Use Export all now and then to keep a backup file.</p>}
        {activeChars.length === 0 && <p className="hint">{saved.length ? 'All your characters are archived (see Archived below).' : 'None yet. Your characters are saved on this device.'}</p>}
        <ul className="saved">
          {activeChars.map(({ latest: c, versionCount }) => (
            <li key={c.lineageId}>
              <button type="button" className="link" onClick={() => onOpen(c)}>{c.name || 'Unnamed character'}</button>
              <span className="meta">{c.choices.classId ?? 'no class yet'} · level {c.level} · {namesOf(c) || 'no campaign options'} · {new Date(c.updatedAt).toLocaleString()}</span>
              <button type="button" className="primary" disabled={!!blockReason(c)} title={blockReason(c)} onClick={() => onLevelUp(c)}>Level up</button>
              {versionCount > 1 && <button type="button" onClick={() => void openVersions(showVersions === c.lineageId ? null : c.lineageId)}>{versionCount} versions</button>}
              <button type="button" onClick={() => void act(async () => `Copied as ${charName(await duplicateCharacter(store, lineageStore, c.lineageId))}.`)}>Duplicate</button>
              <button type="button" title="Hide from this list; restore it from Archived" onClick={() => void act(async () => { await lineageStore.setArchived(c.lineageId, true); return `Archived ${charName(c)}.` })}>Archive</button>
              {showVersions === c.lineageId && <div style={{ flexBasis: '100%' }}><Versions versions={versions} onOpen={onOpen} onLevelUp={onLevelUp} onChanged={() => { void refresh(); void openVersions(c.lineageId) }} /></div>}
            </li>
          ))}
        </ul>
        <h2>Saved ships</h2>
        {activeShips.length === 0 && <p className="hint">{ships.length ? 'All your ships are archived.' : 'None yet.'}</p>}
        <ul className="saved">
          {activeShips.map((s) => (
            <li key={s.id}>
              <button type="button" className="link" onClick={() => onOpenShip(s)}>{s.name || 'Unnamed ship'}</button>
              <span className="meta">{shipLabel(s)} · {s.characterLineageId ? `pilot ${pilotName(s.characterLineageId)}` : 'no pilot linked'} · {new Date(s.updatedAt).toLocaleString()}</span>
              <button type="button" onClick={() => void act(async () => `Copied as ${shipName(await duplicateShip(shipStore, s.id))}.`)}>Duplicate</button>
              <button type="button" title="Hide from this list; restore it from Archived" onClick={() => void act(async () => { await shipStore.setArchived(s.id, true); return `Archived ${shipName(s)}.` })}>Archive</button>
            </li>
          ))}
        </ul>
        {(archivedChars.length > 0 || archivedShips.length > 0) && (
          <details className="archived">
            <summary>Archived ({archivedChars.length + archivedShips.length})</summary>
            <p className="hint">Hidden from the lists above but still saved. Restore brings one back; Delete removes it for good.</p>
            <ul className="saved">
              {archivedChars.map(({ latest: c, versionCount }) => (
                <li key={c.lineageId}>
                  <button type="button" className="link" onClick={() => onOpen(c)}>{charName(c)}</button>
                  <span className="meta">character · level {c.level} · {versionCount} version{versionCount === 1 ? '' : 's'}</span>
                  <button type="button" onClick={() => void act(async () => { await lineageStore.setArchived(c.lineageId, false); return `Restored ${charName(c)}.` })}>Restore</button>
                  <button type="button" onClick={() => void deleteCharacter(c, versionCount)}>Delete</button>
                </li>
              ))}
              {archivedShips.map((s) => (
                <li key={s.id}>
                  <button type="button" className="link" onClick={() => onOpenShip(s)}>{shipName(s)}</button>
                  <span className="meta">ship · {shipLabel(s)}</span>
                  <button type="button" onClick={() => void act(async () => { await shipStore.setArchived(s.id, false); return `Restored ${shipName(s)}.` })}>Restore</button>
                  <button type="button" onClick={() => void deleteShip(s)}>Delete</button>
                </li>
              ))}
            </ul>
          </details>
        )}
        {corrupt.length > 0 && <p className="hint">{corrupt.length} saved record(s) could not be read and were skipped.</p>}
        <div className="library-files">
          <label className="file">Import a file (a backup, a character or a ship)<input type="file" accept="application/json,.json" onChange={(e) => void importFile(e.target)} /></label>
          <button type="button" onClick={() => void exportAll()} disabled={!saved.length && !ships.length}>Export all (backup)</button>
        </div>
      </section>}
    </div>
  )
}
