import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { TRAITS, type Character } from '../engine/character'
import type { Gear } from '../engine/library'
import { characterTracks, heldCards, shipTracks } from '../engine/play'
import {
  CONDITIONS, deleteSnapshot, emptyPlay, loadoutOf, moveCard, namesOf, pickOne, rest, restoreSnapshot, saveSnapshot, setName, setValue, tapBox, toggleCondition, valueOf,
  type PlayState, type Track,
} from '../engine/playState'
import { sheetView } from '../engine/sheetView'
import { withGear } from '../engine/gear'
import { equippedWeapons, type WeaponLine } from '../engine/weapons'
import { SYSTEMS, archetypeOf, compartmentsOf, shipCardsHeld, shipStats, type Ship } from '../engine/ship'
import { SHIP_RULES as R, latestOf, lineageStore, setupOf, shipLabel, shipStore, store } from './data'
import { go } from './nav'
import type { Route } from './routes'
import { WikiName, terms } from './WikiLink'
import { CharacterRules, DomainCard } from './CharacterRules'
import type { RuleGroup } from './ruleGroups'
import { CardText } from './ShipRefit'
import { Section } from './common'

/**
 * The play tracker (Series 21, layout C, owner 2026-12-04). A phone shows one section at a time with a switch; a
 * desktop shows the counting sections side by side and References in a sidebar that can be hidden. Marks save as
 * you go; "Save state" keeps a snapshot to go back to (no undo or history, owner D2). Nothing here prints (D3 B).
 * Characters: Marks (traits on top), Features (experiences on top), Items (owner 2026-12-05). Ships (D4 B): Hull, Tokens.
 * Series 22: Short rest and Long rest buttons clear only the per-rest uses (owner D1 B); References split the domain
 * cards into Loadout and Vault (D3; the player marks any Recall Cost in Stress).
 */
