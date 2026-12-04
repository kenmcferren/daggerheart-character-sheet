/**
 * Hash routes for the app frame (Series 17). The hash is the source of truth for which screen shows,
 * so browser Back works and a refresh reopens the same character or ship.
 *
 *   #/characters                     saved characters and ships
 *   #/characters/<id>                a character's view (level 2+; level 1 opens in the creator)
 *   #/characters/<id>/level-up       level-up for that character version
 *   #/create                         start a new character
 *   #/create/<id>                    the creation wizard for a level 1 character
 *   #/ships/<id>                     a ship
 *   #/tracker                        play tracker: the character last tracked, or the list (Series 21)
 *   #/tracker/characters/<lineageId> the tracker for one character (its newest level)
 *   #/tracker/ships/<shipId>         the tracker for one ship
 *   #/wiki                           rules wiki contents (Series 19)
 *   #/wiki/<page>[/<section>]        a wiki page, optionally scrolled to one of its headings
 *
 * Anything unrecognised parses as #/characters.
 */
export type Route =
  | { kind: 'characters' }
  | { kind: 'character'; id: string }
  | { kind: 'levelup'; id: string }
  | { kind: 'create' }
  | { kind: 'creating'; id: string }
  | { kind: 'ship'; id: string }
  | { kind: 'tracker'; character?: string; ship?: string }
  | { kind: 'wiki'; page?: string; section?: string }

export type Tab = 'characters' | 'create' | 'tracker' | 'wiki'

export const HOME: Route = { kind: 'characters' }

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#/, '').split('/').filter(Boolean).map((p) => {
    try { return decodeURIComponent(p) } catch { return p }
  })
  const [head, id, sub] = parts
  switch (head) {
    case 'characters':
      if (!id) return HOME
      if (sub === 'level-up' && parts.length === 3) return { kind: 'levelup', id }
      return parts.length === 2 ? { kind: 'character', id } : HOME
    case 'create':
      if (!id) return { kind: 'create' }
      return parts.length === 2 ? { kind: 'creating', id } : { kind: 'create' }
    case 'ships':
      return id && parts.length === 2 ? { kind: 'ship', id } : HOME
    case 'tracker':
      if (sub && parts.length === 3 && id === 'characters') return { kind: 'tracker', character: sub }
      if (sub && parts.length === 3 && id === 'ships') return { kind: 'tracker', ship: sub }
      return { kind: 'tracker' }
    case 'wiki':
      if (!id || parts.length > 3) return { kind: 'wiki' }
      return sub ? { kind: 'wiki', page: id, section: sub } : { kind: 'wiki', page: id }
    default:
      return HOME
  }
}

export function formatRoute(r: Route): string {
  const e = encodeURIComponent
  switch (r.kind) {
    case 'characters': return '#/characters'
    case 'character': return `#/characters/${e(r.id)}`
    case 'levelup': return `#/characters/${e(r.id)}/level-up`
    case 'create': return '#/create'
    case 'creating': return `#/create/${e(r.id)}`
    case 'ship': return `#/ships/${e(r.id)}`
    case 'tracker': return r.character ? `#/tracker/characters/${e(r.character)}` : r.ship ? `#/tracker/ships/${e(r.ship)}` : '#/tracker'
    case 'wiki': return r.page ? `#/wiki/${e(r.page)}${r.section ? `/${e(r.section)}` : ''}` : '#/wiki'
  }
}

/** The tab a route belongs to, for the frame's tab bar. Ships and level-up sit under Characters. */
export function tabOf(r: Route): Tab {
  switch (r.kind) {
    case 'create': case 'creating': return 'create'
    case 'tracker': return 'tracker'
    case 'wiki': return 'wiki'
    default: return 'characters'
  }
}

/** The saved character a route needs loaded, if any. */
export const characterIdOf = (r: Route): string | null =>
  r.kind === 'character' || r.kind === 'levelup' || r.kind === 'creating' ? r.id : null

/** The saved ship a route needs loaded, if any. */
export const shipIdOf = (r: Route): string | null => (r.kind === 'ship' ? r.id : null)

/**
 * Level 1 characters open in the creator, level 2+ in the view. Returns the route to replace the
 * current one with when the loaded character's level doesn't match, or null when it already fits.
 */
export function routeForLevel(r: Route, level: number, finished = false): Route | null {
  if (r.kind === 'character' && level <= 1 && !finished) return { kind: 'creating', id: r.id }
  if (r.kind === 'creating' && level > 1) return { kind: 'character', id: r.id }
  return null
}
