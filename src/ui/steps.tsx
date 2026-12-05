import { useEffect, useState } from 'react'
import { lineageStore } from './data'
import { TRAITS, type Trait } from '../engine/character'
import { TRAIT_MODIFIERS, ancestryList, communityList, secondarySlots, armorPool, deriveStats, frameChoiceDefs, weaponPool, weaponLoad, handsAvailable, ancestryFeatures, tierOf, type AugmentDef, type AugmentState, installedCount as installsOf } from '../engine/rules'
import { CONSUMABLE_LABEL, type WizardStep } from '../engine/creation'
import { cardTypeProblem, classCard, classList, startingCardRule } from '../engine/classCards'
import { Choice, Details, Feature, GearRow, Notes, Rules, Section, type Ctx } from './common'
import { titleCase } from './util'

type A = any
const fmt = (n: number) => (n >= 0 ? `+${n}` : String(n))
/** "far|d8+1" -> "Far — d8+1"; plain options are just title-cased. */
const comboLabel = (o: string) => o.includes('|') ? o.split('|').map((p, i) => (i === 0 ? titleCase(p) : p)).join(' — ') : titleCase(o)

export function ClassStep({ ch, setup, update }: Ctx) {
  return (
    <div className="grid">
      {classList(setup).map((c: A) => (
        <Choice key={c.id} title={c.name} selected={ch.choices.classId === c.id}
          meta={`${c.domains.map(titleCase).join(' & ')} · Evasion ${c.startingEvasion} · HP ${c.startingHitPoints}`}
          onPick={() => update((x, cr) => {
            if (x.choices.classId === c.id) return
            x.choices.classId = c.id; x.choices.subclassId = null; x.choices.domainCardIds = []
            cr.companion = null; cr.stanceIds = []
          })}>
          <Notes setup={setup} target={`classes.${c.id}`} />
          <Details wiki={{ kind: 'class', name: c.name }}>
            <h4>Hope feature</h4><Feature f={c.hopeFeature} owner={c.name} />
            <h4>Class features</h4>{c.features.map((f: A, i: number) => <Feature key={i} f={f} owner={c.name} />)}
          </Details>
        </Choice>
      ))}
    </div>
  )
}

export function SubclassStep({ ch, cr, setup, update }: Ctx) {
  const cls: A = ch.choices.classId ? setup.registry.classes.get(ch.choices.classId) : null
  if (!cls) return <p className="hint">Choose a class first.</p>
  const sub = ch.choices.subclassId
  return (
    <>
      <div className="grid">
        {cls.subclasses.map((id: string) => {
          const s: A = setup.registry.subclasses.get(id)
          return (
            <Choice key={id} title={s.name} selected={sub === id} meta={s.spellcastTrait ? `Spellcast: ${titleCase(s.spellcastTrait)}` : undefined}
              onPick={() => update((x, c) => { x.choices.subclassId = id; c.companion = null; c.stanceIds = [] })}>
              <Notes setup={setup} target={`subclasses.${id}`} />
              <Details wiki={{ kind: 'subclass', name: s.name }}>{s.features.map((f: A, i: number) => <Feature key={i} f={f} owner={s.name} label={`${titleCase(f.level)}: ${f.name}`} />)}</Details>
            </Choice>
          )
        })}
      </div>
      {sub === 'ranger.beastbound' && <Companion ctx={{ ch, cr, setup, update, issues: [] }} cls={cls} />}
      {sub === 'brawler.martial-artist' && <Stances ctx={{ ch, cr, setup, update, issues: [] }} cls={cls} />}
    </>
  )
}

