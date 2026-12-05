import type { OfficialBoardPassive } from './official-passives'
import type { DivineDefinition, DivineSeatFields, SacrificeDefinition } from './official-divine'
import type { Card, Release } from '../deck-catalog/catalog'
import type { CardPoolSnapshot, SeatId } from './rules'

export const OFFICIAL_RULES_VERSION = '1'

export type OfficialTrigger = 'play' | 'enter' | 'death' | 'skill' | 'own-unit-died' | 'after-attack' | ResponseTrigger

type EffectZone = 'deck' | 'hand' | 'discard' | 'ice'

type ZoneMove = { readonly from: EffectZone; readonly to: EffectZone; readonly shuffle?: boolean }

type ResponseTrigger = 'attack-core' | 'attack-unit' | 'enemy-enter' | 'enemy-spell' | 'enemy-targeted-spell' | 'enemy-attacking' | 'core-damaged' | 'own-attack-settled'
export type OfficialEffect =
  | { readonly type: 'swap-deck-discard' }
  | { readonly type: 'bonus-vs-shield'; readonly amount: number }
  | { readonly type: 'borrow-might'; readonly draw: number }
  | { readonly type: 'gathering-tide'; readonly per: number; readonly cap: number }
  | { readonly type: 'discard-units-for-buff'; readonly min: number; readonly per: number }
  | { readonly type: 'place-unit-from-zone'; readonly from: 'deck' | 'discard'; readonly amount: number; readonly canPass: boolean }
  | { readonly type: 'steal-unit'; readonly target: 'enemy' }
  | { readonly type: 'draw-and-play-into-ice'; readonly amount: number }
  | { readonly type: 'damage-highest-enemy'; readonly amount: number }
  | { readonly type: 'grant-attack-pierce'; readonly attr: string }
  | { readonly type: 'register-draw-on-play' }
  | (ZoneMove & { readonly type: 'move-zone-cards'; readonly amount: number | 'all'; readonly choose?: boolean;
      readonly nonAce?: boolean; readonly requiredForFollowingSteps?: boolean })
  | { readonly type: 'ice-play-pulse' }
  | { readonly type: 'ice-buff-source'; readonly per: number; readonly attack: number; readonly health: number }
  | { readonly type: 'draw-per-ice'; readonly per: number; readonly cap: number }
  | { readonly type: 'bounce-enemy-board' }
  | { readonly type: 'reflect-core-damage'; readonly amount: number }
  | { readonly type: 'prevent-core-damage'; readonly amount: number }
  | { readonly type: 'damage-core-per-discarded-unit' }
  | { readonly type: 'stow-dead-unit'; readonly draw: number }
  | { readonly type: 'damage-unit'; readonly amount: number; readonly target: 'any' | 'own' | 'enemy' | 'source'; readonly pierce?: boolean; readonly requiresShield?: boolean }
  | { readonly type: 'draw-if-killed'; readonly amount: number; readonly requiresEffectQueue?: boolean }
  | { readonly type: 'draw-by-deck-total'; readonly base: number; readonly divisor: number; readonly cap: number }
  | { readonly type: 'draw-if-discarded-unit'; readonly amount: number }
  | { readonly type: 'buff-if-discarded-attribute'; readonly attr: string; readonly amount: number }
  | { readonly type: 'pierce-unit'; readonly target: 'own' }
  | { readonly type: 'dispel-unit'; readonly target: 'any' }
  | { readonly type: 'damage-all-enemies'; readonly amount: number; readonly pierce: boolean }
  | { readonly type: 'destroy-unit'; readonly target: 'any' | 'own' | 'enemy' }
  | { readonly type: 'stun-unit'; readonly target: 'any' | 'own' | 'enemy'; readonly requiresTarget?: boolean }
  | { readonly type: 'immunize-unit'; readonly target: 'any' | 'own' | 'enemy' }
  | { readonly type: 'shield-unit'; readonly target: 'any' | 'own' | 'enemy'; readonly amount: number }
  | { readonly type: 'buff-unit'; readonly target: 'any' | 'own' | 'enemy' | 'source'; readonly attack: number; readonly health: number; readonly rush?: boolean; readonly attr?: string }
  | { readonly type: 'shield-all-own'; readonly amount: number; readonly excludeSource: boolean }
  | { readonly type: 'lock-field'; readonly attr: string }
  | { readonly type: 'lock-own-attacks' }
  | { readonly type: 'lock-next-ap' }
  | { readonly type: 'discard-hand'; readonly amount: number }
  | { readonly type: 'discard-all-hand' }
  | { readonly type: 'recover-discard'; readonly amount: number; readonly kind?: 'spell'; readonly canPass?: boolean }
  | { readonly type: 'hand-cost'; readonly amount: number; readonly canPass: boolean; readonly onSelect: readonly OfficialEffect[] }
  | { readonly type: 'pay-life'; readonly amount: number | 'half' }
  | { readonly type: 'look-pick'; readonly top: number; readonly kind?: 'unit'; readonly attr?: string; readonly canPass?: boolean }
  | { readonly type: 'search-deck'; readonly amount: number; readonly kind?: 'unit' | 'spell'; readonly attr?: string;
      readonly names?: readonly string[]; readonly evoStage?: number; readonly evoStageMin?: number;
      readonly attackMin?: number; readonly healthMin?: number; readonly keyword?: string; readonly canPass?: boolean; readonly noTier?: boolean }
  | { readonly type: 'draw' | 'register-death-attack-bonus' | 'ice-draw-pick'; readonly amount: number }
  | { readonly type: 'heal-core' | 'shield-core' | 'bonus-core-attack' | 'pre-strike'; readonly amount: number }
  | { readonly type: 'cancel-attack' | 'cancel-spell' }

