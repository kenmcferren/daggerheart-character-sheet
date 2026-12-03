// Builds one local, self-contained HTML rules reference:
//   - Daggerheart SRD: every Markdown file in "Daggerheart SRD Files/"
//   - Starheart: the live pack data (packs/core/starfinder.json, starfinder-armaments.json)
//     plus the ship overview/creation prose from Docs/starheart-ships/v-final.md
// Output: Docs/exports/rules-reference.html (open it straight from disk).
// Run: node scripts/rules-reference/build-rules-reference.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const SRD = path.join(ROOT, 'Daggerheart SRD Files')
const OUT = path.join(ROOT, 'Docs/exports/rules-reference.html')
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
function resolveLink(href, page) {
  if (/^https?:/.test(href)) return { href, ext: true }
  if (href.startsWith('#')) return { href: '#' + page.id + '--' + slug(href.slice(1)) }
  if (href.startsWith('sh:')) return { href: '#sh-' + href.slice(3) }
  let target = null, anchor = ''
  const m = href.match(/^([^#]*)(#.*)?$/)
  anchor = m[2] ? slug(m[2].slice(1)) : ''
  if (href.startsWith('srd:')) target = path.join(SRD, href.slice(4).replace(/#.*/, ''))
  else if (page.file && m[1]) target = path.resolve(path.dirname(page.file), decodeURIComponent(m[1]))
  const id = target && byFile.get(target.toLowerCase())
  if (!id) { missing.add(`${page.title}: ${href}`); return { href: '#', broken: true } }
  return { href: '#' + id + (anchor ? '--' + anchor : '') }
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
    return `<a href="${esc(r.href)}"${r.ext ? ' target="_blank" rel="noopener"' : ''}${r.broken ? ' class="broken"' : ''}>${fmt(esc(t))}</a>`
  })
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[i])}</code>`)
}
function render(page) {
  const lines = page.md.replace(/\r\n/g, '\n').split('\n')
  const out = [], toc = [], used = new Map()
  let i = 0
  const hid = (text) => {
    let b = page.id + '--' + slug(text.replace(/<[^>]+>/g, ''))
    const n = used.get(b) || 0
    used.set(b, n + 1)
    return n ? `${b}-${n + 1}` : b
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
      if (lv === 2 || lv === 3) toc.push({ lv, id, text: text.replace(/[*_`]/g, '') })
      out.push(`<h${Math.max(lv, 2)} id="${id}">${inline(text, page)}</h${Math.max(lv, 2)}>`)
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
      h += '<tbody>' + rows.slice(hasHead ? 2 : 0).map((r) => '<tr>' + cells(r).map((c, j) => td('td', c, j)).join('') + '</tr>').join('') + '</tbody></table></div>'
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
    out.push(`<p>${inline(buf.join(' '), page)}</p>`)
  }
  return { html: out.join('\n'), toc }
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
  return `<${tag}${start > 1 ? ` start="${start}"` : ''}>` + items.map((it) => `<li>${inline(it.text, page)}${it.kids.length ? renderList(it.kids, page) : ''}</li>`).join('') + `</${tag}>`
}

// ---------- assemble ----------
const rendered = pages.map((p) => ({ ...p, ...render(p) }))

// nav tree
const tree = { kids: new Map(), pages: [] }
for (const p of rendered) {
  let n = tree
  for (const g of p.group) {
    if (!n.kids.has(g)) n.kids.set(g, { kids: new Map(), pages: [] })
    n = n.kids.get(g)
  }
  n.pages.push(p)
}
function navHtml(node, depth) {
  let h = ''
  for (const p of node.pages) h += `<a class="nl" href="#${p.id}" data-p="${p.id}">${esc(p.title)}</a>`
  for (const [name, kid] of node.kids) {
    const count = countPages(kid)
    h += `<details class="d${depth}"${depth === 0 ? ' open' : ''}><summary>${esc(name)}${depth > 0 ? ` <span class="ct">${count}</span>` : ''}</summary><div class="kids">${navHtml(kid, depth + 1)}</div></details>`
  }
  return h
}
const countPages = (n) => n.pages.length + [...n.kids.values()].reduce((a, k) => a + countPages(k), 0)