function Companion({ ctx: { cr, update }, cls }: { ctx: Ctx; cls: A }) {
  const c = cr.companion ?? { name: '', experiences: ['', ''], attack: '', damageType: null }
  const set = (patch: Partial<typeof c>) => update((_, x) => { x.companion = { ...c, ...patch } })
  const comp = cls.companion
  return (
    <section className="panel">
      <h3>Ranger companion</h3>
      <p className="hint">Evasion starts at {comp.startingEvasion}. Damage die {comp.startingDamageDie}, range {comp.startingRange}.</p>
      <label>Name<input value={c.name} onChange={(e) => set({ name: e.target.value })} /></label>
      {[0, 1].map((i) => (
        <label key={i}>Companion Experience {i + 1} (+{comp.experiences.bonus})
          <input value={c.experiences[i] ?? ''} onChange={(e) => { const ex = [...c.experiences]; ex[i] = e.target.value; set({ experiences: ex }) }} />
        </label>
      ))}
      <Details title="Example Experiences"><p>{comp.exampleExperiences.join(', ')}</p></Details>
      <label>Standard attack<input value={c.attack} onChange={(e) => set({ attack: e.target.value })} /></label>
      <fieldset><legend>Damage type</legend>
        {(['physical', 'magic'] as const).map((t) => (
          <label key={t} className="inline"><input type="radio" name="ctype" checked={c.damageType === t} onChange={() => set({ damageType: t })} />{titleCase(t)}</label>
        ))}
      </fieldset>
    </section>
  )
}

function Stances({ ctx: { cr, update }, cls }: { ctx: Ctx; cls: A }) {
  const want = cls.knownStancesAtCreation
  const tier1 = cls.stances.filter((s: A) => s.tier === 1)
  const toggle = (id: string) => update((_, x) => {
    x.stanceIds = x.stanceIds.includes(id) ? x.stanceIds.filter((s) => s !== id) : [...x.stanceIds, id].slice(-want)
  })
  return (
    <section className="panel">
      <h3>Martial stances</h3>
      <p className="hint">Choose {want} Tier 1 stances ({cr.stanceIds.length} chosen). Focus holds up to {cls.focusMax}.</p>
      <div className="grid">
        {tier1.map((s: A) => (
          <Choice key={s.id} title={s.name} selected={cr.stanceIds.includes(s.id)} onPick={() => toggle(s.id)}>
            <Details><Rules text={s.rules} /></Details>
          </Choice>
        ))}
      </div>
    </section>
  )
}

export function AncestryStep({ ch, cr, setup, update }: Ctx) {
  const list = ancestryList(setup)
  const mixed = setup.mixedAncestryAllowed ? cr.mixedAncestry : null
  const feats = ancestryFeatures(ch, setup)
  return (
    <>
      {setup.mixedAncestryAllowed && (
        <label className="inline">
          <input type="checkbox" checked={!!mixed} onChange={(e) => update((_, x) => { x.mixedAncestry = e.target.checked ? { first: '', second: '' } : null })} />
          Mixed Ancestry (first feature from one ancestry, second feature from another)
        </label>
      )}
      {mixed ? (
        <section className="panel">
          {(['first', 'second'] as const).map((k, i) => (
            <label key={k}>{i === 0 ? 'First feature from' : 'Second feature from'}
              <select value={mixed[k]} onChange={(e) => update((_, x) => { x.mixedAncestry = { ...mixed, [k]: e.target.value } })}>
                <option value="">Choose…</option>
                {list.map((a: A) => <option key={a.id} value={a.id}>{a.name}: {a.features[i]?.name}</option>)}
              </select>
            </label>
          ))}
          {feats.map((f, i) => <Feature key={i} f={f} owner={f.from} label={`${f.name} (${f.from})`} />)}
        </section>
      ) : (
        <div className="grid">
          {list.map((a: A) => (
            <Choice key={a.id} title={a.name} selected={ch.choices.ancestryId === a.id} onPick={() => update((x) => { x.choices.ancestryId = a.id })}>
              <Notes setup={setup} target={`ancestries.${a.id}`} />
              <Details wiki={{ kind: 'ancestry', name: a.name }}>{a.description && <p>{a.description}</p>}{a.features.map((f: A, i: number) => <Feature key={i} f={f} owner={a.name} />)}</Details>
            </Choice>
          ))}
        </div>
      )}
    </>
  )
}

