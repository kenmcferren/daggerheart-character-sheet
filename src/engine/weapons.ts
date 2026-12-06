import { creationOf, type Character, type Trait } from './character'
import type { CreationSetup } from './creation'
import { attackBonus, proficiencyTrait } from './gearEffects'
import { ancestryFeatures, augmentsOf, frameChoiceDefs, weaponPool } from './rules'
import type { SheetView, StatNote } from './sheetView'

type Any = Record<string, any>
const RANGE_STEPS = ['melee', 'very-close', 'close', 'far', 'very-far']

export const modifier = (n: number | undefined) => (n === undefined ? '' : n > 0 ? `+${n}` : String(n))
export const label = (id: string) => id.replace(/[-.]/g, ' ').replace(/(^| )(\w)/g, (_, a, c) => a + c.toUpperCase())

/** Damage with Proficiency dice in front when above 1: "d8+3" -> "2d8+3"; "d6+0" -> "d6". Anything else is left alone. */
export function damageText(damage: string, proficiency: number): string {
  const m = /^d(\d+)(?:\+(\d+))?$/.exec(damage.trim())
  if (!m) return damage
  const flat = Number(m[2] ?? 0)
  return `${proficiency > 1 ? proficiency : ''}d${m[1]}${flat ? `+${flat}` : ''}`
}

/** One weapon as the sheet and the tracker show it: names ready to print, attack modifier and damage dice worked out. */
export interface WeaponLine {
  slot: 'primary' | 'secondary' | 'natural'
  /** Pack ids; a frame-built or natural weapon has none. */
  id?: string
  baseId?: string
  name: string
  burden: string
  damageType: string
  trait: string
  /** Trait plus flat attack bonuses, signed; empty when the weapon's trait is not known yet. */
  attack: string
  range: string
  damage: string
  feature?: string
  statNote?: StatNote
}

/**
 * The equipped weapons (Docs: printed on page 1, listed at the top of the tracker). `ch` may carry edited gear
 * (`withGear`); traits and Proficiency come from its sheet view, so level-ups and gear count.
 * `upgrades` are a frame-built weapon's installed Augments, or null when the frame has no weapon builder.
 */
export function equippedWeapons(ch: Character, setup: CreationSetup, view: SheetView) {
  const traits = view.traits
  const pool = weaponPool(setup)
  const picked = ch.choices.equipmentIds.map((id) => (pool.entries as Any[]).find((e) => e.id === id)).filter(Boolean) as Any[]
  const best = (names: string[]) => [...names].sort((x, y) => (traits[y as Trait] ?? 0) - (traits[x as Trait] ?? 0))[0]
  // With two Spellcast traits (multiclass) the higher one is shown; the player may choose either at the table.
  const spellTrait = best(view.spellcastTraits)

  const line = (slot: WeaponLine['slot'], w: Any): WeaponLine => {
    const spell = w.trait === 'spellcast'
    const key = (spell ? spellTrait : w.trait) as Trait | undefined
    // Flashy / Impactful / Deadly Accuracy / Exacting: a trait stands in for Proficiency on this weapon's damage dice.
    const profTrait = proficiencyTrait(w.feature as string | undefined)
    // Flat attack bonuses (Reliable, Tracer Fire, installed Tech Converge/Target) fold into the attack modifier.
    const atk = attackBonus(w.feature as string | undefined) + Number(w.augmentAttack ?? 0)
    return {
      slot, id: w.id, baseId: w.baseId, name: w.name,
      burden: w.burden ? label(String(w.burden)) : '', damageType: w.damageType ? label(String(w.damageType)) : '',
      trait: key ? label(key) : spell ? 'Spellcast' : '', attack: key ? modifier((traits[key] ?? 0) + atk) : '',
      range: label(w.range ?? ''),
      damage: damageText(String(w.damage ?? ''), profTrait ? Math.max(1, traits[profTrait] ?? 0) : view.stats.proficiency),
      feature: w.feature ? String(w.feature) : undefined, statNote: w.statNote,
    }
  }

  let primary: Any | undefined = picked.find((e) => e.weaponSlot !== 'secondary')
  // A frame-built weapon (Tech's Iconic Weapon) becomes the primary weapon.
  const builderId = pool.builder?.replace(/^choices\./, '')
  const cr = creationOf(ch)
  const augments = builderId ? augmentsOf(setup, cr).find((u) => u.id === builderId) : undefined
  const installed = augments ? augments.defs.filter((d) => augments.states[d.id]?.installed) : []
  if (builderId) {
    const fixed = (frameChoiceDefs(setup).find((c: Any) => c.id === builderId) as Any | undefined)?.fixed as Any | undefined
    const built = cr.frameChoices[builderId]
    const b: Any = typeof built === 'object' && built ? built : {}
    const [range0, dmg] = String(b['range-damage'] ?? '').split('|')
    // Scope: shift the range toward Very Far by one step per installed copy.
    const at = RANGE_STEPS.indexOf(range0)
    const range = at < 0 ? range0 : RANGE_STEPS[Math.min(RANGE_STEPS.length - 1, at + installed.reduce((n, a) => n + (a.rangeStep ?? 0), 0))]
    // Bonded: the Iconic Weapon's damage bonus always includes the character's level, plus any installed Augment's damage bonus.
    const m = /^d(\d+)(?:\+(\d+))?$/.exec((dmg ?? '').trim())
    const flat = (m ? Number(m[2] ?? 0) : 0) + ch.level + installed.reduce((n, a) => n + (a.damage ?? 0), 0)
    primary = {
      name: b.name || 'Iconic Weapon', trait: b.trait, range, damage: m ? `d${m[1]}${flat ? `+${flat}` : ''}` : (dmg ?? ''), damageType: b['damage-type'],
      burden: fixed?.burden, feature: fixed?.feature, augmentAttack: installed.reduce((n, a) => n + (a.attack ?? 0), 0),
    }
  }
  return {
    primary: primary && line('primary', primary),
    secondaries: picked.filter((e) => e.weaponSlot === 'secondary').map((w) => line('secondary', w)),
    // Natural weapons from ancestry features (Pahtra claws, Ysoki bite), using the higher of the allowed traits.
    natural: (ancestryFeatures(ch, setup) as Any[]).filter((f) => f.weapon).map((f) => line('natural', { name: f.weapon.name, trait: best(f.weapon.traits), range: f.weapon.range, damage: f.weapon.damage, damageType: f.weapon.damageType })),
    upgrades: builderId ? installed : null,
  }
}
