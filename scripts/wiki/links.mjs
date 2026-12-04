// Links from the app into the rules wiki (Series 19 step 5), written beside the wiki data as src/wiki/links.json.
// Names: for each class, subclass, ancestry, community, domain, card, weapon/armor/item and feature in the packs,
//   where the wiki has it: a page id, or "<page>/<section>" for a heading, a "Name: ..." definition or a table row.
//   Keys are slugs of the name (features: "<owner slug>/<feature slug>"), so the app can look up what it shows by name.
// Terms: [words, target] for game terms in card and feature text (scripts/wiki/terms.json), longest first.

export const LINKS_FORMAT_VERSION = 1

export function buildLinks(pages, { readJson, slug }) {
  const pack = (f) => readJson(`packs/core/${f}.json`)
  const core = pack('srd-core').content
  const arms = pack('srd-armaments').content
  const sf = pack('starfinder').content
  const frameArms = ['everyday-hero-armaments', 'western-armaments', 'monster-hunting-armaments', 'starfinder-armaments']
    .flatMap((f) => Object.values(pack(f).overrides?.campaignFrames ?? {}))
  const shipCards = sf.campaignFrames.flatMap((f) => f.ships?.cards ?? [])

  const byId = new Map(pages.map((p) => [p.id, p]))
  const inGroup = (name) => pages.filter((p) => p.group.includes(name))
  const at = (p, name, kinds) => p.anchors.find((a) => slug(a.label) === slug(name) && (!kinds || kinds.includes(a.kind)))
  const to = (p, a) => (a ? `${p.id}/${a.id}` : p.id)
  /** The first page (in order) with this title, or with an anchor of that name. */
  const find = (list, name, kinds) => {
    const t = list.find((p) => slug(p.title) === slug(name))
    if (t) return t.id
    for (const p of list) { const a = at(p, name, kinds); if (a) return to(p, a) }
    return null
  }

  const out = { class: {}, subclass: {}, ancestry: {}, community: {}, domain: {}, card: {}, item: {}, feature: {} }
  const unlinked = {}
  const put = (kind, key, target, label = key) => {
    if (target) { out[kind][key] ??= target; return target }
    ;(unlinked[kind] ??= []).push(label)
    return null
  }
  const features = (owner, page, list) => {
    if (!page) return
    for (const f of list ?? []) if (f?.name) put('feature', `${slug(owner)}/${slug(f.name)}`, (() => { const a = at(page, f.name) ?? (/Hope Feature$/.test(f.name) ? at(page, `${owner}’s Hope Feature`, ['h']) : null); return a && to(page, a) })(), `${owner}: ${f.name}`)
  }

  const classPages = inGroup('Classes')
  for (const c of [...core.classes, ...sf.classes]) {
    const t = put('class', slug(c.name), find(classPages, c.name), c.name)
    const page = t && byId.get(t.split('/')[0])
    features(c.name, page, [c.hopeFeature, ...(c.features ?? [])])
    for (const s of [...core.subclasses, ...sf.subclasses].filter((x) => x.class === c.id)) {
      const a = page && at(page, s.name, ['h'])
      put('subclass', slug(s.name), a && to(page, a), s.name)
      features(s.name, page, s.features)
    }
  }
  const heritage = (kind, group, shPage, list) => {
    const srd = inGroup(group).filter((p) => p.id.startsWith('srd-'))
    for (const e of list) {
      const t = put(kind, slug(e.name), find([...srd, byId.get(shPage)], e.name, ['h']), e.name)
      features(e.name, t && byId.get(t.split('/')[0]), e.features)
    }
  }
  heritage('ancestry', 'Ancestries', 'sh-ancestries', [...core.ancestries, ...sf.ancestries])
  heritage('community', 'Communities', 'sh-communities', [...core.communities, ...sf.communities])

  const domainPages = inGroup('Domains')
  for (const d of core.domains) put('domain', slug(d.name), find(domainPages, `${d.name} Domain`) ?? find(domainPages, d.name), d.name)
  for (const c of core.domainCards) {
    const page = byId.get(out.domain[slug(core.domains.find((d) => d.id === c.domain)?.name ?? '')] ?? '')
    const a = page && at(page, c.name, ['h'])
    put('card', slug(c.name), a && to(page, a), c.name)
  }
  for (const c of shipCards) {
    const page = byId.get(`sh-ship-cards-${c.domain}`)
    const a = page && at(page, c.name, ['h'])
    put('card', slug(c.name), a && to(page, a), c.name)
  }

  // Weapons, armor and items: a table row on an equipment page first, then anywhere.
  const eqPages = [...inGroup('Equipment'), ...pages.filter((p) => !p.group.includes('Equipment'))]
  const items = [...core.equipment, ...arms.equipment, ...frameArms.flatMap((f) => Object.values(f.pools ?? {}).flat())]
  for (const e of items) if (e?.name && !out.item[slug(e.name)]) put('item', slug(e.name), find(eqPages.filter((p) => p.anchors.some((a) => a.kind === 'r')), e.name, ['r']) ?? null, e.name)

  // Terms.
  const spec = readJson('scripts/wiki/terms.json')
  const terms = []
  for (const t of spec.terms) {
    const page = byId.get(t.page)
    const a = page && at(page, t.at)
    if (!a) { (unlinked.term ??= []).push(t.forms[0]); continue }
    for (const f of t.forms) terms.push([f, to(page, a)])
  }
  for (const k of spec.keywordPages) {
    const page = byId.get(k.page)
    for (const a of page?.anchors.filter((x) => x.kind === 'd' && !k.skip.includes(x.label)) ?? []) {
      for (const part of a.label.replace(/\s*\([^)]*\)/g, '').split(/\s*[/,]\s*/)) {
        const forms = part.endsWith('s') ? [part, part.slice(0, -1)] : [part]
        for (const f of forms) terms.push([f, to(page, a)])
      }
    }
  }
  terms.sort((a, b) => b[0].length - a[0].length || a[0].localeCompare(b[0]))

  const NL = String.fromCharCode(10)
  const linksText = `{"formatVersion":${LINKS_FORMAT_VERSION},` + NL
    + Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)},`).join(NL) + NL
    + `"terms":${JSON.stringify(terms)}}` + NL
  return { linksText, unlinked }
}