export function CommunityStep({ ch, setup, update }: Ctx) {
  return (
    <div className="grid">
      {communityList(setup).map((c: A) => (
        <Choice key={c.id} title={c.name} selected={ch.choices.communityId === c.id} onPick={() => update((x) => { x.choices.communityId = c.id })}>
          <Notes setup={setup} target={`communities.${c.id}`} />
          <Details wiki={{ kind: 'community', name: c.name }}>{c.description && <p>{c.description}</p>}{c.features.map((f: A, i: number) => <Feature key={i} f={f} owner={c.name} />)}</Details>
        </Choice>
      ))}
    </div>
  )
}

// Fixed column order for the trait grid: -1, 0, 0, +1, +1, +2 (the duplicate 0 and +1 columns are separate slots).
const TRAIT_COLUMNS = [...TRAIT_MODIFIERS].sort((a, b) => a - b)

export function TraitsStep({ ch, update }: Ctx) {
  // Values still unassigned (a list, so +1 and +0 appear twice until both are used).
  const left = [...TRAIT_MODIFIERS]
  for (const t of TRAITS) { const v = ch.traits[t]; if (v === undefined) continue; const i = left.indexOf(v); if (i >= 0) left.splice(i, 1) }
  // Which trait (if any) occupies each fixed column: the first trait (in TRAITS order) with a matching value claims
  // the first free column of that value, so the two "+0" and two "+1" columns each resolve to a specific trait.
  const claimedBy: (string | undefined)[] = TRAIT_COLUMNS.map(() => undefined)
  for (const t of TRAITS) {
    const v = ch.traits[t]
    if (v === undefined) continue
    const c = TRAIT_COLUMNS.findIndex((cv, i) => cv === v && claimedBy[i] === undefined)
    if (c >= 0) claimedBy[c] = t
  }
  const pick = (t: Trait, v: number) => update((x) => { x.traits[t] = v })
  const clear = (t: Trait) => update((x) => { delete x.traits[t] })
  return (
    <>
      <p className="hint">Assign +2, +1, +1, +0, +0, −1 in any order. Left to assign: {left.length ? left.map(fmt).join(', ') : 'none'}.</p>
      <div className="traitgrid">
        {TRAITS.map((t) => (
          <div className="traitgrid-row" key={t}>
            <span className="traitgrid-name"><span className="full">{titleCase(t)}</span><span className="short">{t.slice(0, 3).toUpperCase()}</span></span>
            {TRAIT_COLUMNS.map((v, i) => {
              const mine = claimedBy[i] === t
              const taken = claimedBy[i] !== undefined && !mine
              return (
                <button key={i} type="button" className={`traitgrid-cell${mine ? ' selected' : ''}`} disabled={taken}
                  onClick={() => (mine ? clear(t) : pick(t, v))}>
                  {fmt(v)}
                </button>
              )
            })}
          </div>
        ))}
      </div>
    </>
  )
}

/** Gear filter: every word typed must appear somewhere in the item's text (case ignored). */
const gearMatch = (q: string, ...parts: unknown[]) => {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const hay = parts.filter((p) => p !== undefined && p !== null && p !== '').join(' ').toLowerCase()
  return words.every((w) => hay.includes(w))
}

/** The floating filter box at the top of the gear picker; it sticks under the app header while the list scrolls. */
function GearSearch({ q, setQ }: { q: string; setQ: (v: string) => void }) {
  return (
    <div className="gear-search">
      <input type="search" value={q} placeholder="Filter gear (e.g. Strength, Close, Heavy)" aria-label="Filter gear" enterKeyHint="search"
        onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setQ('') }} />
      {q && <button type="button" className="gear-search-clear" aria-label="Clear filter" onClick={() => setQ('')}>×</button>}
    </div>
  )
}

/** Weapon and armor pickers. Shows the character's tier (plus anything already chosen) unless "all tiers" is ticked; "No weapon" / "No armor" are real choices.
 *  Sections start collapsed; with `query` set (the Equipment step owns the box) or typed into its own box, only matching items show and their sections open. */