type SummonCondition =
  | { readonly type: 'ownUnits'; readonly attr: string; readonly n: number }
  | { readonly type: 'ownUnitName'; readonly name: string; readonly n?: number }
  | { readonly type: 'ownGrave' | 'coreHpAtMost'; readonly n: number }
  | { readonly type: 'noOtherOwnUnits' | 'lifeBehind' }

export interface OfficialCardData {
  readonly passive?: OfficialBoardPassive
  readonly divine?: DivineDefinition
  readonly sacrifice?: SacrificeDefinition
  readonly attack?: number
  readonly health?: number
  readonly evoStage?: number
  readonly attr?: string
  readonly keywords?: readonly string[]
  readonly shield?: number
  readonly evolveFrom?: readonly string[]
  readonly summonCondition?: SummonCondition
  readonly skill?: { readonly id: string; readonly oncePerTurn?: boolean; readonly lock?: boolean }
  readonly oncePerTurn?: boolean
  readonly effects?: readonly { readonly trigger: OfficialTrigger; readonly steps: readonly OfficialEffect[]; readonly timing?: 'immediate' | 'after-action' }[]
}

export interface OfficialCardInstance {
  readonly id: string
  readonly cardId: string
}

export interface OfficialUnit extends OfficialCardInstance {
  hp: number
  stolenFrom?: SeatId
  maxHealth?: number
  healthBonus?: number
  fengruiBonus?: number
  canAttack: boolean
  attacked: boolean
  skillUsed: boolean
  skillLock: boolean
  attackBonus: number
  deathAttackBonus: number
  stealth: boolean
  stunned: boolean
  immune?: boolean
  temporaryPierce?: boolean
  shield: number
}

export interface OfficialSeatState extends DivineSeatFields {
  chainDraw?: boolean
  lifeDiffDeathDrawUsed?: number
  charge?: number
  deployedThisTurn?: boolean
  tideConsumed?: boolean
  mightBuff?: number
  tideBuff?: number
  killDraw?: number
  attackPierceAttr?: string
  hp: number
  ap: number
  ownTurn: number
  locked?: boolean
  lockImmune?: boolean
  fatigue: number
  coreShield: number
  temporaryHealth: number
  mulliganUsed: boolean
  iceEnabled: boolean
  fieldLock: string | null
  selfAttackLock: boolean
  usedCardIds: string[]
  deck: OfficialCardInstance[]
  hand: OfficialCardInstance[]
  board: OfficialUnit[]
  discard: OfficialCardInstance[]
  facedown: OfficialCardInstance[]
  ice: OfficialCardInstance[]
}

type RuleTask =
  | { readonly type: 'core-attack-damage'; readonly seat: SeatId; readonly target: SeatId; readonly amount: number; readonly pierce: boolean }
  | { readonly type: 'draw-on-play'; readonly seat: SeatId }
  | { readonly type: 'sacrifice'; readonly seat: SeatId; readonly sourceId: string; readonly definition: SacrificeDefinition }
  | { readonly type: 'finish-sacrifice'; readonly seat: SeatId; readonly sourceId: string }
  | { readonly type: 'effect'; readonly seat: SeatId; readonly sourceId: string;
      readonly targetId: string | null; readonly effect: OfficialEffect; readonly response?: boolean; readonly originSeat?: SeatId; readonly timing?: 'immediate' | 'after-action' }
  | { readonly type: 'life-diff-death-draw'; readonly seat: SeatId }
  | { readonly type: 'death-bonuses'; readonly seat: SeatId }
  | { readonly type: 'stow-played-ice'; readonly seat: SeatId; readonly card: OfficialCardInstance }
  | { readonly type: 'discard-played-ice'; readonly seat: SeatId; readonly card: OfficialCardInstance }
  | { readonly type: 'resume-choice'; readonly seat: SeatId; readonly choice: ChoiceFrame }
  | { readonly type: 'spell'; readonly seat: SeatId; readonly card: OfficialCardInstance; readonly targetId: string | null }
  | { readonly type: 'response'; readonly seat: SeatId; readonly trigger: ResponseTrigger; readonly targetId?: string; readonly originSeat?: SeatId }
  | { readonly type: 'after-attack'; readonly seat: SeatId; readonly attackerId: string; readonly targetId: string }
  | { readonly type: 'attack'; readonly seat: SeatId; readonly attackerId: string; readonly targetId: string }

