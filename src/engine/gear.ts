import type { Character } from './character'
import type { CreationSetup } from './creation'
import type { Gear } from './library'
import type { ConsumableChoice } from './rules'
import { armorPool, startingCurrency, startingItems, weaponPool } from './rules'

/**
 * Library gear (Series 18, `Docs/save-format.md`): the first gear edit copies the creator's picks into
 * the character's inventory; from then on the inventory is what the sheet, the character page and the PDF show.
 */
export function seedGear(ch: Character, setup: CreationSetup): Gear {
  const ids = ch.choices.equipmentIds
  const armorIds = new Set(armorPool(setup).map((a) => a.id))
  const weaponIds = new Set(weaponPool(setup).entries.map((w) => w.id))
  return {
    armorId: ids.find((id) => armorIds.has(id)) ?? null,
    weapons: ids.filter((id) => weaponIds.has(id)).map((entryId) => ({ entryId, equipped: true })),
    items: startingItems(ch, setup),
    currency: startingCurrency(setup),
  }
}

/** Armor and equipped weapons as equipment ids, in the order the sheet reads them. */
export const equippedIds = (gear: Gear) => [...gear.weapons.filter((w) => w.equipped).map((w) => w.entryId), ...(gear.armorId ? [gear.armorId] : [])]

/**
 * The character as the sheet should see it: equipped gear in place of the creator's picks, and the
 * inventory attached for the kit and currency. Display only; the store strips `gear` on save.
 */
export function withGear(ch: Character, gear: Gear | null | undefined): Character {
  if (!gear) return ch
  return { ...ch, choices: { ...ch.choices, equipmentIds: equippedIds(gear) }, gear }
}

/** Gear back from the creator's equipment picker: armor and equipped weapons from its ids, carried weapons and items kept. */
export function gearFromPicks(gear: Gear, equipmentIds: string[], setup: CreationSetup): Gear {
  const armorIds = new Set(armorPool(setup).map((a) => a.id))
  const weaponIds = new Set(weaponPool(setup).entries.map((w) => w.id))
  const equipped = equipmentIds.filter((id) => weaponIds.has(id))
  return {
    ...gear,
    armorId: equipmentIds.find((id) => armorIds.has(id)) ?? null,
    weapons: [...equipped.map((entryId) => ({ entryId, equipped: true })), ...gear.weapons.filter((w) => !w.equipped && !equipped.includes(w.entryId))],
  }
}

/**
 * Adds one of a pack consumable to the inventory (Series 20): a second pick raises the count. A hand-typed item of the
 * same name (the creator's Minor Health Potion) becomes the pack item, so its rules come from the pack.
 */
export function addConsumable(gear: Gear, c: ConsumableChoice): void {
  const same = gear.items.find((i) => i.entryId === c.id) ?? gear.items.find((i) => !i.entryId && i.name.trim().toLowerCase() === c.name.toLowerCase())
  if (same) Object.assign(same, { name: c.name, qty: same.qty + 1, entryId: c.id, rules: c.rules })
  else gear.items.push({ name: c.name, qty: 1, entryId: c.id, rules: c.rules })
}