export function GearPicker(ctx: Ctx & { query?: string }) {
  const { ch, setup, update } = ctx
  const [ownQ, setOwnQ] = useState('')
  const q = (ctx.query ?? ownQ).trim()
  const tier = tierOf(ch.level)
  const [allTiers, setAllTiers] = useState(false)
  const { entries: weapons, builder } = weaponPool(setup)
  const armor = armorPool(setup)
  const ids = ch.choices.equipmentIds
  const has = (id: string) => ids.includes(id)
  const inTier = (e: A) => allTiers || e.tier === undefined || e.tier === tier || has(e.id)
  const wText = (w: A) => [w.name, w.tier && `tier ${w.tier}`, w.burden, w.trait, w.range, w.damage, w.damageType, w.feature]
  const aText = (a: A) => [a.name, a.tier && `tier ${a.tier}`, 'armor', `armor score ${a.armorScore}`, a.feature]
  const shown = (e: A) => inTier(e) && gearMatch(q, ...(e.armorScore !== undefined ? aText(e) : wText(e)))
  const byTier = (x: A, y: A) => (x.tier ?? 0) - (y.tier ?? 0)
  const noWeapon = !weapons.some((w) => has(w.id))
  const noArmor = !armor.some((a) => has(a.id))
  const tierMeta = (e: A) => (allTiers && e.tier ? `Tier ${e.tier}` : '')
  const toggleW = (w: A) => update((x) => {
    const inPool = new Set(weapons.map((e) => e.id))
    let cur = x.choices.equipmentIds.filter((i) => inPool.has(i))
    const rest = x.choices.equipmentIds.filter((i) => !inPool.has(i))
    const slot = (e: A) => (e.weaponSlot === 'secondary' ? 'secondary' : 'primary')
    const byId = (i: string) => weapons.find((e) => e.id === i)!
    if (!w) cur = []
    else if (cur.includes(w.id)) cur = cur.filter((i) => i !== w.id)
    else {
      // Keep one primary and up to the secondary limit, then drop the oldest picks until the hands needed fit the hands available.
      const same = cur.filter((i) => slot(byId(i)) === slot(w))
      const room = slot(w) === 'secondary' ? secondarySlots(ch, setup) : 1
      cur = cur.filter((i) => !same.slice(0, Math.max(0, same.length - room + 1)).includes(i))
      cur.push(w.id)
      const load = () => cur.reduce((n, i) => n + weaponLoad(byId(i)), 0)
      while (load() > handsAvailable(ch, setup)) {
        const drop = cur.find((i) => i !== w.id && weaponLoad(byId(i)) > 0)
        if (!drop) break
        cur = cur.filter((i) => i !== drop)
      }
    }
    x.choices.equipmentIds = [...cur, ...rest]
  })
  const pickArmor = (id: string | null) => update((x) => {
    const inPool = new Set(armor.map((e) => e.id))
    x.choices.equipmentIds = [...x.choices.equipmentIds.filter((i) => !inPool.has(i)), ...(id ? [id] : [])]
  })
  // The section header already says Primary / Secondary / Wheelchair, so the slot is not repeated in the row.
  const wRow = (w: A) => (
    <GearRow key={w.id} name={w.name} selected={has(w.id)} onPick={() => toggleW(w)} wiki
      meta={[tierMeta(w), w.burden, w.trait && `${titleCase(w.trait)} ${titleCase(String(w.range ?? ''))}`, w.damage && `${w.damage} ${w.damageType === 'magic' ? 'mag' : w.damageType === 'physical' || !w.damageType ? 'phy' : w.damageType}`].filter(Boolean).join(' · ')}
      detail={w.feature}>
      <Notes setup={setup} target={`equipment.${w.id}`} />
    </GearRow>
  )
  const slotOf = (w: A) => (w.weaponSlot === 'secondary' ? 'secondary' : w.weaponSlot === 'wheelchair' ? 'wheelchair' : 'primary')
  const list = (slot: string) => weapons.filter((w) => slotOf(w) === slot && shown(w)).sort(byTier)
  const picked = (es: A[]) => es.filter((e) => has(e.id)).map((e) => e.name).join(', ')
  const pickedSlot = (slot: string) => picked(weapons.filter((w) => slotOf(w) === slot))
  const armorShown = armor.filter(shown).sort(byTier)
  const weaponHits = !builder && (['primary', 'secondary', 'wheelchair'] as const).some((s) => list(s).length > 0)
  const none = q && !weaponHits && !armorShown.length
  return (
    <>
      {ctx.query === undefined && <GearSearch q={ownQ} setQ={setOwnQ} />}
      <label className="check"><input type="checkbox" checked={allTiers} onChange={(e) => setAllTiers(e.target.checked)} /> Show every tier{allTiers ? '' : ` (now only Tier ${tier}, plus anything already chosen)`}</label>
      <h3>Weapons</h3>
      <p className="hint">Choose no weapon, one two-handed primary weapon, or a one-handed primary and {secondarySlots(ch, setup) > 1 ? 'a one-handed secondary. Four-armed: a primary of either size plus up to two one-handed secondaries.' : 'a one-handed secondary.'}</p>
      {builder ? <Builder ctx={ctx} id={builder} /> : (
        <>
          {!q && <div className="gearlist"><GearRow name="No weapon" selected={noWeapon} onPick={() => toggleW(null as unknown as A)} /></div>}
          {(['primary', 'secondary', 'wheelchair'] as const).map((slot) => (list(slot).length > 0 || (!q && slot !== 'wheelchair')) && (
            <Section key={slot} title={titleCase(slot)} note={pickedSlot(slot)} open={!!q}><div className="gearlist">{list(slot).map(wRow)}</div></Section>
          ))}
        </>
      )}
      {(!q || armorShown.length > 0) && <Section title="Armor" note={noArmor ? 'No armor' : picked(armor)} open={!!q}>
        <div className="gearlist">
          {!q && <GearRow name="No armor" selected={noArmor} onPick={() => pickArmor(null)} />}
          {armorShown.map((a: A) => (
            <GearRow key={a.id} name={a.name} selected={has(a.id)} onPick={() => pickArmor(a.id)} wiki
              meta={[tierMeta(a), `Thresholds ${a.majorThreshold}/${a.severeThreshold} (+level) · Armor Score ${a.armorScore}`].filter(Boolean).join(' · ')} detail={a.feature} />
          ))}
        </div>
      </Section>}
      {none && <p className="hint">No weapons or armor match “{q}”{allTiers ? '' : ` in Tier ${tier}; tick “Show every tier” to search the rest`}.</p>}
    </>
  )
}

