import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import viteConfig from '../vite.config'
import { parseRoute } from '../src/ui/routes'
import { back, go, navState, NAVIGATE } from '../src/ui/nav'

/** In-memory stand-in for window.history: a list of entries and a cursor. */
class FakeHistory {
  entries: { state: unknown; url: string }[] = [{ state: null, url: '#/characters' }]
  i = 0
  get state() { return this.entries[this.i].state }
  get url() { return this.entries[this.i].url }
  pushState(state: unknown, _t: string, url: string) { this.entries = this.entries.slice(0, this.i + 1); this.entries.push({ state, url }); this.i++ }
  replaceState(state: unknown, _t: string, url: string) { this.entries[this.i] = { state, url } }
  back() { if (this.i > 0) this.i-- }
}

describe('[s17] Navigation history', () => {
  let h: FakeHistory
  let events: number
  beforeEach(() => {
    h = new FakeHistory()
    const win = new EventTarget()
    events = 0
    win.addEventListener(NAVIGATE, () => events++)
    vi.stubGlobal('history', h)
    vi.stubGlobal('window', win)
  })
  afterEach(() => { vi.unstubAllGlobals() })

  it('each in-app move adds a history entry one deeper and tells the app to re-read the hash', () => {
    go({ kind: 'create' })
    go({ kind: 'creating', id: 'c1' }, { fresh: true })
    expect(h.entries.map((e) => e.url)).toEqual(['#/characters', '#/create', '#/create/c1'])
    expect(navState()).toEqual({ depth: 2, fresh: true })
    expect(events).toBe(2)
  })

  it('a replace swaps the current entry and keeps its depth', () => {
    go({ kind: 'character', id: 'c1' })
    go({ kind: 'creating', id: 'c1' }, { replace: true })
    expect(h.entries.map((e) => e.url)).toEqual(['#/characters', '#/create/c1'])
    expect(navState()?.depth).toBe(1)
  })

  it('Back steps back inside the app, and goes to the character list when the app was opened on this page', () => {
    go({ kind: 'ship', id: 's1' })
    back()
    expect(h.url).toBe('#/characters')
    expect(h.entries).toHaveLength(2) // a real history.back, so Forward still works

    h = new FakeHistory()
    h.entries[0] = { state: null, url: '#/ships/s1' } // opened straight on a ship (refresh or shared bookmark)
    vi.stubGlobal('history', h)
    back()
    expect(h.entries.map((e) => e.url)).toEqual(['#/characters'])
  })

  it('ignores history state it did not write', () => {
    h.entries[0].state = { something: 'else' }
    expect(navState()).toBeNull()
    go({ kind: 'wiki' })
    expect(navState()?.depth).toBe(1)
  })
})

const png = (f: string) => { const b = readFileSync(f); return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}` }

describe('[s17] Install manifest and icons', () => {
  const m = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'))
  const html = readFileSync('index.html', 'utf8')

  it('opens as a standalone app on the character list', () => {
    expect(m.display).toBe('standalone')
    expect(m.scope).toBe('./')
    expect(parseRoute(m.start_url.slice(m.start_url.indexOf('#')))).toEqual({ kind: 'characters' })
    expect(m.name).toBeTruthy()
    expect(m.short_name.length).toBeLessThanOrEqual(12)
  })

  it('every icon exists at its stated size, with 192 and 512 PNGs and a maskable one', () => {
    for (const i of m.icons) {
      expect(existsSync(`public/${i.src}`), i.src).toBe(true)
      if (i.type === 'image/png') expect(png(`public/${i.src}`), i.src).toBe(i.sizes)
    }
    const pngs = m.icons.filter((i: { type: string }) => i.type === 'image/png')
    expect(pngs.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']))
    expect(m.icons.some((i: { purpose: string }) => i.purpose === 'maskable')).toBe(true)
  })

  it('the page links the manifest, the favicon and a 180px home-screen icon for iPhones', () => {
    expect(html).toContain('rel="manifest" href="manifest.webmanifest"')
    expect(html).toContain('href="favicon.svg"')
    expect(html).toContain('rel="apple-touch-icon" href="apple-touch-icon.png"')
    expect(png('public/apple-touch-icon.png')).toBe('180x180')
  })
})

/** Builds sw.js the way `vite build` does, from a pretend bundle, and runs it against fake caches. */
function serviceWorker(bundleFiles: string[]) {
  const plugins = (viteConfig as { plugins: unknown[] }).plugins.flat(3) as { name?: string; generateBundle?: (...a: unknown[]) => void }[]
  const plugin = plugins.find((p) => p?.name === 'offline-worker')!
  let source = ''
  plugin.generateBundle!.call({ emitFile: (f: { source: string }) => { source = f.source } }, {}, Object.fromEntries(bundleFiles.map((f) => [f, {}])))
  const handlers: Record<string, (e: unknown) => void> = {}
  const matches: { req: unknown; opts: unknown }[] = []
  let added: string[] = []
  const caches = {
    match: (req: unknown, opts?: unknown) => { matches.push({ req, opts }); return Promise.resolve('cached') },
    open: () => Promise.resolve({ addAll: (f: string[]) => { added = f; return Promise.resolve() } }),
    keys: () => Promise.resolve([]),
  }
  const self = { addEventListener: (t: string, f: (e: unknown) => void) => { handlers[t] = f }, skipWaiting: () => Promise.resolve(), clients: { claim: () => Promise.resolve() } }
  new Function('self', 'caches', 'fetch', source)(self, caches, () => Promise.reject(new Error('offline')))
  const fetchEvent = (request: object) => {
    const e = { request, responded: null as Promise<unknown> | null, respondWith(p: Promise<unknown>) { this.responded = p } }
    handlers.fetch(e)
    return e
  }
  return { handlers, matches, fetchEvent, installed: async () => { let p: Promise<unknown> | undefined; handlers.install({ waitUntil: (x: Promise<unknown>) => { p = x } }); await p; return added } }
}

describe('[s17] Offline service worker', () => {
  it('caches the app shell, every built file and every manifest icon on install', async () => {
    const sw = serviceWorker(['assets/index-abc.js', 'assets/index-abc.css'])
    const files = await sw.installed()
    const m = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'))
    expect(files).toEqual(expect.arrayContaining(['./', 'assets/index-abc.js', 'assets/index-abc.css', 'manifest.webmanifest', 'apple-touch-icon.png', ...m.icons.map((i: { src: string }) => i.src)]))
  })

  it('answers every page load (any route, index.html, a query string) with the cached app shell', async () => {
    const sw = serviceWorker([])
    for (const url of ['https://x/app/', 'https://x/app/index.html', 'https://x/app/?source=pwa']) {
      const e = sw.fetchEvent({ method: 'GET', mode: 'navigate', url })
      expect(await e.responded).toBe('cached')
    }
    expect(sw.matches.map((m) => m.req)).toEqual(['./', './', './'])
  })

  it('serves files from the cache even when the request carries an Origin header (crossorigin scripts and styles)', async () => {
    const sw = serviceWorker([])
    const e = sw.fetchEvent({ method: 'GET', mode: 'cors', url: 'https://x/app/assets/index-abc.js' })
    expect(await e.responded).toBe('cached')
    expect(sw.matches[0].opts).toEqual({ ignoreSearch: true, ignoreVary: true })
  })

  it('leaves non-GET requests alone', () => {
    const sw = serviceWorker([])
    expect(sw.fetchEvent({ method: 'POST', mode: 'cors', url: 'https://x/app/' }).responded).toBeNull()
  })
})
