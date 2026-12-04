/**
 * Ships and Ship Creation (Starheart): the ship domain names become buttons that filter the archetype list
 * in step 4. Up to two domains at once; pressing one again clears it. Ported from the old rules reference.
 */
export const ARCHETYPE_PAGE = 'sh-ships'

export function addArchetypeFilter(art: HTMLElement): void {
  const $$ = <T extends Element>(sel: string, root: ParentNode = art) => [...root.querySelectorAll<T>(sel)]
  if (art.querySelector('.archbar')) return
  const archH = $$<HTMLElement>('h4').find((h) => /^Archetypes/.test(h.textContent ?? ''))
  const heads = $$<HTMLElement>('h5').filter((h) => archH && archH.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING)
  // Domain names come only from the table under the "Domains" heading (the page has other tables).
  const domH = $$<HTMLElement>('h4').find((h) => /^Domains/.test(h.textContent ?? ''))
  let dt: Element | null = domH ? domH.nextElementSibling : null
  while (dt && dt.tagName !== 'TABLE' && !/^H[1-5]$/.test(dt.tagName)) dt = dt.querySelector('table') ?? dt.nextElementSibling
  const names = dt && dt.tagName === 'TABLE' ? $$<HTMLElement>('tbody tr td:first-child', dt).map((td) => (td.textContent ?? '').trim()) : []
  if (!heads.length || !names.length) return

  const items = heads.map((h) => {
    const box = document.createElement('div')
    box.className = 'arch'
    box.dataset.d = ((h.textContent ?? '').match(/\(([^)]*)\)/)?.[1] ?? '').split('+').map((x) => x.trim()).join('|')
    h.before(box)
    for (let n: Element | null = h; n && !(n !== h && /^H[1-5]$/.test(n.tagName));) { const next: Element | null = n.nextElementSibling; box.append(n); n = next }
    return box
  })
  const bar = document.createElement('div')
  bar.className = 'archbar'
  const count = document.createElement('p')
  count.className = 'archcount'
  const on = new Set<string>()
  const apply = () => {
    let k = 0
    for (const b of items) {
      const ds = (b.dataset.d ?? '').split('|')
      const ok = [...on].every((d) => ds.includes(d))
      b.hidden = !ok
      if (ok) k++
    }
    count.textContent = `${k} of ${items.length} archetypes${on.size ? ` with ${[...on].join(' + ')}` : ''}`
    for (const x of $$<HTMLButtonElement>('button', bar)) x.setAttribute('aria-pressed', String(on.has(x.textContent ?? '')))
  }
  for (const nm of names) {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = nm
    b.onclick = () => {
      if (on.has(nm)) on.delete(nm)
      else { on.add(nm); if (on.size > 2) on.delete([...on][0]) }
      apply()
    }
    bar.append(b)
  }
  items[0].before(bar, count)
  apply()
}