const font = (f) => fs.readFileSync(path.join(ROOT, 'node_modules/@fontsource', f)).toString('base64')
const cinzel = font('cinzel/files/cinzel-latin-600-normal.woff2')

const pagesHtml = rendered.map((p) => {
  const crumbs = p.group.map(esc).join(' › ')
  const toc = p.toc.filter((t) => t.lv === 2)
  const tocHtml = toc.length >= 3 ? `<nav class="toc"><div class="toc-h">On this page</div>${p.toc.filter((t) => t.lv === 2 || (t.lv === 3 && toc.length < 4)).map((t) => `<a class="l${t.lv}" href="#${t.id}">${esc(t.text)}</a>`).join('')}</nav>` : ''
  return `<section class="page" id="${p.id}" data-title="${esc(p.title)}" data-crumbs="${crumbs}" hidden><div class="crumbs">${crumbs}</div><div class="body"><article>${p.html}</article>${tocHtml}</div></section>`
}).join('\n')

const built = new Date().toISOString().slice(0, 10)
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Daggerheart Rules Reference</title>
<style>
@font-face { font-family: 'Cinzel'; font-weight: 600; src: url(data:font/woff2;base64,${cinzel}) format('woff2'); }
:root {
  --text: #2b2833; --text-h: #120f1a; --muted: #6b6375; --bg: #fbfaf7; --panel: #ffffff; --border: #ddd9e0;
  --accent: #7a2fd0; --accent-bg: rgba(122, 47, 208, 0.09); --row: #f5f3f8; --mark: #ffe58a;
  --sh: #0f6f8f; --sh-bg: rgba(15, 111, 143, 0.09);
  --sans: system-ui, 'Segoe UI', Roboto, sans-serif; color-scheme: light;
}
:root[data-theme='dark'] {
  --text: #dcd8e2; --text-h: #f4f1f8; --muted: #a49cb0; --bg: #16141b; --panel: #201d28; --border: #3a3544;
  --accent: #b78af0; --accent-bg: rgba(183, 138, 240, 0.16); --row: #1c1a23; --mark: #6b5310; --sh: #6cc6e3; --sh-bg: rgba(108, 198, 227, 0.14); color-scheme: dark;
}
@media (prefers-color-scheme: dark) { :root:not([data-theme='light']) {
  --text: #dcd8e2; --text-h: #f4f1f8; --muted: #a49cb0; --bg: #16141b; --panel: #201d28; --border: #3a3544;
  --accent: #b78af0; --accent-bg: rgba(183, 138, 240, 0.16); --row: #1c1a23; --mark: #6b5310; --sh: #6cc6e3; --sh-bg: rgba(108, 198, 227, 0.14); color-scheme: dark;
} }
* { box-sizing: border-box; }
html { scroll-padding-top: 16px; }
body { margin: 0; font: 16px/1.55 var(--sans); color: var(--text); background: var(--bg); }
a { color: var(--accent); text-decoration: none; } a:hover { text-decoration: underline; }
a.broken { color: var(--muted); pointer-events: none; }
.layout { display: grid; grid-template-columns: 300px minmax(0, 1fr); min-height: 100vh; }
aside { position: sticky; top: 0; height: 100vh; overflow-y: auto; border-right: 1px solid var(--border); background: var(--panel); padding: 14px 10px 40px; }
.brand { font-family: 'Cinzel', serif; font-weight: 600; font-size: 19px; color: var(--text-h); padding: 2px 8px 10px; }
.brand small { display: block; font: 12px var(--sans); color: var(--muted); }
.sb { position: sticky; top: -14px; z-index: 2; background: var(--panel); margin: 0 -10px; padding: 14px 10px 0; }
#q { width: 100%; padding: 8px 10px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg); color: var(--text); font-size: 15px; }
#q:focus { outline: 2px solid var(--accent); outline-offset: -1px; }
.hint { font-size: 12px; color: var(--muted); padding: 4px 4px 8px; }
details > summary { cursor: pointer; list-style: none; padding: 4px 8px; border-radius: 6px; font-weight: 600; color: var(--text-h); user-select: none; }
details > summary::-webkit-details-marker { display: none; }
details > summary::before { content: '▸'; display: inline-block; width: 14px; color: var(--muted); transition: transform .12s; }
details[open] > summary::before { transform: rotate(90deg); }
details > summary:hover { background: var(--accent-bg); }
details.d0 > summary { font-family: 'Cinzel', serif; font-size: 16px; margin-top: 10px; letter-spacing: .02em; }
details.d0:nth-of-type(2) > summary { color: var(--sh); }
.kids { padding-left: 12px; }
.ct { font-weight: 400; font-size: 12px; color: var(--muted); }
.nl { display: block; padding: 3px 8px; border-radius: 6px; color: var(--text); font-size: 14.5px; }
.nl:hover { background: var(--accent-bg); text-decoration: none; }
.nl.on { background: var(--accent-bg); color: var(--accent); font-weight: 600; }
#results a { display: block; padding: 6px 8px; border-radius: 6px; color: var(--text); border-bottom: 1px solid var(--border); }
#results a:hover, #results a.sel { background: var(--accent-bg); text-decoration: none; }
#results b { color: var(--text-h); font-size: 14.5px; }
#results .rc { display: block; font-size: 11.5px; color: var(--muted); }
#results .rs { display: block; font-size: 13px; color: var(--muted); }
#results mark, article mark { background: var(--mark); color: inherit; border-radius: 2px; }
main { padding: 18px 36px 80px; min-width: 0; }
.crumbs { font-size: 13px; color: var(--muted); margin-bottom: 4px; }
.body { display: grid; grid-template-columns: minmax(0, 860px) 220px; gap: 36px; }
.body:not(:has(.toc)) { grid-template-columns: minmax(0, 860px); }
article h1 { font-family: 'Cinzel', serif; font-weight: 600; font-size: 34px; color: var(--text-h); margin: 6px 0 14px; line-height: 1.15; }
article h2 { font-size: 23px; color: var(--text-h); margin: 30px 0 8px; padding-bottom: 4px; border-bottom: 1px solid var(--border); line-height: 1.25; }
article h3 { font-size: 18.5px; color: var(--text-h); margin: 22px 0 6px; }
article h4, article h5, article h6 { font-size: 16px; color: var(--text-h); margin: 16px 0 4px; }
article p { margin: 0 0 10px; }
article ul, article ol { margin: 0 0 12px; padding-left: 24px; } article li { margin: 3px 0; }
article strong { color: var(--text-h); }
blockquote { margin: 0 0 12px; padding: 6px 14px; border-left: 3px solid var(--accent); background: var(--accent-bg); border-radius: 0 6px 6px 0; }
blockquote.src { border: 0; background: none; padding: 0; font-size: 13px; color: var(--muted); }
blockquote p:last-child { margin-bottom: 0; }
code { font-size: 13.5px; background: var(--accent-bg); padding: 1px 4px; border-radius: 4px; }
.tw { overflow-x: auto; margin: 0 0 14px; }
table { border-collapse: collapse; font-size: 14.5px; min-width: 50%; }
th, td { border: 1px solid var(--border); padding: 5px 9px; text-align: left; vertical-align: top; }
th { background: var(--accent-bg); color: var(--text-h); font-weight: 600; white-space: nowrap; }
tbody tr:nth-child(even) td { background: var(--row); }
hr { border: 0; border-top: 1px solid var(--border); margin: 18px 0; }
.toc { position: sticky; top: 16px; align-self: start; max-height: calc(100vh - 32px); overflow-y: auto; font-size: 13.5px; border-left: 1px solid var(--border); padding-left: 12px; }
.toc-h { font-weight: 600; color: var(--muted); text-transform: uppercase; font-size: 11.5px; letter-spacing: .06em; margin-bottom: 6px; }
.toc a { display: block; padding: 2px 0; color: var(--muted); } .toc a:hover { color: var(--accent); }
.toc a.l3 { padding-left: 12px; font-size: 13px; }
article :target { animation: flash 1.4s ease-out; }
@keyframes flash { from { background: var(--mark); } to { background: transparent; } }
.tools { position: fixed; right: 12px; bottom: 12px; display: flex; gap: 6px; z-index: 5; }
.tools button { width: 36px; height: 36px; border-radius: 50%; border: 1px solid var(--border); background: var(--panel); color: var(--text); cursor: pointer; font-size: 16px; opacity: .8; }
.tools button:hover { opacity: 1; }
.archbar { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0 4px; }
.archbar button { padding: 6px 14px; border-radius: 999px; border: 1px solid var(--border); background: var(--panel); color: var(--text); cursor: pointer; font: inherit; }
.archbar button[aria-pressed='true'] { background: var(--sh-bg); border-color: var(--sh); color: var(--sh); font-weight: 600; }
.archcount { color: var(--muted); font-size: .9em; margin: 4px 0 8px; }
.arch[hidden] { display: none; }
#menu { display: none; }
@media (max-width: 1180px) { .body, .body:not(:has(.toc)) { grid-template-columns: minmax(0, 1fr); } .toc { display: none; } }
@media (max-width: 800px) {
  .layout { grid-template-columns: 1fr; }
  aside { position: fixed; inset: 0 auto 0 0; width: min(320px, 88vw); z-index: 10; transform: translateX(-100%); transition: transform .18s; box-shadow: 0 0 30px rgba(0,0,0,.25); }
  body.nav aside { transform: none; }
  main { padding: 14px 16px 80px; }
  #menu { display: block; }
  article h1 { font-size: 27px; }
}
@media print { aside, .tools, .toc, .crumbs { display: none !important; } .layout { display: block; } main { padding: 0; } }
</style>
</head>
<body>
<div class="layout">
<aside>
  <div class="brand">Rules Reference<small>Daggerheart SRD + Starheart · built ${built}</small></div>
  <div class="sb"><input id="q" type="search" placeholder="Search all rules…  ( / )" autocomplete="off">
  <div class="hint" id="hint">${rendered.length} pages. Type to search titles and text.</div></div>
  <div id="results" hidden></div>
  <nav id="nav">${navHtml(tree, 0)}</nav>
