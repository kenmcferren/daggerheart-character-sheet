import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Character, Creation } from './engine/character'
import type { CreationSetup } from './engine/creation'
import { Start } from './ui/Start'
import { Wizard } from './ui/Wizard'
import { CharacterView } from './ui/CharacterView'
import { LevelUp } from './ui/LevelUp'
import { ShipWizard } from './ui/ShipWizard'
import { ShipLinks } from './ui/ShipLinks'
import type { Ship, ShipRole } from './engine/ship'
import { normalize, setupOf, shipLabel, shipStore, startCharacter, startShip, store } from './ui/data'
import { validateCreation } from './engine/rules'
import { characterIdOf, formatRoute, HOME, parseRoute, routeForLevel, shipIdOf, tabOf } from './ui/routes'
import { back, go, NAVIGATE, navState } from './ui/nav'
import { Frame } from './ui/Frame'
import { Tracker } from './ui/Tracker'
import { Wiki } from './ui/Wiki'
import './ui/ui.css'

const Pending = ({ text }: { text: string }) => <div className="start"><p className="hint">{text}</p></div>
const nameOf = (c: Character) => c.name || 'Unnamed character'

export default function App() {
  const [hash, setHash] = useState(() => location.hash)
  useEffect(() => {
    const sync = () => setHash(location.hash)
    for (const e of ['hashchange', 'popstate', NAVIGATE]) window.addEventListener(e, sync)
    return () => { for (const e of ['hashchange', 'popstate', NAVIGATE]) window.removeEventListener(e, sync) }
  }, [])
  const route = useMemo(() => parseRoute(hash), [hash])
  // Keep the address bar in canonical form (a bare URL becomes #/characters) without adding history.
  useEffect(() => { if (formatRoute(route) !== hash) go(route, { replace: true }) }, [route, hash])

  const [notice, setNotice] = useState('')
  const [status, setStatus] = useState('')

  // The open character: edited by the wizard, read by the view and level-up.
  const [ch, setCh] = useState<Character | null>(null)
  const [setup, setSetup] = useState<CreationSetup | null>(null)
  const [opened, setOpened] = useState(true)
  const dirty = useRef(false)
  const update = useCallback((fn: (c: Character, cr: Creation) => void) => {
    setCh((prev) => {
      if (!prev) return prev
      const next = structuredClone(prev)
      fn(next, next.creation!)
      dirty.current = true
      return next
    })
  }, [])
  // Autosave shortly after each change.
  useEffect(() => {
    if (!ch || !dirty.current) return
    setStatus('Saving…')
    const t = setTimeout(() => {
      store.save(ch).then(() => { dirty.current = false; setStatus('Saved') }).catch((e) => setStatus(`Not saved: ${String(e)}`))
    }, 400)
    return () => clearTimeout(t)
  }, [ch])

  // The open ship (Series 14): same autosave pattern, own store.
  const [ship, setShip] = useState<Ship | null>(null)
  const [shipOpened, setShipOpened] = useState(true)
  const shipDirty = useRef(false)
  const updateShip = useCallback((fn: (s: Ship) => void) => {
    setShip((prev) => {
      if (!prev) return prev
      const next = structuredClone(prev)
      fn(next)
      shipDirty.current = true
      return next
    })
  }, [])
  useEffect(() => {
    if (!ship || !shipDirty.current) return
    setStatus('Saving…')
    const t = setTimeout(() => {
      shipStore.save(ship).then(() => { shipDirty.current = false; setStatus('Saved') }).catch((e) => setStatus(`Not saved: ${String(e)}`))
    }, 400)
    return () => clearTimeout(t)
  }, [ship])

  // Load what the route names; save and drop what it no longer names (autosave-on-leave).
  const chRef = useRef(ch); chRef.current = ch
  const shipRef = useRef(ship); shipRef.current = ship
  const wantCh = characterIdOf(route), wantShip = shipIdOf(route)
  useEffect(() => {
    let stale = false
    void (async () => {
      const cur = chRef.current, sh = shipRef.current
      if (cur && cur.id !== wantCh) {
        if (dirty.current) await store.save(cur).catch(() => {})
        dirty.current = false
        if (!stale) setCh(null)
      }
      if (sh && sh.id !== wantShip) {
        if (shipDirty.current) await shipStore.save(sh).catch(() => {})
        shipDirty.current = false
        if (!stale) setShip(null)
      }
      if (stale) return
      const fresh = !!navState()?.fresh
      if (wantCh && cur?.id !== wantCh) {
        const c = await store.load(wantCh).catch(() => null)
        if (stale) return
        if (!c) { setNotice('That character is not saved on this device.'); go(HOME, { replace: true }); return }
        dirty.current = false; setStatus('Saved'); setOpened(!fresh); setCh(normalize(c)); setSetup(setupOf(c))
      }
      if (wantShip && sh?.id !== wantShip) {
        const s = await shipStore.load(wantShip).catch(() => null)
        if (stale) return
        if (!s) { setNotice('That ship is not saved on this device.'); go(HOME, { replace: true }); return }
        shipDirty.current = false; setStatus('Saved'); setShipOpened(!fresh); setShip(s)
      }
    })()
    return () => { stale = true }
  }, [wantCh, wantShip])

  // A level 1 character still being made opens in the creator; a finished one, like any level, in the view.
  const finished = useMemo(() => !!ch && !!setup && validateCreation(ch, setup).length === 0, [ch, setup])
  useEffect(() => {
    if (!ch || ch.id !== wantCh) return
    const r = routeForLevel(route, ch.level, finished)
    if (r) go(r, { replace: true })
  }, [ch, wantCh, route, finished])

  useEffect(() => { if (route.kind !== 'characters') setNotice('') }, [route.kind])

  const newCharacter = async (supplements: string[]) => {
    const c = normalize(startCharacter(supplements))
    await store.save(c)
    go({ kind: 'creating', id: c.id }, { fresh: true })
  }
  const newShip = async (role: ShipRole, characterLineageId: string | null) => {
    const s = startShip(role, characterLineageId)
    await shipStore.save(s)
    go({ kind: 'ship', id: s.id }, { fresh: true })
  }
  const openCharacter = (c: Character) => go({ kind: 'character', id: c.id })
  const openShip = (s: Ship) => go({ kind: 'ship', id: s.id })
  const levelUp = (c: Character) => go({ kind: 'levelup', id: c.id })
  const shipsFor = (c: Character) => <ShipLinks ch={c} onOpenShip={openShip} onNewShip={(id) => void newShip('flier', id)} />

  const tab = tabOf(route)
  const frame = (title: string, kicker: string, body: React.ReactNode, saving = false) => (
    <Frame tab={tab} title={title} kicker={kicker} status={saving ? status : undefined}>{body}</Frame>
  )
  const start = (section: 'characters' | 'create') => (
    <Start section={section} onCreate={() => go({ kind: 'create' })} onStart={(s) => void newCharacter(s)} onOpen={openCharacter} onLevelUp={levelUp} onOpenShip={openShip} onNewShip={(role) => void newShip(role, null)} />
  )

  switch (route.kind) {
    case 'ship':
      return ship?.id === route.id
        ? frame(ship.name || `Unnamed ${ship.role === 'hub' ? 'Hub Ship' : 'Solo Flier'}`, shipLabel(ship), <ShipWizard key={ship.id} ship={ship} update={updateShip} onHome={back} opened={shipOpened} />, true)
        : frame('…', 'Ship', <Pending text="Opening ship…" />)
    case 'character':
      return ch?.id === route.id && (ch.level > 1 || finished)
        ? frame(nameOf(ch), 'Character', <CharacterView key={ch.id} ch={ch} extra={shipsFor(ch)} onLevelUp={levelUp} onOpen={openCharacter} />)
        : frame('…', 'Character', <Pending text="Opening character…" />)
    case 'levelup':
      return ch?.id === route.id
        ? frame(nameOf(ch), 'Level up', <LevelUp key={ch.id} from={ch} onDone={(c) => go({ kind: 'character', id: c.id }, { replace: true })} onCancel={back} />)
        : frame('…', 'Level up', <Pending text="Opening character…" />)
    case 'creating':
      return ch?.id === route.id && ch.level <= 1 && setup
        ? frame(nameOf(ch), 'Creating', <Wizard key={ch.id} ch={ch} setup={setup} update={update} onHome={() => go(finished ? { kind: 'character', id: ch.id } : HOME)} opened={opened} reviewExtra={shipsFor(ch)} />, true)
        : frame('…', 'Creating', <Pending text="Opening character…" />)
    case 'tracker':
      return frame('Tracker', 'At the table', <Tracker key={route.character ?? route.ship ?? ''} character={route.character} ship={route.ship} />)
    case 'wiki':
      return frame('Rules wiki', 'Daggerheart', <Wiki page={route.page} section={route.section} />)
    case 'create':
      return frame('Create', 'Daggerheart', start('create'))
    default:
      return frame('Characters', 'Daggerheart', <>
        {notice && <div className="start"><p className="issues" role="alert">{notice}</p></div>}
        {start('characters')}
      </>)
  }
}