const LAST = 'dh-tracker-last'
const REFS = 'dh-tracker-refs'
type Who = { kind: 'character'; id: string } | { kind: 'ship'; id: string }
const remember = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* private mode */ } }
const recall = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const routeOf = (w: Who): Route => (w.kind === 'ship' ? { kind: 'tracker', ship: w.id } : { kind: 'tracker', character: w.id })
/** Stored as "ships/<id>" or "characters/<id>"; a bare id (step 3) is a character. */
const lastWho = (): Who | null => {
  const v = recall(LAST)
  if (!v) return null
  const [k, ...rest] = v.split('/')
  return k === 'ships' ? { kind: 'ship', id: rest.join('/') } : { kind: 'character', id: k === 'characters' ? rest.join('/') : v }
}
const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`)
const shipName = (s: Ship) => s.name || `Unnamed ${s.role === 'hub' ? 'Hub Ship' : 'Solo Flier'}`
const className = (c: Character) => (setupOf(c).registry.classes.get(c.choices.classId ?? '') as { name?: string } | undefined)?.name ?? ''

export function Tracker({ character, ship }: { character?: string; ship?: string }) {
  const who: Who | null = character ? { kind: 'character', id: character } : ship ? { kind: 'ship', id: ship } : null
  // #/tracker opens whatever was tracked last, if it is still saved; otherwise the list.
  const [list, setList] = useState(() => !who && !lastWho())
  useEffect(() => {
    if (who) { remember(LAST, `${who.kind === 'ship' ? 'ships' : 'characters'}/${who.id}`); return }
    const last = lastWho()
    if (!last) return
    const exists = last.kind === 'ship' ? shipStore.load(last.id).catch(() => null) : latestOf(last.id)
    void exists.then((x) => { if (x) go(routeOf(last), { replace: true }); else setList(true) })
  }, [character, ship])
  if (!who) return list ? <div className="trk"><Picker current={null} open /></div> : <div className="start"><p className="hint">Opening the tracker…</p></div>
  return who.kind === 'ship' ? <ShipTracker key={who.id} id={who.id} /> : <CharacterTracker key={who.id} lineageId={who.id} />
}

/** The picker: the open character or ship, or the list of everything worth tracking (characters with a class, ships), archived left out. */
function Picker({ current, open: startOpen = false }: { current: { who: Who; name: string; sub: string } | null; open?: boolean }) {
  const [open, setOpen] = useState(startOpen)
  const [items, setItems] = useState<{ who: Who; name: string; sub: string }[] | null>(null)
  useEffect(() => {
    if (!open || items) return
    void Promise.all([store.lineages(), lineageStore.all(), shipStore.list()]).then(([ls, { records }, { ships }]) => {
      const chars = ls.map((l) => l.latest).filter((c) => c.choices.classId && !records.get(c.lineageId)?.archived).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map((c) => ({ who: { kind: 'character' as const, id: c.lineageId }, name: c.name || 'Unnamed character', sub: `Level ${c.level} ${className(c)}` }))
      const sh = ships.filter((s) => !s.archived).map((s) => ({ who: { kind: 'ship' as const, id: s.id }, name: shipName(s), sub: shipLabel(s) }))
      setItems([...chars, ...sh])
    })
  }, [open, items])
  const same = (a: Who, b?: Who) => !!b && a.kind === b.kind && a.id === b.id
  return (
    <div className="trk-who">
      {current && (
        <button type="button" className="trk-who-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span><strong>{current.name}</strong><small>{current.sub}</small></span>
          <svg viewBox="0 0 24 24" aria-hidden><path d="M6 9l6 6 6-6" /></svg>
        </button>
      )}
      {open && (
        <div className="trk-who-list" role="list" aria-label="Characters and ships to track">
          {!current && <h2>Track a character or ship</h2>}
          {!items ? <p className="hint">Loading…</p> : items.length === 0 ? <p className="hint">Nothing to track yet. Make a character or ship in Create, then track it here.</p>
            : items.map((x) => (
              <a key={`${x.who.kind}:${x.who.id}`} role="listitem" href={`#/tracker/${x.who.kind === 'ship' ? 'ships' : 'characters'}/${encodeURIComponent(x.who.id)}`}
                className={same(x.who, current?.who) ? 'on' : undefined} onClick={(e) => { e.preventDefault(); if (current) setOpen(false); go(routeOf(x.who)) }}>
                <strong>{x.name}</strong><small>{x.who.kind === 'ship' ? `Ship · ${x.sub}` : x.sub}</small>
              </a>
            ))}
        </div>
      )}
    </div>
  )
}

/** Marks in state, saved 0.4 s after a change and on leaving. */
function usePlay(save: (p: PlayState) => Promise<unknown>) {
  const [play, setPlay] = useState<PlayState>(emptyPlay)
  const dirty = useRef<PlayState | null>(null)
  const saveRef = useRef(save); saveRef.current = save
  const flush = useCallback(() => { const p = dirty.current; dirty.current = null; if (p) void saveRef.current(p).catch(() => {}) }, [])
  useEffect(() => { if (!dirty.current) return; const t = setTimeout(flush, 400); return () => clearTimeout(t) }, [play, flush])
  useEffect(() => () => flush(), [flush])
  const change = useCallback((fn: (p: PlayState) => PlayState) => setPlay((p) => { const n = fn(p); dirty.current = n; return n }), [])
  return { play, setPlay, change }
}

type Change = (fn: (p: PlayState) => PlayState) => void
const Opening = () => <div className="start"><p className="hint">Opening the tracker…</p></div>
const Missing = ({ what }: { what: string }) => <div className="trk"><p className="issues" role="alert">That {what} is not saved on this device.</p><Picker current={null} open /></div>

