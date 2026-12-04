import { useDeferredValue, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { loadWiki } from '../wiki/load'
import { groupPath, pageContents, wikiTree, WIKI_HOME, type WikiData, type WikiGroup, type WikiPage } from '../wiki/tree'
import { addArchetypeFilter, ARCHETYPE_PAGE } from '../wiki/archetypeFilter'
import { searchTerms, searchWiki, type WikiHit } from '../wiki/search'
import { formatRoute, parseRoute } from './routes'
import { go } from './nav'

const pageHref = (page: string, section?: string) => formatRoute({ kind: 'wiki', page, section })
const SHOWN = 60

/** The query's words marked in a piece of text (curly and straight apostrophes match each other). */
function marked(text: string, terms: string[]): ReactNode {
  if (!terms.length) return text
  const re = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "['‘’]")).join('|')})`, 'gi')
  return text.split(re).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part))
}

/**
 * The rules wiki (Series 19, layout A "book"): a contents tree, reading pages and "On this page".
 * Desktop shows contents, page and headings side by side; a phone shows the contents at #/wiki and one
 * page at a time below that.
 */
export function Wiki({ page: pageId, section }: { page?: string; section?: string }) {
  const [data, setData] = useState<WikiData | null>(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<Set<string>>(() => new Set())
  const article = useRef<HTMLElement>(null)
  const menu = useRef<HTMLDetailsElement>(null)
  const sideRef = useRef<HTMLElement>(null)
  const box = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const q = useDeferredValue(query.trim())

  useEffect(() => { loadWiki().then(setData, (e) => setError(e instanceof Error ? e.message : String(e))) }, [])
  const byId = useMemo(() => new Map((data?.pages ?? []).map((p) => [p.id, p])), [data])
  const tree = useMemo(() => (data ? wikiTree(data.pages) : null), [data])
  const page = byId.get(pageId ?? WIKI_HOME)

  // Open the contents down to the page being read.
  useEffect(() => { if (page && pageId) setOpen((o) => new Set([...o, ...groupPath(page)])) }, [page, pageId])
  useEffect(() => { if (page?.id === ARCHETYPE_PAGE && article.current) addArchetypeFilter(article.current) }, [page])
  useEffect(() => {
    if (!data) return
    const el = page && section ? document.getElementById(`${page.id}--${section}`) : null
    if (el) {
      el.scrollIntoView()
      // Tint the place the link points at for a moment (a row or a definition is easy to miss).
      el.classList.remove('wiki-target')
      void el.offsetWidth
      el.classList.add('wiki-target')
    }
    else window.scrollTo(0, 0)
    if (menu.current) menu.current.open = false
  }, [data, page, section])
  // Keep the page's contents link in view in the sidebar (desktop).
  useEffect(() => {
    const side = sideRef.current, on = side?.querySelector<HTMLElement>('a.on')
    if (!side || !on) return
    const s = side.getBoundingClientRect(), r = on.getBoundingClientRect()
    if (r.top < s.top + 40 || r.bottom > s.bottom - 20) side.scrollTop += r.top - s.top - s.height / 3
  }, [data, page, open])

  const hits = useMemo(() => (data && q ? searchWiki(data.pages, q) : []), [data, q])
  // "/" jumps to the search box (desktop keyboards), unless you're typing somewhere.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return
      if (!box.current?.offsetParent) return
      e.preventDefault()
      box.current.focus()
      box.current.select()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Links inside the wiki change the route in the app (so Back counts them) instead of as a bare hash change.
  const follow = (e: MouseEvent) => {
    const a = (e.target as Element).closest('a')
    const href = a?.getAttribute('href')
    if (!href?.startsWith('#/wiki') || e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault()
    if (href === location.hash) {
      const r = parseRoute(href)
      if (r.kind === 'wiki' && r.page && r.section) document.getElementById(`${r.page}--${r.section}`)?.scrollIntoView()
      else window.scrollTo(0, 0)
      if (menu.current) menu.current.open = false
    } else go(parseRoute(href))
  }

  if (error) return <div className="start"><p className="issues" role="alert">Could not load the wiki: {error}</p></div>
  if (!data || !tree) return <div className="start"><p className="hint">Loading the rules…</p></div>

  const toggle = (key: string) => setOpen((o) => { const n = new Set(o); if (n.has(key)) n.delete(key); else n.add(key); return n })
  const link = (p: WikiPage) => (
    <a key={p.id} href={pageHref(p.id)} className={p.id === page?.id && pageId ? 'on' : undefined} aria-current={p.id === page?.id && pageId ? 'page' : undefined}>{p.title}</a>
  )
  const group = (g: WikiGroup) => (
    <details key={g.key} open={open.has(g.key)}>
      <summary onClick={(e) => { e.preventDefault(); toggle(g.key) }}>{g.name} <small>{g.count}</small></summary>
      <div className="wiki-kids">{g.pages.map(link)}{g.kids.map(group)}</div>
    </details>
  )
  const terms = searchTerms(q)
  const hitHref = (h: WikiHit) => pageHref(h.page.id, h.section)
  const searchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') setQuery('')
    else if (e.key === 'Enter' && hits[0]) { e.preventDefault(); go(parseRoute(hitHref(hits[0]))) }
  }
  const results = (
    <nav className="wiki-results" aria-label="Search results">
      <p className="wiki-rcount" role="status">
        {hits.length ? `${hits.length} result${hits.length === 1 ? '' : 's'}${hits.length > SHOWN ? `, first ${SHOWN} shown` : ''}` : 'No matches'}
      </p>
      {hits.slice(0, SHOWN).map((h) => (
        <a key={`${h.kind}:${h.page.id}:${h.section ?? ''}`} href={hitHref(h)} className={`wiki-hit wiki-hit-${h.kind}`}>
          <span className="wiki-hit-t">{h.kind === 'heading' ? marked(h.text!, terms) : h.kind === 'title' ? marked(h.page.title, terms) : h.page.title}</span>
          <small>{h.kind === 'heading' ? h.page.title : h.kind === 'title' ? h.page.group.at(-1) : `${h.more} match${h.more === 1 ? '' : 'es'}`}</small>
          {h.kind === 'text' && <span className="wiki-hit-line">{marked(h.text!, terms)}</span>}
        </a>
      ))}
    </nav>
  )
  const headings = page ? pageContents(page) : []
  const headingLinks = (p: WikiPage) => headings.map((h) => <a key={h.id} className={`l${h.lv}`} href={pageHref(p.id, h.id)}>{h.text}</a>)

  return (
    <div className={`wiki ${pageId ? 'wiki-on-page' : 'wiki-at-contents'}`} onClick={follow}>
      <aside className="wiki-side" ref={sideRef}>
        <div className="wiki-search">
          <input ref={box} type="search" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={searchKey}
            placeholder="Search the rules" aria-label="Search the rules" autoComplete="off" spellCheck={false} />
          {!query && <kbd aria-hidden="true">/</kbd>}
        </div>
        {q ? results : <nav aria-label="Wiki contents">
          {tree.kids.map((top) => (
            <section key={top.key}>
              <h2 className="wiki-top">{top.name}</h2>
              {top.pages.map(link)}
              {top.kids.map(group)}
            </section>
          ))}
        </nav>}
      </aside>
      <div className="wiki-main">
        {!page ? (
          <p className="issues">There is no wiki page "{pageId}". <a href="#/wiki">Contents</a></p>
        ) : (
          <>
            <div className="wiki-crumbs">
              <a className="wiki-back" href="#/wiki">‹ Contents</a>
              <span>{page.group.join(' › ')}</span>
            </div>
            {headings.length > 0 && (
              <details className="wiki-toc-menu" ref={menu}>
                <summary>On this page</summary>
                <nav aria-label="On this page">{headingLinks(page)}</nav>
              </details>
            )}
            <article key={page.id} ref={article} className="wiki-article" dangerouslySetInnerHTML={{ __html: page.html }} />
          </>
        )}
      </div>
      {page && headings.length > 0 && (
        <nav className="wiki-toc-side" aria-label="On this page">
          <div className="wiki-toc-h">On this page</div>
          {headingLinks(page)}
        </nav>
      )}
    </div>
  )
}