/** Inventory picker for the Starheart Consumables option: one subsection per type, each item tagged with its roll number. */
function ConsumablesPicker({ cr, setup, update, query: q = '' }: Ctx & { query?: string }) {
  const picked = cr.consumables ?? []
  const toggle = (id: string) => update((_, x) => { const cur = x.consumables ?? []; x.consumables = cur.includes(id) ? cur.filter((i) => i !== id) : [...cur, id] })
  return (
    <>
      <h3>Consumables</h3>
      <p className="hint">Optional: add any consumables to your inventory. The number is the item's roll number within its type.</p>
      {Object.entries(CONSUMABLE_LABEL).map(([type, label]) => {
        const all = setup.consumables.filter((c) => c.type === type)
        const items = all.filter((c) => gearMatch(q, c.name, c.rules, label)).sort((a, b) => a.number - b.number)
        if (!items.length) return null
        const n = all.filter((c) => picked.includes(c.id)).length
        return (
          <Section key={type} title={label} note={n ? `${n} picked` : ''} open={!!q}>
            <div className="grid">
              {items.map((c) => <Choice key={c.id} title={`${c.number}. ${c.name}`} meta={c.rules} selected={picked.includes(c.id)} onPick={() => toggle(c.id)} />)}
            </div>
          </Section>
        )
      })}
    </>
  )
}

