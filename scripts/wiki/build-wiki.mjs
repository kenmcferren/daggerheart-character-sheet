// Builds the app's rules wiki data (Series 19; replaced the standalone rules-reference.html):
//   - Daggerheart SRD: every Markdown file in "Daggerheart SRD Files/"
//   - Starheart: the live pack data (packs/core/starfinder.json, starfinder-armaments.json)
//     plus the ship overview/creation prose from Docs/starheart-ships/v-final.md
// Output: src/wiki/wiki.json, one page per line: { id, title, group, html, toc }.
//   Links are app routes: #/wiki/<page> or #/wiki/<page>/<section>; a heading's element id is <page>--<section>.
// Run: node scripts/wiki/build-wiki.mjs   (tests/wiki-data.test.ts fails when the file is stale)
import fs from 'node:fs'
import { buildLinks } from './links.mjs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const SRD = path.join(ROOT, 'Daggerheart SRD Files')
export const WIKI_FILE = path.join(ROOT, 'src/wiki/wiki.json')
export const WIKI_FORMAT_VERSION = 1
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'))

// ---------- helpers ----------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const slug = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x'
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s)
const title = (s) => String(s).split(/[-\s]/).map(cap).join(' ')

// ---------- pages ----------
/** page: { id, title, md, file?, group: string[] } */
const pages = []
const byFile = new Map() // absolute md path (lowercase) -> page id
function addPage(p) {
  if (pages.some((x) => x.id === p.id)) p.id += '-' + pages.length
  pages.push(p)
  if (p.file) byFile.set(p.file.toLowerCase(), p.id)
  return p
}

