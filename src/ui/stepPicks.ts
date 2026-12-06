import { TRAITS, type Character } from '../engine/character'
import type { CreationSetup } from '../engine/creation'
import { ancestryFeatures, armorPool, deriveStats, weaponPool } from '../engine/rules'
import { classCard } from '../engine/classCards'
import { titleCase } from './util'

type A = any
const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`)

/**
 * What each creation step's line in the step panel shows (Series 23, layout C): the pick so far, plain text, or nothing
 * while the step is empty. Frame steps and Connections show nothing (their answers are long text or several parts).
 */
export function creationPicks(ch: Character, setup: CreationSetup): Record<string, string> {
  const reg = setup.registry
  const cr = ch.creation
  const cls = reg.classes.get(ch.choices.classId ?? '') as A
  const nameOf = (kind: 'classes' | 'subclasses' | 'communities' | 'ancestries', id: string | null) => (id ? (reg[kind].get(id) as A)?.name ?? '' : '')
  const out: Record<string, string> = {}
  const put = (id: string, v: string) => { if (v) out[id] = v }
  put('class', cls?.name ?? '')
  put('subclass', nameOf('subclasses', ch.choices.subclassId))
  put('ancestry', cr?.mixedAncestry ? [...new Set(ancestryFeatures(ch, setup).map((f) => f.from))].join(' / ') : nameOf('ancestries', ch.choices.ancestryId))
  put('community', nameOf('communities', ch.choices.communityId))
  const set = TRAITS.filter((t) => typeof ch.traits[t] === 'number')
  if (set.length === TRAITS.length) {
    const top = [...set].sort((a, b) => (ch.traits[b] as number) - (ch.traits[a] as number))[0]
    put('traits', `${titleCase(top)} ${sign(ch.traits[top] as number)}`)
  } else if (set.length) put('traits', `${set.length} of ${TRAITS.length}`)
  const pool = [...weaponPool(setup).entries, ...armorPool(setup)]
  put('equipment', ch.choices.equipmentIds.map((id) => (pool.find((p) => p.id === id) as A)?.name).filter(Boolean).join(', '))
  put('background', ch.name)
  put('experiences', (cr?.experiences ?? []).filter((e) => e.trim()).join(', '))
  put('domain-cards', ch.choices.domainCardIds.map((id) => { const c = reg.domainCards.get(id); return c ? classCard(c as A, cls).name : '' }).filter(Boolean).join(', '))
  return out
}

/** The running numbers under the step list: traits, and Evasion/HP/Stress/Hope once a class is picked, thresholds once armor is. */
export function creationNumbers(ch: Character, setup: CreationSetup) {
  const traits = TRAITS.map((t) => [t, typeof ch.traits[t] === 'number' ? sign(ch.traits[t] as number) : '–'] as const)
  if (!ch.choices.classId) return { traits, stats: [] as [string, string][] }
  const s = deriveStats(ch, setup)
  const armored = ch.choices.equipmentIds.some((id) => armorPool(setup).some((a) => a.id === id))
  const stats: [string, string][] = [['Evasion', `${s.evasion}`], ['Hit Points', `${s.hitPoints}`], ['Stress', `${s.stress}`], ['Hope', `${s.hope}`]]
  stats.push(['Thresholds', armored ? `${s.majorThreshold} / ${s.severeThreshold}` : '—'])
  return { traits, stats }
}
