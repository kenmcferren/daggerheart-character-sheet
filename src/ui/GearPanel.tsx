import { useEffect, useState } from 'react'
import type { Character, Creation } from '../engine/character'
import type { CreationSetup } from '../engine/creation'
import type { Gear, GearItem } from '../engine/library'
import { addConsumable, gearFromPicks, seedGear, withGear } from '../engine/gear'
import { armorPool, consumableChoices, weaponPool } from '../engine/rules'
import { lineageStore } from './data'
import { GearPicker } from './steps'
import { WikiName } from './WikiLink'

type Named = { id: string; name?: string; tier?: number }
const nameOf = (pool: Named[], id: string) => pool.find((e) => e.id === id)?.name ?? id
/** Summary line: name and count; the rules text shows while editing and prints on the sheet. */
const itemName = (i: GearItem) => `${i.name}${i.qty > 1 ? ` (x${i.qty})` : ''}`
const money = (c: Gear['currency']) => (c.name === 'Gold (handfuls)' ? `${c.amount} handful${c.amount === 1 ? '' : 's'} of gold` : `${c.amount} ${c.name}`)

/**
 * The character's gear (Series 18): one inventory shared by every level. Until the first edit it shows the
 * creator's picks; saving an edit stores the inventory on the character's library record.
 */