/** Once gear was edited on the character page (Series 18), picks here no longer print; offer to go back to them. */
function GearResetNote({ lineageId }: { lineageId: string }) {
  const [edited, setEdited] = useState(false)
  useEffect(() => { void lineageStore.load(lineageId).then((r) => setEdited(!!r?.gear)).catch(() => {}) }, [lineageId])
  if (!edited) return null
  return (
    <div className="panel warn">
      <p>This character's gear was edited on the character page, so the sheet prints that gear, not the picks below.</p>
      <button type="button" onClick={async () => { if (confirm('Reset gear to the picks on this step? Gear edits made on the character page are lost.')) { await lineageStore.setGear(lineageId, null); setEdited(false) } }}>Reset gear to these picks</button>
    </div>
  )
}

const POTIONS = [
  { id: 'health', title: 'Minor Health Potion', meta: 'Clear 1d4 Hit Points' },
  { id: 'stamina', title: 'Minor Stamina Potion', meta: 'Clear 1d4 Stress' },
] as const

/** The wizard calls step functions directly, so the filter's state lives in a component of its own. */
export const EquipmentStep = (ctx: Ctx) => <EquipmentBody {...ctx} />

function EquipmentBody(ctx: Ctx) {
  const { ch, cr, setup, update } = ctx
  const cls: A = ch.choices.classId ? setup.registry.classes.get(ch.choices.classId) : null
  const [query, setQuery] = useState('')
  const q = query.trim()
  const stims = setup.startingStims.filter((s) => gearMatch(q, s.name, s.rules, 'stim'))
  const potions = POTIONS.filter((p) => gearMatch(q, p.title, p.meta, 'potion'))
  return (
    <>
      <GearResetNote lineageId={ch.lineageId} />
      <GearSearch q={query} setQ={setQuery} />
      <GearPicker {...ctx} query={q} />
      {stims.length > 0 && (['potion', 'potion2'] as const).map((k, n) => (
        <Section key={k} title={n === 0 ? 'Starting stim (first of two)' : 'Starting stim (second of two)'} note={setup.startingStims.find((s) => s.id === cr[k])?.name} open={!!q}>
          <div className="grid">
            {stims.map((s) => (
              <Choice key={s.id} title={s.name} meta={s.rules} selected={cr[k] === s.id} onPick={() => update((_, x) => { x[k] = s.id })} />
            ))}
          </div>
        </Section>
      ))}
      {!setup.startingStims.length && potions.length > 0 && (
      <Section title="Starting potion" note={POTIONS.find((p) => p.id === cr.potion)?.title} open={!!q}>
        <div className="grid">
          {potions.map((p) => <Choice key={p.id} title={p.title} meta={p.meta} selected={cr.potion === p.id} onPick={() => update((_, x) => { x.potion = p.id })} />)}
        </div>
      </Section>
      )}
      {setup.consumables.length > 0 && <ConsumablesPicker {...ctx} query={q} />}
      <h3>Class item</h3>
      {cls && <p className="hint">Options for {cls.name}: {cls.classItems}</p>}
      <label>Your class item<input value={cr.classItem} onChange={(e) => update((_, x) => { x.classItem = e.target.value })} /></label>
      <p className="hint">You also start with a torch, 50 feet of rope, basic supplies and a handful of gold (or the frame's currency).</p>
    </>
  )
}

const parseAugmentStates = (raw: string | undefined): Record<string, AugmentState> => {
  try { const o = JSON.parse(raw || '{}'); return o && typeof o === 'object' ? o : {} } catch { return {} }
}

/** Craft ("build") any Augment once its tier Prerequisite is met; only as many can be "installed" as the weapon has slots.
 *  Options above the character's current tier aren't shown at all, same as a subclass's higher-tier picks. */
function AugmentsEditor({ value, onChange, tier, slotCap, defs }: { value: string; onChange: (v: string) => void; tier: number; slotCap: number; defs: AugmentDef[] }) {
  const states = parseAugmentStates(value)
  const installedCount = Object.values(states).reduce((n, s) => n + installsOf(s), 0)
  const set = (next: Record<string, AugmentState>) => onChange(JSON.stringify(next))
  const patch = (id: string, p: Partial<AugmentState>) => {
    const cur = states[id] ?? { crafted: false, installed: false }
    set({ ...states, [id]: { ...cur, ...p } })
  }
  const available = defs.filter((a) => (a.tier ?? 1) <= tier)
  return (
    <div className="augments">
      <p className="hint">{installedCount} of {slotCap} slots installed. Pick an Augment to craft it once you have the Parts for its cost; only crafted Augments can be installed, up to your slots.</p>
      <div className="grid">
        {available.map((a) => {
          const s = states[a.id] ?? { crafted: false, installed: false }
          return (
            <Choice key={a.id} title={a.name} meta={a.effect} selected={s.crafted}
              onPick={() => patch(a.id, { crafted: !s.crafted, installed: s.crafted ? 0 : installsOf(s) })}>
              <Details><p>Cost: {a.cost}</p></Details>
              <div className="augment-install">
                {Array.from({ length: a.max ?? 1 }, (_, i) => (
                  <label key={i} className="inline">
                    <input type="checkbox" checked={i < installsOf(s)} disabled={!s.crafted || (i >= installsOf(s) && i + 1 - installsOf(s) > slotCap - installedCount)}
                      onChange={(e) => patch(a.id, { installed: e.target.checked ? i + 1 : i })} /> {(a.max ?? 1) > 1 ? `Installed ${i + 1}` : 'Installed'}
                  </label>
                ))}
              </div>
            </Choice>
          )
        })}
      </div>
    </div>
  )
}

/** Frame-defined builder, e.g. Tech's Iconic Weapon. */
function Builder({ ctx, id }: { ctx: Ctx; id: string }) {
  const { ch, cr, setup, update } = ctx
  const def: A = frameChoiceDefs(setup).find((d) => d.id === id)
  if (!def) return null
  const v = (typeof cr.frameChoices[id] === 'object' ? cr.frameChoices[id] : {}) as Record<string, string>
  const set = (k: string, val: string) => update((_, x) => { x.frameChoices[id] = { ...v, [k]: val } })
  const slotsTracker = deriveStats(ch, setup).trackers.find((t) => t.attachTo?.includes(id))
  const slotCap = typeof slotsTracker?.count === 'number' ? slotsTracker.count : Infinity
  return (
    <section className="panel">
      <h4>{titleCase(id)}</h4>
      {def.fields.map((f: A) => f.free
        ? <label key={f.key}>{f.label ?? titleCase(f.key)}<input value={v[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} /></label>
        : (
          <label key={f.key}>{f.label ?? titleCase(f.key)}
            <select value={v[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)}>
              <option value="">Choose…</option>
              {f.options.map((o: string) => <option key={o} value={o}>{comboLabel(o)}</option>)}
            </select>
          </label>
        ))}
      <p className="hint">Fixed: {Object.entries(def.fixed ?? {}).map(([k, val]) => `${titleCase(k)} — ${val}`).join('; ')}</p>
      {def.augments && (
        <>
          <h5>Augments</h5>
          <AugmentsEditor value={v.augments ?? ''} onChange={(val) => set('augments', val)} tier={tierOf(ch.level)} slotCap={slotCap} defs={def.augments} />
        </>
      )}
    </section>
  )
}

export function BackgroundStep({ ch, cr, setup, update }: Ctx) {
  const cls: A = ch.choices.classId ? setup.registry.classes.get(ch.choices.classId) : null
  return (
    <>
      <section className="panel">
        <h3>About your character</h3>
        <label>Name<input value={ch.name} onChange={(e) => update((x) => { x.name = e.target.value })} /></label>
        <label>Pronouns<input value={cr.pronouns} onChange={(e) => update((_, x) => { x.pronouns = e.target.value })} /></label>
        <label>Description<textarea value={cr.description} onChange={(e) => update((_, x) => { x.description = e.target.value })} /></label>
      </section>
      <h3>Background questions</h3>
      <p className="hint">Answers are optional; modify or replace the questions as you like.</p>
      {cls?.backgroundQuestions.map((q: string, i: number) => (
        <label key={i}>{q}
          <textarea value={cr.backgroundAnswers[i] ?? ''} onChange={(e) => update((_, x) => { const a = [...x.backgroundAnswers]; a[i] = e.target.value; x.backgroundAnswers = a })} />
        </label>
      )) ?? <p className="hint">Choose a class to see its questions.</p>}
    </>
  )
}

export function ExperiencesStep({ cr, update }: Ctx) {
  return (
    <>
      <p className="hint">Two Experiences, each with a +2 modifier.</p>
      {[0, 1].map((i) => (
        <label key={i}>Experience {i + 1} (+2)
          <input value={cr.experiences[i] ?? ''} onChange={(e) => update((_, x) => { const a = [...x.experiences]; a[i] = e.target.value; x.experiences = a.slice(0, 2) })} />
        </label>
      ))}
    </>
  )
}

export function DomainCardsStep({ ch, setup, update }: Ctx) {
  const cls: A = ch.choices.classId ? setup.registry.classes.get(ch.choices.classId) : null
  if (!cls) return <p className="hint">Choose a class first.</p>
  const sub: A = ch.choices.subclassId ? setup.registry.subclasses.get(ch.choices.subclassId) : null
  const { count, extraDomain } = startingCardRule(cls, sub)
  const chosen = ch.choices.domainCardIds
  const toggle = (id: string) => update((x) => {
    const c = x.choices.domainCardIds
    x.choices.domainCardIds = c.includes(id) ? c.filter((i) => i !== id) : [...c, id].slice(-count)
  })
  const hint = count === 2 && !extraDomain ? 'Choose two level 1 cards: one from each domain, or two from one'
    : `Choose ${count} level 1 cards${extraDomain ? `, at least one from ${titleCase(extraDomain)} (${sub.name})` : ''}`
  return (
    <>
      <p className="hint">{hint} ({chosen.length} chosen).</p>
      {[...cls.domains, ...(extraDomain ? [extraDomain] : [])].map((d: string) => (
        <section key={d}>
          <h3>{titleCase(d)}</h3>
          <div className="grid">
            {[...setup.registry.domainCards.values()].filter((c: A) => c.domain === d && c.level === 1 && !cardTypeProblem(cls, c)).map((raw: A) => classCard(raw, cls)).map((c: A) => (
              <Choice key={c.id} title={c.name} selected={chosen.includes(c.id)} onPick={() => toggle(c.id)} meta={`${titleCase(c.typeLabel ?? c.type)} · Recall ${c.recallCost}`}>
                <Details wiki={{ kind: 'card', name: c.name }}><Rules text={c.rules} /></Details>
              </Choice>
            ))}
          </div>
        </section>
      ))}
    </>
  )
}

export function ConnectionsStep({ ch, cr, setup, update }: Ctx) {
  const cls: A = ch.choices.classId ? setup.registry.classes.get(ch.choices.classId) : null
  return (
    <>
      <p className="hint">Connections are worked out with the other players at the table. Jot ideas here; all optional.</p>
      {cls?.connections.map((q: string, i: number) => (
        <label key={i}>{q}
          <textarea value={cr.connections[i] ?? ''} onChange={(e) => update((_, x) => { const a = [...x.connections]; a[i] = e.target.value; x.connections = a })} />
        </label>
      )) ?? <p className="hint">Choose a class to see its questions.</p>}
    </>
  )
}

/** Frame-inserted step: a text choice, or plain guidance text. */
export function FrameStep({ step, cr, update }: Ctx & { step: WizardStep }) {
  return (
    <>
      {step.text && <p>{step.text}</p>}
      {step.choice && (
        <label>Your answer
          <textarea value={typeof cr.frameChoices[step.choice] === 'string' ? (cr.frameChoices[step.choice] as string) : ''}
            onChange={(e) => update((_, x) => { x.frameChoices[step.choice!] = e.target.value })} />
        </label>
      )}
    </>
  )
}
