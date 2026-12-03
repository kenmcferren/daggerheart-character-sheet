import { useEffect, useMemo, useState } from 'react'
import type { Character } from '../engine/character'
import { importSaveFile } from '../engine/saves'
import type { Ship, ShipRole } from '../engine/ship'
import { validateCreation } from '../engine/rules'
import { MAX_LEVEL } from '../engine/levelup'
import { allSupplements, setupFor, setupOf, shipLabel, shipStore, store } from './data'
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

/** The Characters tab (saved characters and ships, import) or the Create tab (new character, new ship). */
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
  const [ships, setShips] = useState<Ship[]>([])
  const setup = useMemo(() => setupFor(null, supps), [supps])
  const refresh = () => Promise.all([store.lineages(), store.list(), shipStore.list()]).then(([l, r, sh]) => { setSaved(l); setCorrupt([...r.corruptIds, ...sh.corruptIds]); setShips(sh.ships) }).catch((e) => setMsg(String(e)))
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
  const namesOf = (c: Character) => [c.sources.campaignFrameId, ...(c.sources.supplementIds ?? [])].map((id) => supplements.find((f) => f.id === id)?.name).filter(Boolean).join(', ')

  async function importFile(file: File | undefined) {
    if (!file) return
    try {
      const f = importSaveFile(await file.text())
      if (f.kind === 'ship') { await shipStore.save(f.ship); await refresh(); onOpenShip(f.ship); return }
      const c = f.character
      await store.save(c)
      await refresh()
      onOpen(c)
    } catch (e) { setMsg(e instanceof Error ? e.message : String(e)) }
  }

  return (
    <div className="start">
      {section === 'create' && <>
      <section className="panel">
        <h2>New character</h2>
        <p className="hint">Guided character creation from the SRD. Your characters are saved on this device.</p>
        <fieldset>
          <legend>Campaign options (optional)</legend>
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
        </fieldset>
        {blocked && (
          <div className="panel warn" role="alert">
            <h3>Conflicts</h3>
            <ul>{setup.conflicts.map((c, i) => <li key={i}>{c.message}</li>)}</ul>
          </div>
        )}
        <button type="button" className="primary" disabled={blocked} onClick={() => onStart(supps)}>Start creating</button>
        {blocked && <p className="hint">{CHECK_BLOCKED}</p>}
      </section>

      <section className="panel">
        <h2>New ship</h2>
        <p className="hint">Starheart ships. Build a pilot's Solo Flier on its own, or open any saved character (new or old) and use its Ships section to make one for them. Or build the party's shared Hub Ship.</p>
        <div className="ship-actions">
          <button type="button" className="primary" onClick={() => onNewShip('flier')}>New Solo Flier</button>
          <button type="button" className="primary" onClick={() => onNewShip('hub')}>New Hub Ship</button>
        </div>
      </section>
      </>}

      {section === 'characters' && <section className="panel">
        <div className="panel-head"><h2>Saved characters</h2><button type="button" className="primary" onClick={onCreate}>+ New</button></div>
        {msg && <p className="issues" role="alert">{msg}</p>}
        {saved.length === 0 && <p className="hint">None yet. Your characters are saved on this device.</p>}
        <ul className="saved">
          {saved.map(({ latest: c, versionCount }) => (
            <li key={c.lineageId}>
              <button type="button" className="link" onClick={() => onOpen(c)}>{c.name || 'Unnamed character'}</button>
              <span className="meta">{c.choices.classId ?? 'no class yet'} · level {c.level} · {namesOf(c) || 'no campaign options'} · {new Date(c.updatedAt).toLocaleString()}</span>
              <button type="button" className="primary" disabled={!!blockReason(c)} title={blockReason(c)} onClick={() => onLevelUp(c)}>Level up</button>
              {versionCount > 1 && <button type="button" onClick={() => void openVersions(showVersions === c.lineageId ? null : c.lineageId)}>{versionCount} versions</button>}
              <button type="button" onClick={async () => { if (confirm(`Delete ${c.name || 'this character'} and all ${versionCount} saved version(s)?`)) { await store.removeLineage(c.lineageId); await shipStore.unlinkCharacter(c.lineageId); await refresh() } }}>Delete</button>
              {showVersions === c.lineageId && <div style={{ flexBasis: '100%' }}><Versions versions={versions} onOpen={onOpen} onLevelUp={onLevelUp} onChanged={() => { void refresh(); void openVersions(c.lineageId) }} /></div>}
            </li>
          ))}
        </ul>
        <h2>Saved ships</h2>
        {ships.length === 0 && <p className="hint">None yet.</p>}
        <ul className="saved">
          {ships.map((s) => (
            <li key={s.id}>
              <button type="button" className="link" onClick={() => onOpenShip(s)}>{s.name || 'Unnamed ship'}</button>
              <span className="meta">{shipLabel(s)} · {s.characterLineageId ? `pilot ${pilotName(s.characterLineageId)}` : 'no pilot linked'} · {new Date(s.updatedAt).toLocaleString()}</span>
              <button type="button" onClick={async () => { if (confirm(`Delete ${s.name || 'this ship'}?`)) { await shipStore.remove(s.id); await refresh() } }}>Delete</button>
            </li>
          ))}
        </ul>
        {corrupt.length > 0 && <p className="hint">{corrupt.length} saved record(s) could not be read and were skipped.</p>}
        <label className="file">Import a character or ship JSON file<input type="file" accept="application/json,.json" onChange={(e) => void importFile(e.target.files?.[0])} /></label>
      </section>}
    </div>
  )
}
