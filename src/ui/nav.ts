import { formatRoute, HOME, type Route } from './routes'

/**
 * History entry state. `depth` counts in-app pushes, so Back can tell whether an app page is behind
 * this one; `fresh` marks a character or ship that was just created (its wizard starts at step one).
 */
type NavState = { depth: number; fresh?: boolean }
export const navState = (): NavState | null => {
  const s = history.state as NavState | null
  return s && typeof s.depth === 'number' ? s : null
}
export const NAVIGATE = 'app:navigate'

export function go(r: Route, opts: { replace?: boolean; fresh?: boolean } = {}) {
  const state: NavState = { depth: (navState()?.depth ?? 0) + (opts.replace ? 0 : 1), fresh: opts.fresh }
  if (opts.replace) history.replaceState(state, '', formatRoute(r))
  else history.pushState(state, '', formatRoute(r))
  window.dispatchEvent(new Event(NAVIGATE)) // pushState fires no hashchange
}

/** Back to the previous app page, or to the character list when the app was opened on this page. */
export const back = () => ((navState()?.depth ?? 0) > 0 ? history.back() : go(HOME, { replace: true }))