function CharacterTracker({ lineageId }: { lineageId: string }) {
  const [loaded, setLoaded] = useState<{ ch: Character; gear: Gear | null } | null | 'missing'>(null)
  const [other, setOther] = useState<string | null>(null)
  const { play, setPlay, change } = usePlay((p) => lineageStore.setPlay(lineageId, p))
  useEffect(() => {
    void Promise.all([latestOf(lineageId), lineageStore.get(lineageId)]).then(([ch, rec]) => {
      if (!ch) { setLoaded('missing'); return }
      setLoaded({ ch, gear: rec.gear })
      setPlay(rec.play ?? emptyPlay())
    })
  }, [lineageId, setPlay])
  const got = loaded && loaded !== 'missing' ? loaded : null
  const setup = useMemo(() => (got ? setupOf(got.ch) : null), [got])
  const tracks = useMemo(() => (got && setup ? characterTracks(got.ch, setup, got.gear) : []), [got, setup])
  const view = useMemo(() => (got && setup ? sheetView(withGear(got.ch, got.gear), setup) : null), [got, setup])
  const stats = view?.stats ?? null
  const weapons = useMemo(() => {
    if (!got || !setup || !view) return []
    const w = equippedWeapons(withGear(got.ch, got.gear), setup, view)
    return [...(w.primary ? [w.primary] : []), ...w.secondaries, ...w.natural]
  }, [got, setup, view])
  const held = useMemo(() => (got && setup ? heldCards(got.ch, setup).map((c) => c.id) : []), [got, setup])
  if (loaded === 'missing') return <Missing what="character" />
  if (!got || !setup || !view || !stats) return <Opening />

  const vault = new Set(loadoutOf(play, held, view.loadoutMax).vault)
  const away = (t: Track) => t.key.startsWith('card:') && vault.has(t.key.split(':')[1])
  const of = (s: Track['section']) => tracks.filter((t) => t.section === s).map((t) => <TrackRow key={t.key} t={t} value={valueOf(play, t)} names={t.kind === 'names' ? namesOf(play, t) : undefined} change={change} away={away(t)} />)
  // The current name on a list fills its Experience's blank (Cataloger: "Form of _______" reads "Form of Goblin").
  const expText = (text: string) => {
    const t = tracks.find((x) => x.kind === 'names' && x.fills === text)
    const name = t && namesOf(play, t)[valueOf(play, t) - 1]?.trim()
    return name ? text.replace(/_+/, () => name) : text
  }
  const custom = play.conditions.filter((c) => !(CONDITIONS as readonly string[]).includes(c))
  const features = of('features')
  return (
    <Board play={play} change={change}
      who={{ who: { kind: 'character', id: lineageId }, name: got.ch.name || 'Unnamed character', sub: `Level ${got.ch.level} ${className(got.ch)}` }}
      statsLine={`Evasion ${stats.evasion} · Armor ${stats.armorScore} · Thresholds ${stats.majorThreshold} / ${stats.severeThreshold}`}
      info={<Weapons list={weapons} />}
      actions={<Rests kinds={[['short', 'Short rest'], ['long', 'Long rest']]} tracks={tracks} play={play} change={change} />}
      sections={[
        ['marks', 'Marks', <>
          <h3><a className="wiki-link" href="#/wiki/srd-traits">Traits</a></h3>
          <div className="trk-traits">
            {TRAITS.map((t) => <div key={t}><small>{t}</small><strong>{signed(view.traits[t] ?? 0)}</strong></div>)}
          </div>
          <h3>Marks</h3>{of('marks')}
          <h3><a className="wiki-link" href="#/wiki/srd-core-mechanics-conditions">Conditions</a></h3>
          <div className="trk-chips">
            {[...CONDITIONS, ...custom].map((c) => (
              <button key={c} type="button" className={`trk-chip${play.conditions.includes(c) ? ' on' : ''}`} aria-pressed={play.conditions.includes(c)} onClick={() => change((p) => toggleCondition(p, c))}>{c}</button>
            ))}
            {other === null
              ? <button type="button" className="trk-chip add" onClick={() => setOther('')}>+ Other</button>
              : <form className="trk-other" onSubmit={(e) => { e.preventDefault(); if (other.trim()) change((p) => toggleCondition(p, other)); setOther(null) }}>
                  <input autoFocus value={other} onChange={(e) => setOther(e.target.value)} placeholder="Condition" aria-label="Another condition" />
                  <button type="submit">Add</button><button type="button" onClick={() => setOther(null)}>Cancel</button>
                </form>}
          </div>
          <p className="hint">Tap a condition to clear it. Ones you add stay listed while they are on.</p>
        </>],
        ['features', 'Features', <>
          <h3><a className="wiki-link" href="#/wiki/srd-experiences">Experiences</a></h3>
          {view.experiences.length ? view.experiences.map((e, i) => (
            <div key={i} className="trk-row trk-exp"><span className="trk-label">{expText(e.text)}{e.note && <small>{e.note}</small>}</span><strong>{signed(e.bonus)}</strong></div>
          )) : <p className="hint">No experiences yet.</p>}
          {of('experiences')}
          <h3>Feature trackers</h3>{features.length ? features : <p className="hint">Nothing on this character's features or cards needs counting.</p>}
        </>],
        ['items', 'Items', <><h3>Gold and items</h3>{of('items')}<p className="hint">Counts start from your gear. Changing them here leaves the gear and the printed sheet as they are.</p></>],
      ]}
      refs={<CharacterRules ch={withGear(got.ch, got.gear)} setup={setup} title="References" hint={false}
        domainCards={(g) => <LoadoutCards g={g} held={held} max={view.loadoutMax} play={play} change={change} />} />}
    />
  )
}

function ShipTracker({ id }: { id: string }) {
  const [ship, setShip] = useState<Ship | null | 'missing'>(null)
  const { play, setPlay, change } = usePlay((p) => shipStore.setPlay(id, p))
  useEffect(() => {
    void shipStore.load(id).catch(() => null).then((s) => {
      if (!s) { setShip('missing'); return }
      setShip(s)
      setPlay(s.play ?? emptyPlay())
    })
  }, [id, setPlay])
  const s = ship && ship !== 'missing' ? ship : null
  const tracks = useMemo(() => (s ? shipTracks(R, s) : []), [s])
  if (ship === 'missing') return <Missing what="ship" />
  if (!s) return <Opening />

  const st = shipStats(R, s)
  const arch = archetypeOf(R, s)
  const of = (sec: Track['section']) => tracks.filter((t) => t.section === sec).map((t) => <TrackRow key={t.key} t={t} value={valueOf(play, t)} change={change} />)
  const tokens = of('tokens')
  const cards = shipCardsHeld(R, s)
  const sysName = (y: string) => R.systems.find((x) => x.id === y)?.name ?? y
  return (
    <Board play={play} change={change}
      who={{ who: { kind: 'ship', id }, name: shipName(s), sub: [shipLabel(s), arch?.name].filter(Boolean).join(' · ') }}
      statsLine={`Evasion ${st.evasion ?? '—'} · Thresholds ${st.thresholds?.join(' / ') ?? '—'}`}
      actions={<Rests kinds={[['refuel', 'Refuel']]} tracks={tracks} play={play} change={change} />}
      sections={[
        ['hull', 'Hull', <><h3>Hull Points and Stress</h3>{of('hull')}</>],
        ['tokens', 'Tokens', <><h3>Tokens and uses</h3>{tokens.length ? tokens : <p className="hint">None of this ship's cards use tokens.</p>}</>],
      ]}
      refs={
        <section className="panel char-rules">
          <h2>References</h2>
          {arch && <Section title={`Archetype: ${arch.name}`} open={false}>{arch.features.map((f, i) => <div key={i} className="feature char-card"><CardText text={f} /></div>)}</Section>}
          {compartmentsOf(R, s).length > 0 && <Section title="Compartments" open={false}>{compartmentsOf(R, s).map((c) => <div key={c.id} className="feature char-card"><strong>{c.name}</strong><CardText text={c.rules} /></div>)}</Section>}
          {SYSTEMS.filter((y) => cards.some((c) => c.system === y)).map((y) => (
            <Section key={y} title={`${sysName(y)} cards`} open={false}>
              {cards.filter((c) => c.system === y).map((c) => (
                <div key={c.id} className="feature char-card"><strong><WikiName kind="card" name={c.name} /></strong><CardText text={c.rules} /></div>
              ))}
            </Section>
          ))}
        </section>
      }
    />
  )
}

/** The shared layout: picker and stats, the section switch (phone), sections, References, saved states and the save bar. */
function Board({ who, statsLine, info, actions, sections, refs, play, change }: {
  who: { who: Who; name: string; sub: string }; statsLine: string; info?: ReactNode; actions?: ReactNode; sections: [string, string, ReactNode][]; refs: ReactNode; play: PlayState; change: Change
}) {
  const all: [string, string, ReactNode][] = [...sections, ['refs', 'References', refs]]
  const [section, setSection] = useState(all[0][0])
  const [refsOn, setRefsOn] = useState(() => recall(REFS) !== 'hidden')
  const [states, setStates] = useState(false)
  const last = play.snapshots[0]
  const toggleRefs = () => { setRefsOn(!refsOn); remember(REFS, refsOn ? 'hidden' : 'shown') }
  return (
    <div className={`trk trk-cols-${sections.length}${refsOn ? ' trk-refs-on' : ''}`}>
      <div className="trk-top">
        <Picker current={who} />
        <div className="trk-info"><p className="hint trk-stats">{statsLine}</p>{info}</div>
        {actions}
        <button type="button" className="trk-refs-toggle" aria-pressed={refsOn} onClick={toggleRefs}>{refsOn ? 'Hide references' : 'Show references'}</button>
      </div>
      <div className="trk-switch" role="tablist" aria-label="Tracker sections" style={{ gridTemplateColumns: `repeat(${all.length}, 1fr)` }}>
        {all.map(([id, name]) => <button key={id} type="button" role="tab" aria-selected={section === id} className={section === id ? 'on' : undefined} onClick={() => setSection(id)}>{name}</button>)}
      </div>
      <div className="trk-body">
        {all.map(([id, name, body]) => <section key={id} className={`trk-sec trk-${id}${section === id ? ' on' : ''}`} aria-label={name}>{body}</section>)}
      </div>
      {states && (
        <div className="trk-states" role="region" aria-label="Saved states">
          <h3>Saved states</h3>
          {play.snapshots.length === 0 && <p className="hint">None yet. Save state keeps the marks as they are now, to come back to later.</p>}
          {play.snapshots.map((s) => (
            <div key={s.id} className="trk-snap">
              <span><strong>{when(s.savedAt)}</strong>{s.name !== 'Saved state' && <small>{s.name}</small>}</span>
              <button type="button" onClick={() => { if (confirm(`Go back to the state saved ${when(s.savedAt)}? The marks you have now are replaced.`)) { change((p) => restoreSnapshot(p, s.id)); setStates(false) } }}>Go back</button>
              <button type="button" aria-label={`Delete the state saved ${when(s.savedAt)}`} onClick={() => change((p) => deleteSnapshot(p, s.id))}>Delete</button>
            </div>
          ))}
        </div>
      )}
      <div className="trk-bar">
        <span className="hint">{last ? <>Saved {when(last.savedAt)}</> : 'No saved states yet'}</span>
        <span className="trk-bar-gap" />
        <button type="button" aria-expanded={states} onClick={() => setStates(!states)}>States{play.snapshots.length ? ` (${play.snapshots.length})` : ''}</button>
        <button type="button" className="primary" onClick={() => change((p) => saveSnapshot(p, '', new Date().toISOString(), crypto.randomUUID()))}>Save state</button>
      </div>
    </div>
  )
}

function TrackRow({ t, value, names, change, away }: { t: Track; value: number; names?: string[]; change: Change; away?: boolean }) {
  // Pack names (cards, items) look themselves up; core marks carry their rules page; anything else links its game terms.
  const label = t.wiki ? <WikiName kind={t.wiki.kind} name={t.wiki.name} owner={t.wiki.owner}>{t.label}</WikiName>
    : t.rule ? <a className="wiki-link" href={`#/wiki/${t.rule}`}>{t.label}</a> : terms(t.label)
  const count = t.kind === 'boxes' ? `${value} of ${t.max}` : t.resets === 'long-rest' ? 'Refills on a long rest' : ''
  if (names) return (
    <div className="trk-row trk-names">
      <span className="trk-label">{label}<small>{t.note && terms(t.note)}</small></span>
      {names.map((n, i) => (
        <span key={i} className="trk-name">
          <input value={n} maxLength={60} placeholder={`Creature ${i + 1}`} aria-label={`${t.label} ${i + 1}`} onChange={(e) => change((p) => setName(p, t, i, e.target.value))} />
          <button type="button" className={`trk-chip${value === i + 1 ? ' on' : ''}`} aria-pressed={value === i + 1} aria-label={`Current form: ${n || `creature ${i + 1}`}`} disabled={!n.trim()} onClick={() => change((p) => pickOne(p, t, i + 1))}>{value === i + 1 ? 'Current' : 'Use'}</button>
        </span>
      ))}
    </div>
  )
  return (
    <div className={`trk-row trk-row-${t.kind}${away ? ' trk-away' : ''}`}>
      <span className="trk-label">{label}<small>{away && 'In the vault · '}{t.note && terms(t.note)}{t.note && count && ' · '}{count}</small></span>
      {t.kind === 'boxes' ? (
        <span className="trk-boxes" role="group" aria-label={`${t.label}: ${value} of ${t.max} marked`}>
          {Array.from({ length: t.max ?? 0 }, (_, i) => (
            <button key={i} type="button" className={`trk-box${i < value ? ' on' : ''}`} aria-label={`${t.label} ${i + 1}`} aria-pressed={i < value} onClick={() => change((p) => tapBox(p, t, i))} />
          ))}
        </span>
      ) : t.kind === 'choice' ? (
        <span className="trk-chips" role="group" aria-label={t.label}>
          {t.options?.map((o, i) => <button key={o} type="button" className={`trk-chip${value === i + 1 ? ' on' : ''}`} aria-pressed={value === i + 1} onClick={() => change((p) => pickOne(p, t, i + 1))}>{o}</button>)}
        </span>
      ) : (
        <span className="trk-step">
          <button type="button" aria-label={`One less ${t.label}`} disabled={value <= 0} onClick={() => change((p) => setValue(p, t, value - 1))}>−</button>
          <output aria-label={t.label}>{value}</output>
          <button type="button" aria-label={`One more ${t.label}`} disabled={t.max !== null && value >= t.max} onClick={() => change((p) => setValue(p, t, value + 1))}>+</button>
        </span>
      )}
    </div>
  )
}

const RESET_TEXT = { short: '"Once per rest"', long: '"Once per rest" or "Once per long rest"', refuel: '"Once per Refuel"' } as const
const BY_HAND = {
  short: 'clear Hit Points, Stress, Armor Slots and Hope yourself for the moves you choose',
  long: 'clear Hit Points, Stress, Armor Slots and Hope yourself for the moves you choose',
  refuel: 'clear tokens, Stress and Hull Points yourself as the Refuel rules say',
} as const
/** Rest buttons (owner D1 B, D5): they clear only the use boxes that refresh then; the player clears the rest by hand. */
function Rests({ kinds, tracks, play, change }: { kinds: [keyof typeof RESET_TEXT, string][]; tracks: Track[]; play: PlayState; change: Change }) {
  const [said, setSaid] = useState('')
  useEffect(() => { if (!said) return; const t = setTimeout(() => setSaid(''), 6000); return () => clearTimeout(t) }, [said])
  const take = (kind: keyof typeof RESET_TEXT, name: string) => {
    const after = rest(play, tracks, kind)
    const changed = tracks.filter((t) => valueOf(after, t) !== valueOf(play, t))
    const n = changed.filter((t) => t.kind === 'boxes').length
    const refills = changed.filter((t) => t.kind === 'count').map((t) => t.label).join(', ')
    const uses = (clear: string, refill: string) => [n ? `${clear} ${n} use${n === 1 ? '' : 's'} marked ${RESET_TEXT[kind]}` : '', refills ? `${refill} ${refills}` : ''].filter(Boolean).join(' and ')
    if (!changed.length) { setSaid(`${name}: no uses marked ${RESET_TEXT[kind]}.`); return }
    if (!confirm(`${name}: ${uses('clear', 'refill')}?\n\nEverything else stays as marked: ${BY_HAND[kind]}.`)) return
    change((p) => rest(p, tracks, kind))
    setSaid(`${name}: ${uses('cleared', 'refilled')}.`)
  }
  return (
    <span className="trk-rests">
      {kinds.map(([kind, name]) => <button key={kind} type="button" onClick={() => take(kind, name)}>{name}</button>)}
      {said && <small role="status">{said}</small>}
    </span>
  )
}

/** References' domain cards as Loadout and Vault (owner D3). A full loadout sends a card back to make room. */
function LoadoutCards({ g, held, max, play, change }: { g: RuleGroup; held: string[]; max: number; play: PlayState; change: Change }) {
  const [pick, setPick] = useState<string | null>(null)
  const { loadout, vault } = loadoutOf(play, held, max)
  const of = (ids: string[]) => g.items.filter((f) => f.card && ids.includes(f.card.id))
  const name = (id: string) => g.items.find((f) => f.card?.id === id)?.name ?? id
  const full = loadout.length >= max
  return (
    <>
      <Section title={`Loadout (${loadout.length} of ${max})`}>
        {loadout.length === 0 && <p className="hint">No cards in the loadout.</p>}
        {of(loadout).map((f) => (
          <DomainCard key={f.card!.id} f={f}>
            <div className="trk-move"><button type="button" onClick={() => change((p) => moveCard(p, held, f.card!.id, 'vault', undefined, max))}>Move to vault</button></div>
          </DomainCard>
        ))}
      </Section>
      <Section title={`Vault (${vault.length})`} open={false}>
        <p className="hint">Outside a rest, moving a card into the loadout costs its Recall Cost: mark that much Stress yourself.</p>
        {vault.length === 0 && <p className="hint">No cards in the vault.</p>}
        {of(vault).map((f) => {
          const id = f.card!.id
          return (
            <DomainCard key={id} f={f}>
              <div className="trk-move">
                {pick === id ? <>
                  <span>Loadout is full. Send back:</span>
                  {loadout.map((l) => <button key={l} type="button" onClick={() => { change((p) => moveCard(p, held, id, 'loadout', l, max)); setPick(null) }}>{name(l)}</button>)}
                  <button type="button" onClick={() => setPick(null)}>Cancel</button>
                </> : <button type="button" onClick={() => (full ? setPick(id) : change((p) => moveCard(p, held, id, 'loadout', undefined, max)))}>Move to loadout · Recall {f.card!.recallCost ?? '—'}</button>}
              </div>
            </DomainCard>
          )
        })}
      </Section>
    </>
  )
}

/** The equipped weapons under the stats line (owner 2026-12-06), with the attack modifier and damage dice the sheet prints. */
function Weapons({ list }: { list: WeaponLine[] }) {
  if (!list.length) return <p className="hint trk-stats">No weapon equipped</p>
  return (
    <ul className="trk-weapons" aria-label="Equipped weapons">
      {list.map((w, i) => (
        <li key={i}>
          <strong><WikiName kind="item" name={w.name} /></strong> {[[w.trait, w.attack].filter(Boolean).join(' '), w.range, [w.damage, w.damageType].filter(Boolean).join(' '), w.burden].filter(Boolean).join(' · ')}
          {w.feature && <small>{terms(w.feature)}</small>}
        </li>
      ))}
    </ul>
  )
}