type ChoiceFrame =
  | { readonly kind: 'discard-units-for-buff'; readonly seat: SeatId; readonly cards: readonly OfficialCardInstance[]; readonly min: number; readonly per: number }
  | { readonly kind: 'select-attack-buff'; readonly seat: SeatId; readonly cards: readonly OfficialUnit[]; readonly amount: number }
  | { readonly kind: 'place-unit-from-zone'; readonly seat: SeatId; readonly from: 'deck' | 'discard';
      readonly amount: number; readonly canPass: boolean; readonly cards: readonly OfficialCardInstance[] }
  | { readonly kind: 'sacrifice'; readonly seat: SeatId; readonly sourceId: string; readonly cards: readonly OfficialUnit[]; readonly definition: SacrificeDefinition }
  | { readonly kind: 'response'; readonly seat: SeatId; readonly trigger: ResponseTrigger; readonly targetId?: string; readonly originSeat?: SeatId;
      readonly cards: readonly OfficialCardInstance[] }
  | (ZoneMove & { readonly kind: 'zone-move'; readonly seat: SeatId; readonly cards: readonly OfficialCardInstance[]; readonly amount: number })
  | { readonly kind: 'ice-pulse'; readonly seat: SeatId; readonly cards: readonly OfficialCardInstance[] }
  | { readonly kind: 'ice'; readonly seat: SeatId; readonly cards: readonly OfficialCardInstance[] }
  | { readonly kind: 'discard-hand'; readonly seat: SeatId; readonly cards: readonly OfficialCardInstance[]; readonly amount: number }
  | { readonly kind: 'hand-cost'; readonly seat: SeatId; readonly cards: readonly OfficialCardInstance[]; readonly amount: number; readonly canPass: boolean; readonly sourceId: string; readonly targetId: string | null; readonly onSelect: readonly OfficialEffect[] }
  | { readonly kind: 'look-pick'; readonly seat: SeatId; readonly cards: readonly OfficialCardInstance[]; readonly viewedCount: number; readonly amount?: number; readonly canPass?: boolean }
  | { readonly kind: 'search-deck'; readonly seat: SeatId; readonly cards: readonly OfficialCardInstance[]; readonly amount: number; readonly canPass?: boolean }
  | { readonly kind: 'recover-discard'; readonly seat: SeatId; readonly cards: readonly OfficialCardInstance[]; readonly amount: number; readonly canPass?: boolean }

interface EffectFrame {
  queue: RuleTask[]
  deferredDeath: RuleTask[]
  cancelAttack: boolean
  cancelSpell?: boolean
  discardedBySource?: Record<string, OfficialCardInstance[]>
  killedBySource?: Record<string, string>
  choice: ChoiceFrame | null
}

export type { ChoiceFrame, RuleTask, ZoneMove }

export interface OfficialMatchState {
  readonly seatOrder: readonly [SeatId, SeatId]
  readonly seats: Record<SeatId, OfficialSeatState>
  turn: number
  finale: { readonly by: SeatId; readonly atTurn: number } | null
  battleMode: boolean
  effect: EffectFrame | null
}

export interface OfficialSeatSetup {
  readonly seatId: SeatId
  /** Stable IDs in draw order, before the initial shuffle. */
  readonly deck: readonly string[]
  readonly iceEnabled?: boolean
}

export function createOfficialSeatState(
  deck: readonly OfficialCardInstance[] = [],
  iceEnabled = false,
): OfficialSeatState {
  return {
    hp: 50,
    ap: 0,
    ownTurn: 0,
    fatigue: 0,
    coreShield: 0,
    temporaryHealth: 0,
    mulliganUsed: false,
    iceEnabled,
    fieldLock: null,
    selfAttackLock: false,
    usedCardIds: [],
    deck: [...deck],
    hand: [],
    board: [],
    discard: [],
    facedown: [],
    ice: [],
  }
}

export function createOfficialSnapshot(release: Release): CardPoolSnapshot {
  return {
    id: release.id,
    rulesVersion: release.rulesVersion,
    content: {
      cards: release.cards.map(({ id, name, kind, flagship, data }) => ({ id, name, kind, flagship, data })),
      presets: release.presets.map(({ id, name, entries }) => ({
        id, name, entries: entries.map(({ cardId, quantity }) => ({ cardId, quantity })),
      })),
    },
  }
}

export function officialCards(snapshot: CardPoolSnapshot): readonly Card[] {
  const content = snapshot.content
  if (!content || typeof content !== 'object' || Array.isArray(content) || !('cards' in content)
    || !Array.isArray(content.cards)) throw new TypeError('Invalid official card pool')
  return content.cards as unknown as readonly Card[]
}

export function officialCard(snapshot: CardPoolSnapshot, id: string): Card {
  const card = officialCards(snapshot).find((entry) => entry.id === id)
  if (!card) throw new TypeError('Unknown card in locked pool: ' + id)
  return card
}

export function officialCardData(card: Card): OfficialCardData {
  return card.data as OfficialCardData
}

export function opposingSeat(state: Readonly<OfficialMatchState>, seat: SeatId): SeatId {
  return state.seatOrder[0] === seat ? state.seatOrder[1] : state.seatOrder[0]
}

export function coreTargetId(seat: SeatId): string {
  return 'core:' + seat
}
