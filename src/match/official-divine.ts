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

// Declarations in the legacy 2D and 3D pages, with activation in useDivine and applyDivineMech.
export const initialDivineDefinitions: Readonly<Partial<Record<string, DivineDefinition>>> = {
  '朱雀·陵光': { // 2D 569, 3D 957
    requiredUnits: { amount: 3, attr: '朱雀' },
    duration: 2,
    aura: { attr: '朱雀', attack: 1, ap: 1 },
  },
  '玄武·执明': { // 2D 585, 3D 973
    requiredUnits: { amount: 3, attr: '玄武' },
    duration: 3,
    aura: { attack: 2, guard: true },
  },
  '白虎·监兵': { // 2D 618, 3D 1006
    requiredUnits: { amount: 3, attr: '白虎' },
    activate: { attr: '白虎', attack: 2, rush: true, pierce: true },
  },
  '青龙·孟章': { // 2D 632, 3D 1020
    requiredUnits: { amount: 4 },
    duration: 2,
    aura: { enteringRush: true },
    activate: { attack: 1, health: 1, rush: true },
  },
  '百川·东到海': { // 2D 701, 3D 1089
    steps: [{ type: 'swap-deck-discard' }],
  },
}

// Declarations in the legacy 2D and 3D pages, with payment in sacrifice and sacTargetApply.
export const initialSacrificeDefinitions: Readonly<Partial<Record<string, SacrificeDefinition>>> = {
  '白额虎': { // 2D 609, 3D 997
    target: { attr: '白虎' },
    steps: [{ type: 'buff-unit', target: 'own', attack: 3, health: 0 }],
  },
  '牺木': { // 2D 628, 3D 1016
    steps: [{ type: 'draw', amount: 2 }],
  },
}
