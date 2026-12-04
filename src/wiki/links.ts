import links from './links.json'

/**
 * Links from the app into the rules wiki (Series 19 step 5). `links.json` is written by `scripts/wiki/build-wiki.mjs`:
 * where the wiki has each pack name (by slug) and the game terms to link in card and feature text.
 */
export type WikiKind = 'class' | 'subclass' | 'ancestry' | 'community' | 'domain' | 'card' | 'item' | 'feature'

/** The builder's slug: lower case, accents and apostrophes dropped, other runs of non-alphanumerics become "-". */
export const wikiSlug = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x'

const maps = links as unknown as Record<WikiKind, Record<string, string>> & { terms: [string, string][] }

/** The wiki address of a name, or undefined when the wiki doesn't have it. Features are looked up under their owner. */
export function wikiHref(kind: WikiKind, name: string | undefined | null, owner?: string): string | undefined {
  if (!name) return undefined
  const key = kind === 'feature' ? `${wikiSlug(owner ?? '')}/${wikiSlug(name)}` : wikiSlug(name)
  const t = maps[kind]?.[key]
  return t ? `#/wiki/${t}` : undefined
}

const TERM_TO = new Map(maps.terms)
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// Longest first (the builder sorts them), whole words only, case as written.
const TERM_RE = new RegExp(`(?<![\\w-])(${maps.terms.map(([f]) => escRe(f)).join('|')})(?![\\w-])`, 'g')

export type TermPart = string | { text: string; href: string }

/**
 * Text split around the game terms in it. Each term links once per block: `seen` holds the targets already
 * linked (share one set across the lines of a card).
 */
export function termParts(text: string, seen: Set<string> = new Set()): TermPart[] {
  const out: TermPart[] = []
  let last = 0
  for (const m of text.matchAll(TERM_RE)) {
    const to = TERM_TO.get(m[1])!
    if (seen.has(to)) continue
    seen.add(to)
    if (m.index > last) out.push(text.slice(last, m.index))
    out.push({ text: m[1], href: `#/wiki/${to}` })
    last = m.index + m[1].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}