// ---------- SRD: ordering from each folder's index file ----------
const mdFiles = (dir) => fs.readdirSync(dir, { withFileTypes: true })
function linkedOrder(indexFile) {
  if (!fs.existsSync(indexFile)) return []
  const txt = fs.readFileSync(indexFile, 'utf8')
  const out = []
  for (const m of txt.matchAll(/\]\(([^)#]+\.md)(#[^)]*)?\)/g)) {
    const abs = path.resolve(path.dirname(indexFile), decodeURIComponent(m[1]))
    if (!out.includes(abs)) out.push(abs)
  }
  return out
}
const pageTitle = (file) => {
  const first = fs.readFileSync(file, 'utf8').match(/^#\s+(.+)$/m)
  return first ? first[1].trim() : path.basename(file, '.md')
}
function addSrdFile(file, group, navTitle) {
  addPage({ id: 'srd-' + slug(path.relative(SRD, file).replace(/\.md$/, '')), title: navTitle || pageTitle(file), md: fs.readFileSync(file, 'utf8'), file, group })
}
function addSrdFolder(folder, group, indexName) {
  const dir = path.join(SRD, folder)
  const index = path.join(dir, (indexName || folder) + '.md')
  const files = mdFiles(dir).filter((d) => d.isFile() && d.name.endsWith('.md')).map((d) => path.join(dir, d.name))
  const order = linkedOrder(index).filter((f) => files.includes(f))
  const rest = files.filter((f) => f !== index && !order.includes(f)).sort()
  if (files.includes(index)) addSrdFile(index, group, 'Overview')
  for (const f of [...order.filter((f) => f !== index), ...rest]) addSrdFile(f, group)
  // Tier subfolders (Adversaries, Environments)
  for (const d of mdFiles(dir).filter((d) => d.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))) {
    for (const f of mdFiles(path.join(dir, d.name)).filter((x) => x.name.endsWith('.md')).map((x) => x.name).sort())
      addSrdFile(path.join(dir, d.name, f), [...group, d.name])
  }
}

const S = 'Daggerheart SRD'
for (const f of ['Introduction.md', 'Character Creation.md', 'Traits.md', 'Experiences.md', 'SRD Index.md', 'About This SRD.md', 'Conversion Notes.md'])
  addSrdFile(path.join(SRD, f), [S, 'Getting Started'])
addSrdFolder('Core Mechanics', [S, 'Core Mechanics'])
addSrdFolder('Classes', [S, 'Classes'])
addSrdFolder('Domains', [S, 'Domains'])
addSrdFolder('Ancestries', [S, 'Ancestries'])
addSrdFolder('Communities', [S, 'Communities'])
addSrdFolder('Transformations', [S, 'Transformations'])
addSrdFolder('Equipment', [S, 'Equipment'])
addSrdFolder('GM Guidance', [S, 'GM Guidance'])
addSrdFolder('Adversaries', [S, 'Adversaries'])
addSrdFolder('Environments', [S, 'Environments'])
addSrdFolder('Campaign Frames', [S, 'Campaign Frames'])
addSrdFolder('Supplemental Campaign Mechanics', [S, 'Supplemental Mechanics'])

// ---------- Starheart (from the live pack) ----------
const pack = readJson('packs/core/starfinder.json')
const C = pack.content
const frames = Object.fromEntries(C.campaignFrames.map((f) => [f.id, f]))
const ops = (id) => frames[id]?.creation?.ops ?? []
const H = 'Starheart'
const srdDomainLink = (d) => `[${title(d)}](srd:Domains/${title(d)} Domain.md)`
const feat = (f) => `**${f.name}:** ${f.rules}`

// Overview
{
  const anc = ops('starfinder-ancestries')
  const first = anc.find((o) => o.op === 'list-ancestries-first')?.ids ?? []
  const hidden = anc.find((o) => o.op === 'hide-ancestries')?.ids ?? []
  const nm = (id) => C.ancestries.find((a) => a.id === id)?.name ?? title(id)
  const md = `# Starheart Overview

Starheart is the house-rules Starfinder conversion for Daggerheart (pack **${pack.name} ${pack.version}**). Everything in this section comes from the same data the character site uses, so it matches what the creator and the printed sheets show.

## Options in the creator

Starheart is a set of supplements you switch on in the creator (group "${frames['starfinder-ancestries']?.group}").

| Option | What it does |
|---|---|
| ${frames['starfinder-ancestries'].name} | Adds the Starheart ancestries and lists them first (${first.map(nm).join(', ')}). Hides ${hidden.map(nm).join(', ')}. Mixed Ancestry is turned off. |
| ${frames['starfinder-communities'].name} | Adds the ${C.communities.length} Starheart communities and lists them first. |
| ${frames['starfinder-classes'].name} | Adds the ${C.classes.length} Starheart classes. They use the core Daggerheart domains. |
| ${frames['starfinder-armaments'].name} | Replaces the standard weapon and armor lists with the Starheart lists. |
| ${frames['starfinder-consumables'].name} | Replaces the starting potion with two starting stims, and adds the d30 Cypher, Gadget, Ordnance and Stim tables. |
| ${frames['starheart-ships'].name} | Adds ship creation, the ship sheet and ship advancement (Refit). |
| ${frames['starheart-exclusive'].name} | With Starheart classes, ancestries or communities on, offers only the Starheart ones. |

## Where to look

- **Building a character:** follow the SRD [Character Creation](srd:Character Creation.md) steps; pick from [Ancestries](sh:ancestries), [Communities](sh:communities) and the Starheart classes; gear from [Weapons](sh:weapons), [Armor](sh:armor) and [Consumables](sh:consumables).
- **Domain cards:** Starheart classes use the core SRD domains (see [Domains](srd:Domains/Domains.md)).
- **Ships:** start at [Ships and Ship Creation](sh:ships).
`
  addPage({ id: 'sh-overview', title: 'Overview and Options', md, group: [H] })
}

// Ancestries
{
  let md = `# Starheart Ancestries\n\nHuman uses the core [Human](srd:Ancestries/Human.md) rules. Mixed Ancestry is not used with these ancestries.\n`
  for (const a of [...C.ancestries].sort((x, y) => x.name.localeCompare(y.name))) {
    md += `\n## ${a.name}\n\n*${a.description}*\n\n` + a.features.map((f) => `- ${feat(f)}`).join('\n') + '\n'
  }
  addPage({ id: 'sh-ancestries', title: 'Ancestries', md, group: [H, 'Heritage'] })
}
// Communities
{
  let md = `# Starheart Communities\n`
  for (const c of C.communities) md += `\n## ${c.name}\n\n*${c.description}*\n\n` + c.features.map((f) => `- ${feat(f)}`).join('\n') + '\n'
  addPage({ id: 'sh-communities', title: 'Communities', md, group: [H, 'Heritage'] })
}
// Classes
{
  let idx = `# Starheart Classes\n\n| Class | Domains | Evasion | HP | Subclasses |\n|---|---|---|---|---|\n`
  for (const c of C.classes) {
    const subs = c.subclasses.map((id) => C.subclasses.find((s) => s.id === id)).filter(Boolean)
    idx += `| [${c.name}](sh:class-${c.id}) | ${c.domains.map(srdDomainLink).join(' & ')} | ${c.startingEvasion} | ${c.startingHitPoints} | ${subs.map((s) => s.name).join(', ')} |\n`
  }
  addPage({ id: 'sh-classes', title: 'Overview', md: idx, group: [H, 'Classes'] })
  const lvl = { foundation: 'Foundation', specialization: 'Specialization', mastery: 'Mastery' }
  for (const c of C.classes) {
    const subs = c.subclasses.map((id) => C.subclasses.find((s) => s.id === id)).filter(Boolean)
    let md = `# ${c.name}\n\n## Quick Facts\n\n- **Domains:** ${c.domains.map(srdDomainLink).join(' & ')}\n- **Starting Evasion:** ${c.startingEvasion}\n- **Starting Hit Points:** ${c.startingHitPoints}\n- **Class Items:** ${c.classItems}\n- **Subclasses:** ${subs.map((s) => s.name).join(', ')}\n`
    md += `\n## ${c.name}’s Hope Feature\n\n${c.hopeFeature.rules}\n`
    md += `\n## Class Features\n\n` + c.features.map(feat).join('\n\n') + '\n'
    for (const s of subs) {
      md += `\n## ${s.name}\n\n`
      const facts = []
      if (s.spellcastTrait) facts.push(`- **Spellcast Trait:** ${cap(s.spellcastTrait)}`)
      if (s.extraDomain) facts.push(`- **Extra domain:** ${srdDomainLink(s.extraDomain)} (choose one of your level 1 cards from it)`)
      if (facts.length) md += facts.join('\n') + '\n\n'
      for (const L of ['foundation', 'specialization', 'mastery']) {
        const fs_ = s.features.filter((f) => f.level === L)
        if (fs_.length) md += `### ${lvl[L]} Feature${fs_.length > 1 ? 's' : ''}\n\n` + fs_.map(feat).join('\n\n') + '\n\n'
      }
    }
    md += `\n## Background Questions\n\n` + c.backgroundQuestions.map((q) => `- ${q}`).join('\n') + '\n'
    md += `\n## Connections\n\n` + c.connections.map((q) => `- ${q}`).join('\n') + '\n'
    addPage({ id: 'sh-class-' + c.id, title: c.name, md, group: [H, 'Classes'] })
  }
}
// Weapons and armor
{
  const pools = readJson('packs/core/starfinder-armaments.json').overrides.campaignFrames['starfinder-armaments'].pools
  const dmg = (w) => `${w.damage} ${{ physical: 'phy', magic: 'mag' }[w.damageType] ?? w.damageType}`
  let md = `# Starheart Weapons\n\nThese replace the standard SRD weapon lists when Starfinder Weapons and Armor is on. Feature names and rules follow the SRD weapon rules in [Equipment](srd:Equipment/Equipment.md).\n`
  for (const tier of [1, 2, 3, 4]) {
    for (const slot of ['primary', 'secondary']) {
      const ws = pools.weapons.filter((w) => w.tier === tier && w.weaponSlot === slot)
      if (!ws.length) continue
      md += `\n## Tier ${tier} ${cap(slot)} Weapons\n\n| Name | Trait | Range | Damage | Burden | Feature |\n|---|---|---|---|---|---|\n`
      for (const w of ws) md += `| **${w.name}** | ${cap(w.trait)} | ${title(w.range)} | ${dmg(w)} | ${title(w.burden)} | ${(w.feature ?? '—').replace(/\|/g, '/')} |\n`
    }
  }
  addPage({ id: 'sh-weapons', title: 'Weapons', md, group: [H, 'Equipment'] })
  let am = `# Starheart Armor\n\nThese replace the standard SRD armor lists when Starfinder Weapons and Armor is on. Base thresholds are shown; add your level as usual (see [Armor](srd:Equipment/Armor.md)).\n`
  for (const tier of [1, 2, 3, 4]) {
    const as = pools.armor.filter((a) => a.tier === tier)
    if (!as.length) continue
    am += `\n## Tier ${tier} Armor\n\n| Name | Base Thresholds | Base Score | Feature |\n|---|---|---|---|\n`
    for (const a of as) am += `| **${a.name}** | ${a.majorThreshold}/${a.severeThreshold} | ${a.armorScore} | ${a.feature ?? '—'} |\n`
  }
  addPage({ id: 'sh-armor', title: 'Armor', md: am, group: [H, 'Equipment'] })
}
// Consumables
{
  const co = ops('starfinder-consumables')
  const stims = co.find((o) => o.op === 'starting-stims')?.items ?? []
  const items = co.find((o) => o.op === 'consumables')?.items ?? []
  let md = `# Starheart Consumables\n\n## Starting Stims\n\nAt character creation, choose two of these (in place of the starting potion).\n\n` + stims.map((s) => `- **${s.name}:** ${s.rules}`).join('\n') + '\n'
  const names = { cypher: 'Cyphers', gadget: 'Gadgets', ordnance: 'Ordnance', stim: 'Stims' }
  for (const t of Object.keys(names)) {
    const list = items.filter((i) => i.type === t).sort((a, b) => a.number - b.number)
    if (!list.length) continue
    md += `\n## ${names[t]} (d${list.length})\n\n| d${list.length} | Name | Rules |\n|---|---|---|\n` + list.map((i) => `| ${i.number} | **${i.name}** | ${i.rules.replace(/\|/g, '/').replace(/\n/g, ' ')} |`).join('\n') + '\n'
  }
  addPage({ id: 'sh-consumables', title: 'Consumables', md, group: [H, 'Equipment'] })
}
// Ships
{
  const s = frames['starheart-ships'].ships
  const G = [H, 'Ships']
  const vf = fs.readFileSync(path.join(ROOT, 'Docs/starheart-ships/v-final.md'), 'utf8')
  const a = vf.indexOf('\n## Ships'), b = vf.indexOf('\n## Keywords')
  let intro = vf.slice(a, b)
  // Creation step 4 (domains) becomes the archetype section: the domain table plus the filterable archetype list.
  const dn = (id) => s.domains.find((d) => d.id === id)?.name ?? title(id)
  let dm = `### 4. Choose Your Ship Archetype\n\nA ship's archetype is a pair of ship domains, and you take your ship domain cards from those two domains. Use the domain buttons to filter the archetypes (click a domain again to clear it).\n\n#### Domains\n\n| Domain | Focus | Description |\n|---|---|---|\n` + s.domains.map((d) => `| [**${d.name}**](sh:ship-cards-${d.id}) | ${d.focus} | ${d.description} |`).join('\n') + '\n'
  dm += `\n#### Archetypes\n`
  for (const ar of s.archetypes) dm += `\n##### ${ar.name} (${ar.domains.map(dn).join(' + ')})\n\n` + ar.features.map((f) => `- ${f}`).join('\n') + '\n'
  const i4 = intro.search(/^4\. \*\*Choose Your Ship Archetype/m), i5 = intro.search(/^5\. \*\*Domain cards/m)
  if (i4 < 0 || i5 < 0) throw new Error('v-final.md: creation steps 4 and 5 not found')
  intro = intro.slice(0, i4) + dm + '\n' + intro.slice(i5)
  addPage({ id: 'sh-ships', title: 'Ships and Ship Creation', md: `# Ships and Ship Creation\n\nThe party's Hub Ship starts at size ${s.startingSizes.hub}; each character's Solo Flier starts at size ${s.startingSizes.flier}. Domain cards and advancement have their own pages.\n${intro}`, group: G })

  const order = s.rulesSections.map((r) => r.title)
  const sorted = [...s.rulesSections].sort((x, y) => {
    const k = (r) => (r.title === 'Chase Summary' ? order.indexOf('Chases') + 0.5 : order.indexOf(r.title))
    return k(x) - k(y)
  })
  addPage({ id: 'sh-ship-rules', title: 'Ship Rules', md: `# Ship Rules\n` + sorted.map((r) => `\n## ${r.title}\n\n${r.text}\n`).join(''), group: G })
  addPage({ id: 'sh-ship-keywords', title: 'Ship Keywords', md: `# Ship Keywords\n\nToken limits: Analysis Tokens ${s.tokenCaps.analysis}, Power Tokens ${s.tokenCaps.power}.\n\n` + s.keywords.map((k) => `- **${k.name}:** ${k.rules}`).join('\n') + '\n', group: G })

  for (const d of s.domains) {
    let md = `# ${d.name} Ship Cards\n\n**Focus:** ${d.focus}. ${d.description}\n`
    for (const sys of s.systems) {
      const cards = s.cards.filter((c) => c.domain === d.id && c.system === sys.id)
      if (!cards.length) continue
      md += `\n## ${sys.name}\n\n` + cards.map((c) => `### ${c.name}\n\n${c.rules}\n`).join('\n')
    }
    addPage({ id: 'sh-ship-cards-' + d.id, title: `${d.name} Cards`, md, group: [...G, 'Ship Domain Cards'] })
  }

  const adv = s.advancement
  let am = `# Ship Advancement and Compartments\n\n## Loadout and Vault\n\n- A ship's loadout is always ${s.build.cards} cards.\n- New cards go into the vault. Their **While Available** effects are always active.\n- Vaulted cards can only be swapped in or out during a **Refit**.\n- Total domain cards = ${s.build.cards} + half the checked advancement boxes, rounded down. The vault holds the rest.\n\n## Advancing\n\n- The GM sets the pace. Advancement only happens during a **Refit**.\n- During a Refit you may choose a new frame. Earned advancements stack on the new frame's base values. Without the GM's permission you can't change configuration or domains.\n- Each advancement: pick one option below and check its boxes.\n- Threshold gains alternate between +1/+2 and +1/+1.\n\n| Option | Boxes |\n|---|---|\n`
  am += adv.options.map((o) => `| ${o.name} | ${o.boxesFromSize ? 'ship size (Solo Flier 2, Catamaran 3)' : o.boxes} |`).join('\n') + '\n'
  am += `\n## Compartments\n\n` + adv.compartments.map((c) => `- **${c.name}:** ${c.rules}`).join('\n') + '\n'
  addPage({ id: 'sh-ship-advancement', title: 'Advancement and Compartments', md: am, group: G })
}

// ---------- Markdown → HTML ----------
const route = (id, section) => '#/wiki/' + id + (section ? '/' + section : '')
function resolveLink(href, page) {
  if (/^https?:/.test(href)) return { href, ext: true }
  if (href.startsWith('#')) return { href: route(page.id, slug(href.slice(1))) }
  if (href.startsWith('sh:')) { const [p, a] = href.slice(3).split('#'); return { href: route('sh-' + p, a && slug(a)) } }
  let target = null, anchor = ''
  const m = href.match(/^([^#]*)(#.*)?$/)
  anchor = m[2] ? slug(m[2].slice(1)) : ''
  if (href.startsWith('srd:')) target = path.join(SRD, href.slice(4).replace(/#.*/, ''))
  else if (page.file && m[1]) target = path.resolve(path.dirname(page.file), decodeURIComponent(m[1]))
  const id = target && byFile.get(target.toLowerCase())
  if (!id) { missing.add(`${page.title}: ${href}`); return { broken: true } }
  return { href: route(id, anchor) }
}
const missing = new Set()
function inline(s, page) {
  const codes = []
  s = s.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000` })
  const links = []
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, h) => { links.push([t, h]); return `\u0001${links.length - 1}\u0001` })
  s = esc(s)
  const fmt = (x) => x.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\w)/g, '$1<em>$2</em>').replace(/(^|\W)_(?!\s)(.+?)_(?!\w)/g, '$1<em>$2</em>')
  s = fmt(s)
  s = s.replace(/\u0001(\d+)\u0001/g, (_, i) => {
    const [t, h] = links[i]
    const r = resolveLink(h, page)
    if (r.broken) return `<span class="broken">${fmt(esc(t))}</span>`
    return `<a href="${esc(r.href)}"${r.ext ? ' target="_blank" rel="noopener"' : ''}>${fmt(esc(t))}</a>`
  })
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[i])}</code>`)
}
// Link targets besides headings (Series 19 step 5): a paragraph or list item that starts "Name:" (features, keywords,
// ranges) and a table row, named by its first cell (weapons, armor, items), get an id. They are not in "On this page".
const DEF = /^(?:\*\*)?([A-Z][^:*\n]{0,40}?)(?:\*\*)?:(?:\*\*)?\s/
const plainMd = (t) => t.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '').replace(/"/g, '').trim()
const defAttr = (text) => { const m = DEF.exec(text); return m && !/^(Source|Note|Example)s?$/.test(m[1]) ? ` data-a="d:${esc(plainMd(m[1]))}"` : '' }
// A row is named by its first cell, or its second when the first is a roll or number (item and consumable tables).
const rowAttr = (cells) => {
  const t = cells.slice(0, 2).map(plainMd).find((x) => x && !/^[\d\s–—\-+d/.%]+$/.test(x))
  return t && t.length <= 60 ? ` data-a="r:${esc(t)}"` : ''
}
const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')
function render(page) {
  const lines = page.md.replace(/\r\n/g, '\n').split('\n')
  const out = [], toc = [], used = new Map(), taken = new Set()
  const anchors = (page.anchors ??= [])
  let i = 0
  const hid = (text) => {
    const b = slug(text.replace(/<[^>]+>/g, ''))
    const n = used.get(b) || 0
    used.set(b, n + 1)
    const id = n ? `${b}-${n + 1}` : b
    taken.add(id)
    return id
  }
  const isBlockStart = (l) => /^(#{1,6}\s|>|\s*([-*+]|\d+\.)\s|\|)/.test(l) || /^\s*(---+|\*\*\*+)\s*$/.test(l)
  while (i < lines.length) {
    const l = lines[i]
    if (!l.trim()) { i++; continue }
    let m
    if ((m = l.match(/^(#{1,6})\s+(.*?)\s*#*$/))) {
      const lv = m[1].length, text = m[2]
      if (lv === 1 && !out.length) { out.push(`<h1>${inline(text, page)}</h1>`); i++; continue }
      const id = hid(text)
      anchors.push({ id, label: plainMd(text), kind: 'h', lv })
      if (lv === 2 || lv === 3) toc.push({ lv, id, text: text.replace(/[*_`]/g, '') })
      out.push(`<h${Math.max(lv, 2)} id="${page.id}--${id}">${inline(text, page)}</h${Math.max(lv, 2)}>`)
      i++; continue
    }
    if (/^\s*(---+|\*\*\*+)\s*$/.test(l)) { out.push('<hr>'); i++; continue }
    if (l.startsWith('>')) {
      const buf = []
      while (i < lines.length && lines[i].startsWith('>')) buf.push(lines[i++].replace(/^>\s?/, ''))
      const isSource = /^Source:/.test(buf[0])
      out.push(`<blockquote${isSource ? ' class="src"' : ''}>${render({ ...page, md: buf.join('\n') }).html}</blockquote>`)
      continue
    }
    if (l.startsWith('|')) {
      const rows = []
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(lines[i++].trim())
      const cells = (r) => r.replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'))
      const hasHead = rows[1] && /^\|?\s*:?-+/.test(rows[1].replace(/^\|/, ''))
      const aligns = hasHead ? cells(rows[1]).map((c) => (/^:-+:$/.test(c) ? 'center' : /-+:$/.test(c) ? 'right' : '')) : []
      const td = (tag, c, j) => `<${tag}${aligns[j] ? ` style="text-align:${aligns[j]}"` : ''}>${inline(c, page)}</${tag}>`
      let h = '<div class="tw"><table>'
      if (hasHead) h += '<thead><tr>' + cells(rows[0]).map((c, j) => td('th', c, j)).join('') + '</tr></thead>'
      h += '<tbody>' + rows.slice(hasHead ? 2 : 0).map((r) => `<tr${hasHead ? rowAttr(cells(r)) : ''}>` + cells(r).map((c, j) => td('td', c, j)).join('') + '</tr>').join('') + '</tbody></table></div>'
      out.push(h); continue
    }
    if (/^\s*([-*+]|\d+\.)\s/.test(l)) {
      // gather list block (items + indented continuation lines)
      const block = []
      while (i < lines.length && (/^\s*([-*+]|\d+\.)\s/.test(lines[i]) || (/^\s+\S/.test(lines[i]) && block.length) || (!lines[i].trim() && i + 1 < lines.length && /^\s+([-*+]|\d+\.)\s/.test(lines[i + 1])))) block.push(lines[i++])
      out.push(renderList(block.filter((x) => x.trim()), page))
      continue
    }
    const buf = []
    while (i < lines.length && lines[i].trim() && !(buf.length && isBlockStart(lines[i]))) buf.push(lines[i++].trim())
    out.push(`<p${defAttr(buf.join(' '))}>${inline(buf.join(' '), page)}</p>`)
  }
  const html = out.join('\n').replace(/ data-a="([dr]):([^"]*)"/g, (_, kind, label) => {
    const b = slug(unesc(label))
    let id = b
    for (let n = 2; taken.has(id); n++) id = `${b}-${n}`
    taken.add(id)
    anchors.push({ id, label: unesc(label), kind })
    return ` id="${page.id}--${id}"`
  })
  return { html, toc }
}
function renderList(block, page) {
  const ind = (l) => l.match(/^\s*/)[0].length
  const base = ind(block[0])
  const ordered = /^\s*\d+\./.test(block[0])
  const items = []
  for (const l of block) {
    if (ind(l) <= base && /^\s*([-*+]|\d+\.)\s/.test(l)) items.push({ text: l.replace(/^\s*([-*+]|\d+\.)\s+/, ''), kids: [] })
    else if (items.length) {
      if (/^\s*([-*+]|\d+\.)\s/.test(l)) items[items.length - 1].kids.push(l)
      else items[items.length - 1].text += ' ' + l.trim()
    }
  }
  const tag = ordered ? 'ol' : 'ul'
  const start = ordered ? Number(block[0].match(/\d+/)[0]) : 1
  return `<${tag}${start > 1 ? ` start="${start}"` : ''}>` + items.map((it) => `<li${defAttr(it.text)}>${inline(it.text, page)}${it.kids.length ? renderList(it.kids, page) : ''}</li>`).join('') + `</${tag}>`
}

// ---------- assemble ----------
const rendered = pages.map((p) => ({ id: p.id, title: p.title, group: p.group, ...render(p) }))

/** The wiki data as written to WIKI_FILE (one page per line, so diffs stay readable). */
export function wikiText() {
  const NL = String.fromCharCode(10)
  return `{"formatVersion":${WIKI_FORMAT_VERSION},"pages":[` + NL + rendered.map((p) => JSON.stringify(p)).join(',' + NL) + NL + ']}' + NL
}
export const unresolvedLinks = [...missing]

// ---------- links from the app into the wiki (Series 19 step 5) ----------
export const LINKS_FILE = path.join(ROOT, 'src/wiki/links.json')
export const { linksText, unlinked } = buildLinks(pages, { readJson, slug })

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  fs.writeFileSync(WIKI_FILE, wikiText())
  fs.writeFileSync(LINKS_FILE, linksText)
  console.log(`Wrote ${path.relative(ROOT, LINKS_FILE)} (${Math.round(linksText.length / 1024)} KB).`)
  for (const [k, v] of Object.entries(unlinked)) if (v.length) console.log(`  No wiki place for ${v.length} ${k}: ${v.slice(0, 15).join(', ')}${v.length > 15 ? ', …' : ''}`)
  const kb = Math.round(fs.statSync(WIKI_FILE).size / 1024)
  console.log(`Wrote ${path.relative(ROOT, WIKI_FILE)} (${kb} KB): ${rendered.filter((p) => p.id.startsWith('srd-')).length} SRD pages, ${rendered.filter((p) => p.id.startsWith('sh-')).length} Starheart pages.`)
  if (missing.size) { console.log(`Unresolved links (${missing.size}):`); for (const m of [...missing].slice(0, 30)) console.log('  ' + m) }
}