export function GearPanel({ ch, setup, updateVersion, onGear }: {
  ch: Character
  setup: CreationSetup
  /** Saves a change to this version (a frame-built weapon such as Tech's Iconic Weapon is a build choice, not gear). */
  updateVersion: (fn: (c: Character, cr: Creation) => void) => void
  onGear: (g: Gear | null) => void
}) {
  const [gear, setGear] = useState<Gear | null>(null)
  const [draft, setDraft] = useState<Gear | null>(null)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    let live = true
    void lineageStore.get(ch.lineageId).then((r) => { if (live) { setGear(r.gear); onGear(r.gear) } }).catch((e) => setMsg(`Could not read gear: ${String(e)}`))
    return () => { live = false }
  }, [ch.lineageId])

  const weapons = weaponPool(setup).entries as Named[]
  const armor = armorPool(setup) as Named[]
  const shown = gear ?? seedGear(ch, setup)
  const equipped = shown.weapons.filter((w) => w.equipped).map((w) => nameOf(weapons, w.entryId))
  const carried = shown.weapons.filter((w) => !w.equipped).map((w) => nameOf(weapons, w.entryId))

  const store = async (next: Gear | null) => {
    try {
      await lineageStore.setGear(ch.lineageId, next)
      setGear(next); onGear(next); setDraft(null); setMsg('')
    } catch (e) { setMsg(`Not saved: ${String(e)}`) }
  }
  const reset = () => { if (confirm('Go back to the gear picked in the creator? Gear edits made here are lost.')) void store(null) }

  if (!draft) return (
    <section className="panel">
      <h2>Gear</h2>
      {!gear && <p className="hint">These are the creator's picks. Editing saves an inventory shared by every level of this character.</p>}
      <dl className="summary">
        <div><dt>Weapons</dt><dd>{weaponPool(setup).builder ? 'Built in the creator (see the sheet)' : equipped.join(', ') || 'No weapon'}</dd></div>
        <div><dt>Armor</dt><dd>{shown.armorId ? nameOf(armor, shown.armorId) : 'No armor'}</dd></div>
        {carried.length > 0 && <div><dt>Carried</dt><dd>{carried.join(', ')}</dd></div>}
        <div><dt>Items</dt><dd>{shown.items.filter((i) => i.qty > 0).map(itemName).join('; ') || 'Nothing'}</dd></div>
        <div><dt>{shown.currency.name === 'Gold (handfuls)' ? 'Gold' : shown.currency.name.replace(/ \(.*\)$/, '')}</dt><dd>{money(shown.currency)}</dd></div>
      </dl>
      <button type="button" onClick={() => setDraft(structuredClone(shown))}>Edit gear</button>{' '}
      {gear && <button type="button" onClick={reset}>Reset to the creator's picks</button>}
      {msg && <p className="hint">{msg}</p>}
    </section>
  )

  const edit = (fn: (g: Gear) => void) => setDraft((d) => { const n = structuredClone(d!); fn(n); return n })
  // The creator's picker works on equipment ids: show it a character wearing the draft, and read its picks back.
  const scratch = withGear(ch, draft)
  const pickerUpdate = (fn: (c: Character, cr: Creation) => void) => {
    const next = structuredClone(scratch)
    fn(next, next.creation!)
    if (JSON.stringify(next.creation) !== JSON.stringify(scratch.creation)) updateVersion((_, cr) => Object.assign(cr, next.creation))
    setDraft(gearFromPicks(draft, next.choices.equipmentIds, setup))
  }
  const consumables = consumableChoices(setup)
  // Pack consumables show the pack's current text, so a renumbered Starheart item does not keep the number stored in the save.
  const rulesOf = (it: GearItem) => consumables.find((c) => c.id === it.entryId)?.rules ?? it.rules
  const consumableGroups = [...new Set(consumables.map((c) => c.group))]
  const carryable = [...weapons].sort((a, b) => (a.tier ?? 0) - (b.tier ?? 0) || String(a.name).localeCompare(String(b.name)))
  const save = () => void store({ ...draft, items: draft.items.map((i) => ({ ...i, name: i.name.trim() })).filter((i) => i.name) })

  return (
    <section className="panel">
      <h2>Gear</h2>
      <p className="hint">Changes here are shared by every level of this character and print on the sheet.</p>
      <GearPicker ch={scratch} cr={scratch.creation!} setup={setup} update={pickerUpdate} issues={[]} />
      {weapons.length > 0 && (
        <>
          <h3>Carried weapons</h3>
          <p className="hint">Weapons you have with you but are not holding. They print in the inventory.</p>
          <ul className="gear-carried">
            {draft.weapons.map((w, n) => w.equipped ? null : (
              <li key={`${w.entryId}-${n}`}>{nameOf(weapons, w.entryId)} <button type="button" onClick={() => edit((g) => { g.weapons.splice(n, 1) })}>Remove</button></li>
            ))}
          </ul>
          <label>Carry another weapon
            <select value="" onChange={(e) => { const id = e.target.value; if (id) edit((g) => { g.weapons.push({ entryId: id, equipped: false }) }) }}>
              <option value="">Choose a weapon</option>
              {carryable.map((w) => <option key={w.id} value={w.id}>{w.name}{w.tier ? ` (Tier ${w.tier})` : ''}</option>)}
            </select>
          </label>
        </>
      )}
      <h3>Items</h3>
      <div className="gear-items">
        {draft.items.map((it, n) => (
          <div key={n} className="gear-item">
            {/* Pack items keep their name so the sheet can read their rules from the pack. */}
            {it.entryId ? <span className="gear-item-name"><WikiName kind="item" name={it.name} /></span>
              : <input aria-label="Item" value={it.name} onChange={(e) => edit((g) => { g.items[n].name = e.target.value })} />}
            <input aria-label="How many" type="number" min={0} inputMode="numeric" value={it.qty}
              onChange={(e) => edit((g) => { g.items[n].qty = Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
            <button type="button" onClick={() => edit((g) => { g.items.splice(n, 1) })}>Remove</button>
            {rulesOf(it) && <span className="hint">{rulesOf(it)}</span>}
          </div>
        ))}
      </div>
      <button type="button" onClick={() => edit((g) => { g.items.push({ name: '', qty: 1 }) })}>Add an item</button>
      {consumables.length > 0 && (
        <label className="gear-consumable">Add a consumable
          <select value="" onChange={(e) => { const c = consumables.find((x) => x.id === e.target.value); if (c) edit((g) => addConsumable(g, c)) }}>
            <option value="">Choose a consumable</option>
            {consumableGroups.map((grp) => (
              <optgroup key={grp} label={grp}>
                {consumables.filter((c) => c.group === grp).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
      )}
      <h3>{draft.currency.name === 'Gold (handfuls)' ? 'Gold' : draft.currency.name}</h3>
      <label className="inline">
        <input type="number" min={0} inputMode="numeric" value={draft.currency.amount} style={{ width: 90 }}
          onChange={(e) => edit((g) => { g.currency.amount = Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
        {draft.currency.name === 'Gold (handfuls)' ? 'handfuls (10 handfuls = 1 bag, 10 bags = 1 chest)' : ''}
      </label>
      <div className="nav">
        <button type="button" onClick={() => setDraft(null)}>Cancel</button>
        <button type="button" className="primary" onClick={save}>Save gear</button>
      </div>
      {msg && <p className="hint">{msg}</p>}
    </section>
  )
}
