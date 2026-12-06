import type { OfficialEffect, OfficialUnit } from './official-state'

export interface DivineAura {
  readonly attack?: number
  readonly attr?: string
  readonly guard?: boolean
  readonly enteringRush?: boolean
  readonly ap?: number
}

export interface DivineDefinition {
  readonly requiredUnits?: { readonly amount: number; readonly attr?: string }
  readonly duration?: number
  readonly aura?: DivineAura
  readonly activate?: {
    readonly attr?: string
    readonly attack?: number
    readonly health?: number
    readonly rush?: boolean
    readonly pierce?: boolean
  }
  readonly steps?: readonly OfficialEffect[]
}

export interface SacrificeDefinition {
  readonly target?: { readonly attr?: string }
  readonly steps: readonly OfficialEffect[]
}

export interface DivineSeatFields {
  divineUsed?: boolean
  divineTurns?: number
  divineAura?: DivineAura
  persistentApBonus?: number
}

type DivineSeat = DivineSeatFields & { readonly board: readonly OfficialUnit[] }
type AttributeOf = (unit: OfficialUnit) => string | undefined

export function canActivateDivine(
  player: DivineSeat, definition: DivineDefinition, attributeOf: AttributeOf,
): boolean {
  if (player.divineUsed) return false
  const condition = definition.requiredUnits
  return !condition || matchingUnits(player, condition.attr, attributeOf).length >= condition.amount
}

export function activateDivine(player: DivineSeat, definition: DivineDefinition, attributeOf: AttributeOf): void {
  player.divineUsed = true
  if (definition.aura && definition.duration && definition.duration > 0) {
    player.divineTurns = definition.duration
    player.divineAura = definition.aura
    if (definition.aura.ap) {
      // Both legacy pages add to apBonus at activation, even when expiration has no apBonus to subtract.
      player.persistentApBonus = (player.persistentApBonus ?? 0) + definition.aura.ap
    }
  }
  const modifier = definition.activate
  if (!modifier) return
  for (const unit of matchingUnits(player, modifier.attr, attributeOf)) {
    unit.attackBonus += modifier.attack ?? 0
    unit.hp += modifier.health ?? 0
    if (modifier.health) unit.healthBonus = (unit.healthBonus ?? 0) + modifier.health
    if (modifier.rush) unit.canAttack = true
    if (modifier.pierce) unit.temporaryPierce = true
  }
}

export function advanceDivineRound(player: DivineSeatFields): void {
  if (player.divineTurns === undefined) return
  if (player.divineTurns > 1) {
    player.divineTurns--
  } else {
    delete player.divineTurns
    delete player.divineAura
  }
}

export function divineApAtStart(player: DivineSeatFields, base: number, locked: boolean): number {
  // Legacy startTurn calculates apMax, applies lock, then grants the active divine AP.
  return Math.max(0, base + (player.persistentApBonus ?? 0) - Number(locked)) + (player.divineAura?.ap ?? 0)
}

export function divineAttackBonus(player: DivineSeatFields, attr: string | undefined): number {
  const aura = player.divineAura
  return aura && (aura.attr === undefined || aura.attr === attr) ? aura.attack ?? 0 : 0
}

export function divineGrantsGuard(player: DivineSeatFields): boolean {
  return player.divineAura?.guard === true
}

export function divineGrantsEnteringRush(player: DivineSeatFields): boolean {
  return player.divineAura?.enteringRush === true
}

export function sacrificeTargets(
  player: { readonly board: readonly OfficialUnit[] }, definition: SacrificeDefinition, attributeOf: AttributeOf,
): OfficialUnit[] {
  return definition.target ? matchingUnits(player, definition.target.attr, attributeOf) : []
}

function matchingUnits(player: { readonly board: readonly OfficialUnit[] }, attr: string | undefined, attributeOf: AttributeOf): OfficialUnit[] {
  return player.board.filter(unit => attr === undefined || attributeOf(unit) === attr)
}
