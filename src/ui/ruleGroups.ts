import type { Character } from '../engine/character'
import type { CreationSetup } from '../engine/creation'
import { classCard } from '../engine/classCards'
import { ancestryFeatures } from '../engine/rules'
import { sheetView } from '../engine/sheetView'
import type { WikiKind } from '../wiki/links'
import { titleCase } from './util'

type Any = any
/** One feature or domain card: `owner` finds a feature in the wiki, `wikiName` a card (its pack name, before a class renames it). */
export type RuleItem = { name?: string; label?: string; owner?: string; rules: string; card?: { id: string; wikiName: string; meta: string; recallCost?: number } }
export type RuleGroup = { title: string; wiki?: { kind: WikiKind; name: string }; items: RuleItem[] }

/** The full rules text of everything the character's sheet prints, grouped as the sheet groups it (Series 19 step 5). */
export function characterRules(ch: Character, setup: CreationSetup): RuleGroup[] {
  const reg = setup.registry
  const view = sheetView(ch, setup)
  const cls: Any = reg.classes.get(ch.choices.classId ?? '')
  const comm: Any = reg.communities.get(ch.choices.communityId ?? '')
  const groups: RuleGroup[] = []
  const heritage: RuleItem[] = [
    ...ancestryFeatures(ch, setup).map((f) => ({ name: f.name, label: f.name && `${f.name} (${f.from})`, owner: f.from, rules: f.rules })),
    ...(comm?.features ?? []).map((f: Any) => ({ name: f.name, label: f.name && `${f.name} (${comm.name})`, owner: comm.name, rules: f.rules })),
  ]
  if (heritage.length) groups.push({ title: 'Heritage', items: heritage })
  if (cls) {
    const feats = [...(cls.hopeFeature ? [{ ...cls.hopeFeature, label: `Hope feature: ${cls.hopeFeature.name}` }] : []), ...(cls.features ?? [])]
    groups.push({ title: cls.name, wiki: { kind: 'class', name: cls.name }, items: feats.map((f: Any) => ({ name: f.name, label: f.label, owner: cls.name, rules: f.rules })) })
  }
  const subs = (mc: boolean) => {
    for (const sc of view.subclasses.filter((x) => x.multiclass === mc)) {
      groups.push({
        title: `${mc ? 'Multiclass: ' : ''}${sc.name}`, wiki: { kind: 'subclass', name: sc.name },
        items: sc.features.map((f) => ({ name: f.name, label: f.name && (f.level ? `${titleCase(f.level)}: ${f.name}` : f.name), owner: sc.name, rules: f.rules })),
      })
    }
  }
  subs(false)
  const mc = view.multiclass
  if (mc) groups.push({ title: `Multiclass: ${mc.className}`, wiki: { kind: 'class', name: mc.className }, items: mc.features.map((f) => ({ name: f.name, owner: mc.className, rules: f.rules })) })
  subs(true)
  const cards = view.domainCardIds.map((id) => reg.domainCards.get(id) as Any).filter(Boolean)
    .sort((a: Any, b: Any) => a.level - b.level || a.name.localeCompare(b.name))
  if (cards.length) {
    groups.push({
      title: 'Domain cards', items: cards.map((raw: Any) => {
        const c: Any = classCard(raw, cls)
        return { name: c.name, rules: c.rules, card: { id: raw.id, recallCost: c.recallCost, wikiName: raw.name, meta: `Level ${c.level} · ${titleCase(c.domain)} · ${titleCase(c.typeLabel ?? c.type)} · Recall ${c.recallCost}` } }
      }),
    })
  }
  return groups
}
