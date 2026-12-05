import type { OfficialCardData, OfficialUnit } from './official-state'

export type OfficialBoardPassive =
  | { readonly type: 'team-health'; readonly amount: number }
  | { readonly type: 'allied-count-attack'; readonly amount: number }
  | { readonly type: 'team-stats'; readonly attack: number; readonly health: number }
  | { readonly type: 'life-difference'; readonly per: number; readonly cap: number;
      readonly deathDrawBase: number }
  | { readonly type: 'attack-growth'; readonly attr: string; readonly amount: number }

interface PassiveUnit extends OfficialUnit {
  /** Legacy maxHp tracks the team-health aura separately from shared health buffs. */
  maxHealth?: number
  healthBonus?: number
  fengruiBonus?: number
}

type PassiveCard = OfficialCardData & { readonly passive?: OfficialBoardPassive }
type UnitData = (unit: OfficialUnit) => PassiveCard

export function officialPassiveAttackBonus(
  unit: PassiveUnit, board: readonly OfficialUnit[], dataOf: UnitData,
): number {
  const passive = dataOf(unit).passive
  const otherAllies = passive?.type === 'allied-count-attack'
    ? board.filter(ally => ally.id !== unit.id).length * passive.amount
    : 0
  return otherAllies + (unit.fengruiBonus ?? 0)
}

function adjustAura(
  unit: PassiveUnit, source: OfficialBoardPassive | undefined, dataOf: UnitData,
): void {
  if (source?.type === 'team-health') {
    unit.maxHealth = (unit.maxHealth ?? dataOf(unit).health ?? 1) + source.amount
    unit.hp += source.amount
  }
  if (source?.type === 'team-stats') {
    unit.attackBonus += source.attack
    unit.healthBonus = (unit.healthBonus ?? 0) + source.health
    unit.hp += source.health
  }
}

export function applyOfficialEntryAuras(
  entrant: PassiveUnit, board: readonly PassiveUnit[], dataOf: UnitData, evolution = false,
): void {
  const entryPassive = dataOf(entrant).passive
  for (const ally of board) {
    if (ally.id === entrant.id) continue
    adjustAura(entrant, dataOf(ally).passive, dataOf)
    // Legacy evolution synchronizes the new recipient without applying its aura to existing allies.
    if (!evolution) adjustAura(ally, entryPassive, dataOf)
  }
}

export function removeOfficialAuras(
  departing: OfficialUnit, remainingBoard: readonly PassiveUnit[], dataOf: UnitData,
): void {
  const departurePassive = dataOf(departing).passive
  // Both legacy pages subtract the number of remaining team-health points after any departure.
  const remainingTeamHealth = remainingBoard.reduce((total, unit) => {
    const passive = dataOf(unit).passive
    return total + (passive?.type === 'team-health' ? passive.amount : 0)
  }, 0)
  for (const ally of remainingBoard) {
    const printedHealth = dataOf(ally).health ?? 1
    if (remainingTeamHealth > 0) {
      ally.maxHealth = (ally.maxHealth ?? printedHealth) - remainingTeamHealth
      ally.hp = Math.max(1, Math.min(ally.hp, ally.maxHealth))
    }
    if (departurePassive?.type === 'team-stats') {
      ally.attackBonus = Math.max(0, ally.attackBonus - departurePassive.attack)
      ally.healthBonus = Math.max(0, (ally.healthBonus ?? 0) - departurePassive.health)
      ally.hp = Math.max(1, Math.min(ally.hp, printedHealth + ally.healthBonus))
    }
  }
}

function lifeDiffSource(board: readonly OfficialUnit[], dataOf: UnitData) {
  return board.map(unit => dataOf(unit).passive).find(passive => passive?.type === 'life-difference')
}

function lifeDiffTier(ownHp: number, opposingHp: number, per: number, cap: number): number {
  return Math.max(0, Math.min(cap, Math.floor((opposingHp - ownHp) / per)))
}

export function officialLifeDiffTier(
  board: readonly OfficialUnit[], ownHp: number, opposingHp: number, dataOf: UnitData,
): number {
  const passive = lifeDiffSource(board, dataOf)
  return passive ? lifeDiffTier(ownHp, opposingHp, passive.per, passive.cap) : 0
}

export function officialLifeDiffDeathDrawCap(
  board: readonly OfficialUnit[], ownHp: number, opposingHp: number, dataOf: UnitData,
): number {
  const passive = lifeDiffSource(board, dataOf)
  if (!passive) return 0
  const tier = lifeDiffTier(ownHp, opposingHp, passive.per, passive.cap)
  return tier > 0 ? tier + passive.deathDrawBase : 0
}

export function applyOfficialAttackGrowth(board: readonly OfficialUnit[], dataOf: UnitData): void {
  // The first source grants the bonus once per attack, regardless of the attacker's attribute.
  const source = board.map(unit => dataOf(unit).passive).find(passive => passive?.type === 'attack-growth')
  if (!source) return
  for (const unit of board) {
    if (dataOf(unit).attr === source.attr) unit.attackBonus += source.amount
  }
}

export function applyOfficialFengrui(attacker: PassiveUnit, effectiveAttack: number, data: OfficialCardData): void {
  if (!data.keywords?.includes('锋锐')) return
  const bonus = attacker.fengruiBonus ?? 0
  if (bonus < (effectiveAttack >= 7 ? 3 : 99)) attacker.fengruiBonus = bonus + 1
}

export function hasOfficialAttackPierce(data: OfficialCardData): boolean {
  return data.keywords?.some(keyword => keyword === '穿透' || keyword === '锋锐') ?? false
}
