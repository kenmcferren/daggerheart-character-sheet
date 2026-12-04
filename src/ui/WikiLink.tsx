import { useEffect, useRef, useState, type ReactNode } from 'react'
import { loadWiki } from '../wiki/load'
import type { WikiData, WikiPage } from '../wiki/tree'
import { termParts, wikiHref, type WikiKind } from '../wiki/links'
import { parseRoute } from './routes'
import { go } from './nav'

/**
 * Links into the rules wiki (Series 19 step 5). They read as plain text with a faint underline (owner). Outside the
 * Wiki tab a click opens the rule in a panel over the page, so the creator and level up keep their place;
 * "Open in the wiki" goes to the full page. Ctrl/Cmd-click opens the wiki in a new tab as usual.
 */
export function WikiName({ kind, name, owner, children }: { kind: WikiKind; name: string | undefined | null; owner?: string; children?: ReactNode }) {
  const href = wikiHref(kind, name, owner)
  const text = children ?? name
  return href ? <a className="wiki-link" href={href}>{text}</a> : <>{text}</>
}

/**
 * One line of rules text with its game terms linked. Call it during the parent's render (not as a component) with one
 * `seen` set per card, so each term links once: a child component would render twice in strict mode and lose its links.
 */
export function terms(text: string, seen?: Set<string>): ReactNode {
  return termParts(text, seen).map((p, i) => (typeof p === 'string' ? p : <a key={i} className="wiki-link" href={p.href}>{p.text}</a>))
}

/** The bit of a page a link points at: a heading and what follows it, a table row under its header, or one item. */
function excerptOf(page: WikiPage, section?: string): { label: string; html: string } {
  const whole = { label: '', html: page.html }
  if (!section) return whole
  const t = document.createElement('template')
  t.innerHTML = page.html
  const el = t.content.getElementById(`${page.id}--${section}`)
  if (!el) return whole
  const label = (el.tagName === 'TR' ? el.querySelector('td')?.textContent : el.tagName.startsWith('H') ? el.textContent : el.querySelector('strong')?.textContent ?? el.textContent?.split(':')[0]) ?? ''
  if (/^H[2-6]$/.test(el.tagName)) {
    const lv = Number(el.tagName[1])
    const parts = [el.outerHTML]
    for (let n = el.nextElementSibling; n && !(/^H[2-6]$/.test(n.tagName) && Number(n.tagName[1]) <= lv); n = n.nextElementSibling) parts.push(n.outerHTML)
    return { label, html: parts.join('') }
  }
  if (el.tagName === 'TR') {
    const table = el.closest('table')!.cloneNode(true) as HTMLTableElement
    for (const r of table.querySelectorAll('tbody tr')) if (r.id !== el.id) r.remove()
    return { label, html: `<div class="tw">${table.outerHTML}</div>` }
  }
  return { label: label.replace(/:$/, ''), html: el.tagName === 'LI' ? `<ul>${el.outerHTML}</ul>` : el.outerHTML }
}

/** The panel, mounted once by the app frame; it answers clicks on any `a.wiki-link` outside the Wiki tab. */
export function WikiPeek() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [href, setHref] = useState<string | null>(null)
  const [data, setData] = useState<WikiData | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.('a')
      const h = a?.getAttribute('href')
      if (!a || !h?.startsWith('#/wiki/') || a.classList.contains('wiki-peek-open') || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return
      if (!a.classList.contains('wiki-link') && !a.closest('.wiki-peek')) return
      e.preventDefault()
      setHref(h)
      if (!dialog.current?.open) dialog.current?.showModal()
      loadWiki().then(setData, (err) => setError(err instanceof Error ? err.message : String(err)))
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])
  useEffect(() => { dialog.current?.querySelector('.wiki-peek-body')?.scrollTo(0, 0) }, [href])

  const r = href ? parseRoute(href) : null
  const page = r?.kind === 'wiki' && data ? data.pages.find((p) => p.id === r.page) : undefined
  const ex = page ? excerptOf(page, r?.kind === 'wiki' ? r.section : undefined) : null
  const close = () => dialog.current?.close()
  return (
    <dialog ref={dialog} className="wiki-peek" aria-label="Rules wiki" onClick={(e) => { if (e.target === dialog.current) close() }} onClose={() => setHref(null)}>
      <div className="wiki-peek-head">
        <div className="wiki-peek-title"><small>{page ? page.group.at(-1) : 'Rules wiki'}</small><span>{page ? (ex?.label && ex.label !== page.title ? `${page.title} › ${ex.label}` : page.title) : ''}</span></div>
        {href && <a className="wiki-peek-open" href={href} onClick={(e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); e.stopPropagation(); close(); go(parseRoute(href)) }}>Open in the wiki</a>}
        <button type="button" className="wiki-peek-close" aria-label="Close" onClick={close}>×</button>
      </div>
      <div className="wiki-peek-body">
        {error ? <p className="issues" role="alert">Could not load the wiki: {error}</p>
          : !data ? <p className="hint">Loading the rules…</p>
          : !ex ? <p className="hint">That isn't in the wiki.</p>
          : <article className="wiki-article" dangerouslySetInnerHTML={{ __html: ex.html }} />}
      </div>
    </dialog>
  )
}
