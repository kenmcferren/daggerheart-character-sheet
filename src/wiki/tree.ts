/** Rules wiki data (Series 19), as written by `scripts/wiki/build-wiki.mjs` to `src/wiki/wiki.json`. */
export interface WikiHeading { lv: number; id: string; text: string }
export interface WikiPage { id: string; title: string; group: string[]; html: string; toc: WikiHeading[] }
export interface WikiData { formatVersion: number; pages: WikiPage[] }

export const WIKI_HOME = 'srd-introduction'

/** A contents group: its own pages first, then its sub-groups, in build order. `key` is the group path. */
export interface WikiGroup { key: string; name: string; pages: WikiPage[]; kids: WikiGroup[]; count: number }

export function wikiTree(pages: WikiPage[]): WikiGroup {
  const root: WikiGroup = { key: '', name: '', pages: [], kids: [], count: 0 }
  for (const p of pages) {
    let n = root
    n.count++
    for (const g of p.group) {
      let k = n.kids.find((x) => x.name === g)
      if (!k) n.kids.push((k = { key: n.key ? `${n.key}/${g}` : g, name: g, pages: [], kids: [], count: 0 }))
      n = k
      n.count++
    }
    n.pages.push(p)
  }
  return root
}

/** Group keys from the top down to a page, so the contents can open the way to it. */
export const groupPath = (p: WikiPage): string[] => p.group.map((_, i) => p.group.slice(0, i + 1).join('/'))

/** "On this page": the level 2 headings once there are three or more; level 3 too while there are only a few. */
export function pageContents(p: WikiPage): WikiHeading[] {
  const h2 = p.toc.filter((t) => t.lv === 2)
  if (h2.length < 3) return []
  return p.toc.filter((t) => t.lv === 2 || (t.lv === 3 && h2.length < 4))
}