</aside>
<main id="main">${pagesHtml}</main>
</div>
<div class="tools"><button id="menu" title="Menu">☰</button><button id="top" title="Back to top">↑</button><button id="theme" title="Theme"></button></div>
<script>
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const pages = $$('section.page'), byId = new Map(pages.map((p) => [p.id, p]))
  let cur = null
  function show(hash) {
    let id = decodeURIComponent((hash || '').replace(/^#/, '')) || 'srd-introduction'
    const pageId = id.split('--')[0]
    const page = byId.get(pageId) || byId.get('srd-introduction') || pages[0]
    if (cur !== page) {
      if (cur) cur.hidden = true
      page.hidden = false
      cur = page
      document.title = page.dataset.title + ' · Rules Reference'
      $$('.nl.on').forEach((a) => a.classList.remove('on'))
      const link = $('.nl[data-p="' + page.id + '"]')
      if (link) {
        link.classList.add('on')
        for (let d = link.parentElement; d && d.id !== 'nav'; d = d.parentElement) if (d.tagName === 'DETAILS') d.open = true
        link.scrollIntoView({ block: 'nearest' })
      }
    }
    const target = id.includes('--') && document.getElementById(id)
    if (target) target.scrollIntoView(); else window.scrollTo(0, 0)
    document.body.classList.remove('nav')
  }
  addEventListener('hashchange', () => show(location.hash))
  show(location.hash)

  // ---- ship archetype filter: the domain names filter the archetype list in step 4 of Ships and Ship Creation ----
  const arPage = byId.get('sh-ships')
  if (arPage) {
    const art = $('article', arPage), h2 = $$('h4', art).find((h) => /^Archetypes/.test(h.textContent))
    const heads = $$('h5', art).filter((h) => h2 && h2.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING)
    // Domain names come only from the table under the "Domains" heading (the page has other tables: sizes, configurations, frames)
    const dh = $$('h4', art).find((h) => /^Domains/.test(h.textContent))
    let dt = dh && dh.nextElementSibling
    while (dt && dt.tagName !== 'TABLE' && !/^H[1-5]$/.test(dt.tagName)) dt = dt.querySelector('table') || dt.nextElementSibling
    const names = dt && dt.tagName === 'TABLE' ? $$('tbody tr td:first-child', dt).map((td) => td.textContent.trim()) : []
    if (heads.length && names.length) {
      const items = heads.map((h) => {
        const box = document.createElement('div'); box.className = 'arch'
        box.dataset.d = ((h.textContent.match(/\\(([^)]*)\\)/) || [])[1] || '').split('+').map((x) => x.trim()).join('|')
        h.before(box)
        for (let n = h; n && !(n !== h && /^H[1-5]$/.test(n.tagName)); ) { const nx = n.nextElementSibling; box.append(n); n = nx }
        return box
      })
      const bar = document.createElement('div'); bar.className = 'archbar'
      const count = document.createElement('p'); count.className = 'archcount'
      const on = new Set()
      const apply = () => {
        let k = 0
        for (const b of items) { const ds = b.dataset.d.split('|'); const ok = [...on].every((d) => ds.includes(d)); b.hidden = !ok; if (ok) k++ }
        count.textContent = k + ' of ' + items.length + ' archetypes' + (on.size ? ' with ' + [...on].join(' + ') : '')
        $$('button', bar).forEach((x) => x.setAttribute('aria-pressed', on.has(x.textContent)))
      }
      for (const nm of names) {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = nm
        b.onclick = () => { if (on.has(nm)) on.delete(nm); else { on.add(nm); if (on.size > 2) on.delete([...on][0]) } apply() }
        bar.append(b)
      }
      items[0].before(bar, count)
      apply()
    }
  }

  // ---- search ----
  let index = null
  function buildIndex() {
    index = []
    for (const p of pages) {
      let head = { id: p.id, text: p.dataset.title }, buf = []
      const flush = () => { const t = buf.join(' ').replace(/\\s+/g, ' ').trim(); index.push({ page: p.id, title: p.dataset.title, crumbs: p.dataset.crumbs, id: head.id, head: head.text, text: t, lower: (head.text + ' ' + t).toLowerCase() }); buf = [] }
      for (const el of $('article', p).children) {
        if (/^H[23]$/.test(el.tagName)) { flush(); head = { id: el.id, text: el.textContent } }
        else if (el.tagName !== 'H1') buf.push(el.textContent)
      }
      flush()
    }
  }
  const q = $('#q'), results = $('#results'), nav = $('#nav'), hint = $('#hint')
  const escH = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  const hl = (s, terms) => { let h = escH(s); for (const t of terms) h = h.replace(new RegExp('(' + t.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&') + ')', 'gi'), '<mark>$1</mark>'); return h }
  let sel = 0
  function search() {
    const raw = q.value.trim()
    if (raw.length < 2) { results.hidden = true; nav.hidden = false; hint.textContent = '${rendered.length} pages. Type to search titles and text.'; return }
    if (!index) buildIndex()
    const terms = raw.toLowerCase().split(/\\s+/).filter(Boolean)
    const hits = []
    for (const e of index) {
      if (!terms.every((t) => e.lower.includes(t))) continue
      const tl = e.title.toLowerCase(), hd = e.head.toLowerCase()
      let score = 0
      for (const t of terms) { if (tl === t || hd === t) score += 40; else if (tl.startsWith(t) || hd.startsWith(t)) score += 20; else if (tl.includes(t) || hd.includes(t)) score += 10 }
      if (e.text.toLowerCase().includes(raw.toLowerCase())) score += 5
      if (e.id === e.page) score += 2
      hits.push({ e, score })
    }
    hits.sort((a, b) => b.score - a.score)
    const top = hits.slice(0, 80)
    hint.textContent = hits.length ? hits.length + ' match' + (hits.length === 1 ? '' : 'es') + (hits.length > 80 ? ' (showing 80)' : '') + '. Enter opens the highlighted one.' : 'No matches.'
    sel = 0
    results.innerHTML = top.map(({ e }, i) => {
      const lt = e.text.toLowerCase(); let at = -1
      for (const t of terms) { at = lt.indexOf(t); if (at >= 0) break }
      const snip = at >= 0 ? (at > 50 ? '…' : '') + e.text.slice(Math.max(0, at - 50), at + 110) + '…' : e.text.slice(0, 140)
      const name = e.head === e.title ? e.title : e.title + ' › ' + e.head
      return '<a href="#' + e.id + '"' + (i === 0 ? ' class="sel"' : '') + '><span class="rc">' + escH(e.crumbs) + '</span><b>' + hl(name, terms) + '</b><span class="rs">' + hl(snip, terms) + '</span></a>'
    }).join('')
    results.hidden = false; nav.hidden = true
  }
  q.addEventListener('input', search)
  q.addEventListener('keydown', (ev) => {
    const items = $$('a', results)
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault(); if (!items.length) return
      items[sel]?.classList.remove('sel'); sel = (sel + (ev.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
      items[sel].classList.add('sel'); items[sel].scrollIntoView({ block: 'nearest' })
    } else if (ev.key === 'Enter' && items[sel]) { location.hash = items[sel].getAttribute('href'); if (location.hash === items[sel].getAttribute('href')) show(location.hash) }
    else if (ev.key === 'Escape') { q.value = ''; search() }
  })
  results.addEventListener('click', (ev) => { const a = ev.target.closest('a'); if (a && a.getAttribute('href') === location.hash) { ev.preventDefault(); show(location.hash) } })
  addEventListener('keydown', (ev) => { if (ev.key === '/' && document.activeElement !== q) { ev.preventDefault(); q.focus(); q.select() } })

  // ---- tools ----
  $('#top').onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' })
  $('#menu').onclick = () => document.body.classList.toggle('nav')
  const modes = ['auto', 'light', 'dark'], icons = { auto: '◐', light: '☀', dark: '☾' }
  let mode = 'auto'; try { mode = localStorage.getItem('rr-theme') || 'auto' } catch {}
  const apply = () => { if (mode === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = mode; $('#theme').textContent = icons[mode]; $('#theme').title = 'Theme: ' + mode }
  apply()
  $('#theme').onclick = () => { mode = modes[(modes.indexOf(mode) + 1) % 3]; try { localStorage.setItem('rr-theme', mode) } catch {}; apply() }
})()
</script>
</body>
</html>
`
fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(OUT, html)
const kb = Math.round(fs.statSync(OUT).size / 1024)
console.log(`Wrote ${path.relative(ROOT, OUT)} (${kb} KB): ${rendered.filter((p) => p.id.startsWith('srd-')).length} SRD pages, ${rendered.filter((p) => p.id.startsWith('sh-')).length} Starheart pages.`)
if (missing.size) { console.log(`Unresolved links (${missing.size}):`); for (const m of [...missing].slice(0, 30)) console.log('  ' + m) }
