import wikiUrl from './wiki.json?url'
import type { WikiData } from './tree'

let loading: Promise<WikiData> | null = null

/**
 * The wiki data is a separate hashed file, fetched the first time the Wiki tab opens, so the rest of the
 * app doesn't load it. The offline worker caches every built file, this one included.
 */
export function loadWiki(): Promise<WikiData> {
  loading ??= fetch(wikiUrl).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return r.json() as Promise<WikiData>
  }).catch((e) => { loading = null; throw e })
  return loading
}
