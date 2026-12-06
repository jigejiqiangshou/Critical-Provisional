import { applyOfficialAttackGrowth, applyOfficialEntryAuras, applyOfficialFengrui, hasOfficialAttackPierce,
  officialLifeDiffDeathDrawCap, officialLifeDiffTier, officialPassiveAttackBonus, removeOfficialAuras } from './official-passives'
import passiveSource from './official-passives.ts?raw'
import { activateDivine, advanceDivineRound, canActivateDivine, divineApAtStart, divineAttackBonus,
  divineGrantsEnteringRush, divineGrantsGuard, sacrificeTargets } from './official-divine'
import divineSource from './official-divine.ts?raw'
import { MatchCore } from './core'
import type { RandomState } from './core'
import { createEffectRuntime, effectChoiceNeedsAnswer } from './effects'
import type { EffectChoice, EffectContinuation, EffectDecisionEvent, EffectProgram } from './effects'
import {
  coreTargetId, createOfficialSeatState, officialCard, officialCardData, OFFICIAL_RULES_VERSION, opposingSeat,
} from './official-state'
import type {
  ChoiceFrame, OfficialCardInstance, OfficialEffect, OfficialMatchState, OfficialSeatSetup,
  OfficialSeatState, OfficialTrigger, OfficialUnit, RuleTask, ZoneMove,
} from './official-state'
import type { PlayerAction } from './player-protocol'
import type { CardPoolSnapshot, JsonValue, MatchOutcome, RuleContext, RuleResolution, Ruleset, SeatId } from './rules'
import rulesSource from './official-rules.ts?raw'
import stateSource from './official-state.ts?raw'
import effectSource from './effects.ts?raw'
import coreSource from './core.ts?raw'

interface VisibleRuleEvent {
  readonly type: 'rule-event'
  readonly privateTo: SeatId | null
  readonly name: string
  readonly data: JsonValue
}

export type OfficialRuleEvent = VisibleRuleEvent | EffectDecisionEvent
export type OfficialCore = MatchCore<OfficialMatchState, PlayerAction, EffectContinuation, OfficialRuleEvent>

type OfficialResolution = RuleResolution<OfficialMatchState, EffectContinuation, OfficialRuleEvent>

const capabilities = Object.freeze({
  activations: Object.freeze(['divine', 'sacrifice', 'board-passive'] as const),
  triggers: Object.freeze(['play', 'enter', 'death', 'skill', 'attack-core', 'attack-unit', 'enemy-enter', 'enemy-spell', 'enemy-targeted-spell', 'enemy-attacking', 'own-unit-died', 'after-attack', 'core-damaged', 'own-attack-settled'] as const satisfies readonly OfficialTrigger[]),
  effects: Object.freeze([
    'bonus-vs-shield', 'borrow-might', 'gathering-tide', 'discard-units-for-buff',
    'place-unit-from-zone', 'steal-unit', 'swap-deck-discard', 'draw-and-play-into-ice', 'damage-highest-enemy', 'grant-attack-pierce', 'register-draw-on-play',
    'move-zone-cards', 'ice-play-pulse', 'ice-buff-source', 'draw-per-ice', 'bounce-enemy-board', 'stow-dead-unit',
    'reflect-core-damage', 'prevent-core-damage', 'damage-core-per-discarded-unit',
    'damage-unit', 'draw', 'register-death-attack-bonus', 'ice-draw-pick', 'cancel-attack', 'cancel-spell',
    'draw-if-killed', 'draw-by-deck-total', 'draw-if-discarded-unit', 'buff-if-discarded-attribute', 'pierce-unit', 'dispel-unit',
    'heal-core', 'shield-core', 'destroy-unit', 'stun-unit', 'immunize-unit', 'bonus-core-attack', 'damage-all-enemies', 'pre-strike', 'shield-unit', 'shield-all-own', 'buff-unit', 'lock-field', 'lock-own-attacks', 'lock-next-ap', 'discard-hand', 'discard-all-hand', 'look-pick', 'search-deck', 'hand-cost', 'pay-life', 'recover-discard',
  ] as const satisfies readonly OfficialEffect['type'][]),
})

/** D04. Capabilities are read-only and tied to the executable rules version. */
export function getRuleCapabilities(version: string) {
  return version === OFFICIAL_RULES_VERSION ? capabilities : undefined
}

function visible(name: string, data: JsonValue, privateTo: SeatId | null = null): VisibleRuleEvent {
  return { type: 'rule-event', name, data, privateTo }
}

function shuffle<T>(items: T[], random: () => number): void {
  for (let index = items.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1))
    const item = items[index]
    items[index] = items[other]
    items[other] = item
  }
}

function draw(state: OfficialMatchState, seat: SeatId, amount: number, events: VisibleRuleEvent[]): void {
  const player = state.seats[seat]
  const ids: string[] = []
  for (let i = 0; i < amount; i++) {
    const card = player.deck.shift()
    if (card) {
      player.hand.push(card)
      ids.push(card.id)
    } else {
      player.fatigue++
      player.hp -= player.fatigue
      events.push(visible('fatigue', { seat, amount: player.fatigue, hp: player.hp }))
    }
  }
  if (ids.length) events.push(visible('draw', { seat, cardIds: ids }, seat))
}

function outcome(state: Readonly<OfficialMatchState>): MatchOutcome | undefined {
  const [first, second] = state.seatOrder
  const firstLost = state.seats[first].hp <= 0
  const secondLost = state.seats[second].hp <= 0
  if (!firstLost && !secondLost) return
  return { winner: firstLost ? (secondLost ? null : second) : first, reason: 'core-depleted' }
}

function active(
  state: OfficialMatchState, activeSeat: SeatId, events: readonly OfficialRuleEvent[] = [],
): OfficialResolution {
  const result = outcome(state)
  return result ? { kind: 'ended', state, events, outcome: result } : { kind: 'active', state, events, activeSeat }
}

function hasKeyword(snapshot: CardPoolSnapshot, card: OfficialCardInstance, english: string, legacy: string): boolean {
  const keywords = officialCardData(officialCard(snapshot, card.cardId)).keywords
  return keywords?.includes(english) === true || keywords?.includes(legacy) === true
}

function newUnit(snapshot: CardPoolSnapshot, card: OfficialCardInstance): OfficialUnit {
  const data = officialCardData(officialCard(snapshot, card.cardId))
  if (!Number.isSafeInteger(data.health) || data.health! <= 0) throw new TypeError('Unit health is required: ' + card.cardId)
  return {
    ...card, hp: data.health!, canAttack: hasKeyword(snapshot, card, 'rush', '突袭'), attacked: false,
    skillUsed: false, skillLock: false, attackBonus: 0, deathAttackBonus: 0,
    stealth: hasKeyword(snapshot, card, 'stealth', '隐匿'), stunned: false, shield: data.shield ?? 0,
  }
}

function cardDataOf(snapshot: CardPoolSnapshot) {
  return (card: OfficialCardInstance) => officialCardData(officialCard(snapshot, card.cardId))
}

function unitAttack(snapshot: CardPoolSnapshot, player: OfficialSeatState, unit: OfficialUnit): number {
  const data = cardDataOf(snapshot)(unit)
  return Math.max(0, (data.attack ?? 0) + unit.attackBonus + divineAttackBonus(player, data.attr) +
    officialPassiveAttackBonus(unit, player.board, cardDataOf(snapshot)))
}

function recordDeployment(snapshot: CardPoolSnapshot, player: OfficialSeatState, unit: OfficialUnit, evolution = false): void {
  if (!evolution) {
    player.deployedThisTurn = true
    player.charge = 0
    unit.attackBonus += (player.mightBuff ?? 0) + (player.tideBuff ?? 0)
  }
  applyOfficialEntryAuras(unit, player.board, cardDataOf(snapshot), evolution)
}

function startTurn(
  state: OfficialMatchState, snapshot: CardPoolSnapshot, seat: SeatId, events: VisibleRuleEvent[],
): void {
  const player = state.seats[seat]
  state.turn++
  player.ownTurn++
  player.ap = divineApAtStart(player, player.ownTurn <= 3 ? 0 : player.ownTurn <= 5 ? 1 : 2, player.locked === true)
  player.lockImmune = false
  if (player.locked) {
    player.locked = false
    player.lockImmune = true
    events.push(visible('ap-locked', { seat, ap: player.ap }))
  }
  player.lifeDiffDeathDrawUsed = 0
  player.deployedThisTurn = false
  player.tideConsumed = false
  player.mightBuff = 0
  player.tideBuff = 0
  player.killDraw = 0
  player.board.forEach(unit => {
    unit.fengruiBonus = 0
    unit.canAttack = true
    unit.immune = false
    unit.skillLock = false
    unit.deathAttackBonus = 0
    if (hasKeyword(snapshot, unit, 'shield', '护盾')) {
      unit.shield = officialCardData(officialCard(snapshot, unit.cardId)).shield ?? 0
    }
  })
  events.push(visible('turn-started', { seat, turn: state.turn, ap: player.ap }))
  draw(state, seat, 1, events)
}

export function createOfficialMatch(input: {
  readonly snapshot: CardPoolSnapshot
  readonly seats: readonly [OfficialSeatSetup, OfficialSeatSetup]
  readonly random: RandomState
}): Promise<OfficialCore> {
  const { snapshot, seats, random } = input
  const seatOrder = [seats[0].seatId, seats[1].seatId] as const
  if (!seatOrder[0] || !seatOrder[1] || seatOrder[0] === seatOrder[1]) {
    throw new TypeError('Two distinct seats are required')
  }
  return MatchCore.create({
    rules: officialRules, snapshot, random, activeSeat: seatOrder[0],
    initialize(nextRandom, lockedSnapshot): OfficialMatchState {
      const state: OfficialMatchState = {
        seatOrder,
        seats: Object.fromEntries(seats.map(({ seatId, deck, iceEnabled }) => {
          const cards = deck.map((cardId, index) => {
            officialCard(lockedSnapshot, cardId)
            return { id: seatId + ':card:' + (index + 1), cardId }
          })
          shuffle(cards, nextRandom)
          return [seatId, createOfficialSeatState(cards, iceEnabled)]
        })),
        battleMode: false,
        effect: null,
        finale: null,
        turn: 0,
      }
      draw(state, seatOrder[0], 3, [])
      draw(state, seatOrder[1], 4, [])
      startTurn(state, lockedSnapshot, seatOrder[0], [])
      return state
    },
  })
}

function unitLocation(state: Readonly<OfficialMatchState>, id: string) {
  for (const seat of state.seatOrder) {
    const index = state.seats[seat].board.findIndex(unit => unit.id === id)
    if (index >= 0) return { seat, index, unit: state.seats[seat].board[index] }
  }
}

function effectsFor(snapshot: CardPoolSnapshot, card: OfficialCardInstance, trigger: OfficialTrigger) {
  const registrations = officialCardData(officialCard(snapshot, card.cardId)).effects
  return registrations?.filter(item => item.trigger === trigger).flatMap(item => item.steps) ?? []
}

function effectTasks(
  snapshot: CardPoolSnapshot, seat: SeatId, card: OfficialCardInstance, trigger: OfficialTrigger, targetId: string | null,
  originSeat?: SeatId, response = false,
): RuleTask[] {
  const registrations = officialCardData(officialCard(snapshot, card.cardId)).effects ?? []
  return registrations.filter(item => item.trigger === trigger).flatMap(item => item.steps.map(effect => ({
    type: 'effect' as const, seat, sourceId: card.id, targetId: 'target' in effect && effect.target === 'source' ? card.id : targetId, effect, ...(response ? { response } : {}), ...(originSeat === undefined ? {} : { originSeat }), timing: item.timing ?? 'immediate',
  })))
}

function frame(state: OfficialMatchState) {
  if (!state.effect) throw new TypeError('No effect to settle')
  return state.effect
}

function selection(state: OfficialMatchState): ChoiceFrame {
  const choice = frame(state).choice
  if (!choice) throw new TypeError('No effect choice to settle')
  return choice
}

function destroyUnit(
  state: OfficialMatchState, snapshot: CardPoolSnapshot, targetId: string, events: VisibleRuleEvent[], sacrificed = false,
): void {
  const found = unitLocation(state, targetId)
  if (!found) return
  const { seat, index, unit } = found
  const player = state.seats[seat]
  player.board.splice(index, 1)
  removeOfficialAuras(unit, player.board, cardDataOf(snapshot))
  const card = { id: unit.id, cardId: unit.cardId }
  player.discard.push(card)
  events.push(visible(sacrificed ? 'unit-sacrificed' : 'unit-destroyed', { seat, card }))
  if (sacrificed) return
  const deathTasks = effectTasks(snapshot, seat, card, 'death', null)
  const immediate = deathTasks.filter(task => task.type !== 'effect' || task.timing !== 'after-action')
  const deferred = deathTasks.filter(task => task.type === 'effect' && task.timing === 'after-action')
  const survivors = player.board.flatMap(source => effectTasks(snapshot, seat, source, 'own-unit-died', unit.id))
  const ownDeathEvents = immediate.filter(task => task.type === 'effect' && task.effect.type === 'damage-highest-enemy')
  frame(state).queue.unshift(...immediate.filter(task => !ownDeathEvents.includes(task)), { type: 'life-diff-death-draw', seat },
    { type: 'death-bonuses', seat }, ...ownDeathEvents, ...survivors)
  frame(state).deferredDeath.push(...deferred)
}

function damageUnit(
  state: OfficialMatchState, snapshot: CardPoolSnapshot, targetId: string,
  amount: number, pierce: boolean, events: VisibleRuleEvent[],
): void {
  const found = unitLocation(state, targetId)
  if (!found) return
  const { seat, unit } = found
  if (unit.immune) return
  const absorbed = pierce ? 0 : Math.min(unit.shield, amount)
  unit.shield -= absorbed
  unit.hp -= amount - absorbed
  events.push(visible('unit-damaged', { seat, targetId, amount: amount - absorbed, hp: unit.hp }))
  if (unit.hp <= 0) destroyUnit(state, snapshot, targetId, events)
}

function damageCore(state: OfficialMatchState, seat: SeatId, amount: number, events: VisibleRuleEvent[], originSeat?: SeatId): void {
  const player = state.seats[seat]
  const buffered = Math.min(player.temporaryHealth, amount)
  const shielded = Math.min(player.coreShield, amount - buffered)
  player.temporaryHealth -= buffered
  player.coreShield -= shielded
  player.hp -= amount - buffered - shielded
  events.push(visible('core-damaged', { seat, amount: amount - buffered - shielded, hp: player.hp }))
  frame(state).queue.unshift({ type: 'response', seat, trigger: 'core-damaged',
    ...(originSeat === undefined ? {} : { originSeat }) })
}

function discardedUnitCount(snapshot: CardPoolSnapshot, player: OfficialSeatState): number {
  return player.discard.filter(card => officialCard(snapshot, card.cardId).kind === 'unit').length
}

function finishAttack(
  state: OfficialMatchState, snapshot: CardPoolSnapshot, task: Extract<RuleTask, { type: 'attack' }>,
  events: VisibleRuleEvent[],
): void {
  const { seat, attackerId, targetId } = task
  const player = state.seats[seat]
  const attacker = player.board.find(unit => unit.id === attackerId)
  if (!attacker) return
  if (!state.finale) player.ap--
  attacker.attacked = true
  attacker.stealth = false
  const cancelled = frame(state).cancelAttack
  events.push(visible('attack', { seat, attackerId, targetId, cancelled }))
  if (cancelled) return
  frame(state).queue.unshift({ type: 'after-attack', seat, attackerId, targetId })
  const attackerData = officialCardData(officialCard(snapshot, attacker.cardId))
  const power = unitAttack(snapshot, player, attacker)
  const bonus = targetId === coreTargetId(opposingSeat(state, seat))
    ? effectsFor(snapshot, attacker, 'attack-core').reduce((total, effect) =>
      total + (effect.type === 'bonus-core-attack' ? effect.amount : 0), 0)
    : 0
  const amount = power + bonus
  const opponent = opposingSeat(state, seat)
  if (targetId === coreTargetId(opponent)) {
    damageCore(state, opponent, amount, events, seat)
  } else {
    const attackEffects = effectsFor(snapshot, attacker, 'attack-unit')
    const target = unitLocation(state, targetId)?.unit
    const shieldBonus = target && target.shield > 0
      ? attackEffects.reduce((total, effect) => total + (effect.type === 'bonus-vs-shield' ? effect.amount : 0), 0)
      : 0
    for (const effect of attackEffects) {
      if (effect.type === 'pre-strike') damageUnit(state, snapshot, targetId, effect.amount, true, events)
    }
    damageUnit(state, snapshot, targetId, amount + shieldBonus,
      attacker.temporaryPierce === true || hasOfficialAttackPierce(attackerData) || hasKeyword(snapshot, attacker, 'pierce', '穿透'), events)
  }
  /* Unit removal by pre-strike makes the regular hit a no-op. */
}

function moveZoneCards(
  state: OfficialMatchState, seat: SeatId, move: ZoneMove, ids: readonly string[],
  random: () => number, events: VisibleRuleEvent[],
): void {
  const player = state.seats[seat]
  const source = player[move.from]
  const cards = ids.map(id => {
    const index = source.findIndex(card => card.id === id)
    if (index === -1) throw new TypeError('Confirmed moved card no longer occupies its source zone')
    return source.splice(index, 1)[0]
  })
  if (move.to === 'deck') {
    // The Baichuan rules shuffle the legacy storage order, whose draw end is the tail.
    player.deck.unshift(...cards.slice().reverse())
    if (move.shuffle) {
      player.deck.reverse()
      shuffle(player.deck, random)
      player.deck.reverse()
    }
  } else {
    player[move.to].push(...cards)
    if (move.shuffle) shuffle(player[move.to], random)
  }
  if (cards.length) {
    const hasPublicZone = move.from === 'discard' || move.from === 'ice' || move.to === 'discard' || move.to === 'ice'
    events.push(visible('cards-moved', { seat, from: move.from, to: move.to,
      cards: cards.map(card => ({ id: card.id, cardId: card.cardId })) }, hasPublicZone ? null : seat))
  }
}

function executeEffect(
  state: OfficialMatchState, snapshot: CardPoolSnapshot, random: () => number,
  task: Extract<RuleTask, { type: 'effect' }>, events: VisibleRuleEvent[],
): void {
  const { seat, sourceId, targetId, effect } = task
  const player = state.seats[seat]
  switch (effect.type) {
    case 'discard-units-for-buff':
      frame(state).choice = { kind: 'discard-units-for-buff', seat, min: effect.min, per: effect.per,
        cards: player.hand.filter(card => officialCard(snapshot, card.cardId).kind === 'unit') }
      break
    case 'borrow-might': {
      const foe = state.seats[opposingSeat(state, seat)]
      const amount = Math.floor(Math.max(0, ...foe.board.map(unit => unitAttack(snapshot, foe, unit))) / 2)
      player.mightBuff = amount
      player.killDraw = effect.draw
      if (!amount) draw(state, seat, 1, events)
      else for (const unit of player.board) unit.attackBonus += amount
      break
    }
    case 'gathering-tide': {
      const charge = Math.min(effect.cap, (player.charge ?? 0) + Number(!player.deployedThisTurn))
      player.tideBuff = charge * effect.per
      player.tideConsumed = true
      player.charge = 0
      if (!charge) draw(state, seat, 1, events)
      else for (const unit of player.board) unit.attackBonus += charge * effect.per
      break
    }
    case 'place-unit-from-zone':
      frame(state).choice = { kind: 'place-unit-from-zone', seat, from: effect.from, amount: effect.amount,
        canPass: effect.canPass, cards: player[effect.from].filter(card => officialCard(snapshot, card.cardId).kind === 'unit') }
      break
    case 'steal-unit': {
      const target = targetId === null ? undefined : unitLocation(state, targetId)
      if (!target || target.seat === seat) break
      state.seats[target.seat].board.splice(target.index, 1)
      target.unit.stolenFrom = target.seat
      target.unit.attacked = false
      target.unit.canAttack = true
      player.board.push(target.unit)
      events.push(visible('unit-control-changed', { seat, targetId, from: target.seat }))
      break
    }
    case 'draw-and-play-into-ice': {
      const next = player.deck[0]
      draw(state, seat, 1, events)
      if (!next) break
      player.hand.pop()
      if (effect.amount > 1) frame(state).queue.unshift({
        ...task, effect: { ...effect, amount: effect.amount - 1 },
      })
      if (!canPlayFromIce(state, snapshot, seat, next)) {
        player.discard.push(next)
        events.push(visible('ice-discarded', { seat, card: { ...next } }))
        break
      }
      const trigger = officialCard(snapshot, next.cardId).kind === 'unit' ? 'enter' : 'play'
      events.push(visible('ice-played', { seat, card: { ...next } }))
      frame(state).queue.unshift(...directPlayTasks(snapshot, seat, next, trigger, null),
        { type: 'stow-played-ice', seat, card: { ...next } })
      break
    }
    case 'swap-deck-discard': {
      const priorDeck = player.deck.slice().reverse()
      const newDeck = player.discard.slice()
      shuffle(newDeck, random)
      player.deck = newDeck.reverse()
      player.discard = priorDeck
      events.push(visible('deck-discard-swapped', { seat, deckCount: player.deck.length, discardCount: player.discard.length }))
      break
    }
    case 'damage-highest-enemy': {
      const foe = state.seats[opposingSeat(state, seat)]
      const attack = (unit: OfficialUnit) => unitAttack(snapshot, foe, unit)
      const target = [...foe.board].sort((a, b) => attack(b) - attack(a))[0]
      if (target) damageUnit(state, snapshot, target.id, effect.amount, false, events)
      break
    }
    case 'grant-attack-pierce':
      player.attackPierceAttr = effect.attr
      break
    case 'register-draw-on-play':
      player.chainDraw = true
      break
    case 'reflect-core-damage':
      if (task.originSeat !== undefined) damageCore(state, task.originSeat, effect.amount, events)
      break
    case 'prevent-core-damage':
      // The legacy callback is absent after damage and mitigation have settled.
      break
    case 'damage-core-per-discarded-unit': {
      const amount = discardedUnitCount(snapshot, player)
      if (amount) damageCore(state, opposingSeat(state, seat), amount, events, seat)
      break
    }
    case 'move-zone-cards': {
      const eligible = player[effect.from].filter(card => !effect.nonAce || officialCard(snapshot, card.cardId).kind !== 'ace')
      const amount = effect.amount === 'all' ? eligible.length : effect.amount
      if (effect.choose) {
        if (eligible.length < amount && effect.requiredForFollowingSteps) {
          frame(state).queue = frame(state).queue.filter(task => task.type !== 'effect' || task.sourceId !== sourceId)
        } else if (eligible.length > 0) {
          frame(state).choice = { kind: 'zone-move', seat, cards: eligible, amount, from: effect.from,
            to: effect.to, shuffle: effect.shuffle === true }
        }
      } else {
        const cards = effect.from === 'ice' ? eligible.slice().reverse() : eligible
        moveZoneCards(state, seat, effect, cards.slice(0, amount).map(card => card.id), random, events)
      }
      break
    }
    case 'ice-play-pulse': {
      const cards = player.ice.filter(card => {
        const kind = officialCard(snapshot, card.cardId).kind
        return kind === 'spell' || kind === 'trap'
      })
      frame(state).choice = { kind: 'ice-pulse', seat, cards }
      break
    }
    case 'ice-buff-source': {
      const unit = player.board.find(card => card.id === sourceId)
      const tiers = Math.floor(player.ice.length / effect.per)
      if (unit && tiers) {
        const attack = effect.attack * tiers
        const health = effect.health * tiers
        unit.attackBonus += attack
        unit.hp += health
        unit.healthBonus = (unit.healthBonus ?? 0) + health
        events.push(visible('unit-buffed', { seat, targetId: unit.id, attack, health, rush: false }))
      }
      break
    }
    case 'draw-per-ice':
      draw(state, seat, Math.min(effect.cap, Math.floor(player.ice.length / effect.per)), events)
      break
    case 'bounce-enemy-board': {
      const opponent = opposingSeat(state, seat)
      const side = state.seats[opponent]
      const cards = side.board.splice(0).map(unit => ({ id: unit.id, cardId: unit.cardId }))
      side.hand.push(...cards)
      if (cards.length) events.push(visible('board-bounced', { seat: opponent, cards }))
      break
    }
    case 'stow-dead-unit':
      if (targetId !== null && player.discard.some(card => card.id === targetId))
        moveZoneCards(state, seat, { from: 'discard', to: 'ice' }, [targetId], random, events)
      draw(state, seat, effect.draw, events)
      break
    case 'draw-if-killed':
      if ((!effect.requiresEffectQueue || !task.response) && frame(state).killedBySource?.[sourceId] === targetId) draw(state, seat, effect.amount, events)
      break
    case 'draw-by-deck-total': {
      const total = state.seatOrder.reduce((sum, id) => sum + state.seats[id].deck.length, 0)
      draw(state, seat, Math.max(1, Math.min(effect.cap, 1 + Math.floor((effect.base - total) / effect.divisor))), events)
      break
    }
    case 'draw-if-discarded-unit':
      if (frame(state).discardedBySource?.[sourceId]?.some(card => officialCard(snapshot, card.cardId).kind === 'unit'))
        draw(state, seat, effect.amount, events)
      break
    case 'buff-if-discarded-attribute': {
      const attr = (card: OfficialCardInstance) => officialCardData(officialCard(snapshot, card.cardId)).attr
      if (frame(state).discardedBySource?.[sourceId]?.some(card => attr(card) === effect.attr)) {
        for (const unit of player.board.filter(unit => attr(unit) === effect.attr)) {
          unit.attackBonus += effect.amount
          events.push(visible('unit-buffed', { seat, targetId: unit.id, attack: effect.amount, health: 0, rush: false }))
        }
      }
      break
    }
    case 'pierce-unit':
    case 'dispel-unit': {
      const target = targetId === null ? undefined : unitLocation(state, targetId)
      if (!target) break
      if (effect.type === 'pierce-unit') {
        target.unit.temporaryPierce = true
        events.push(visible('unit-gained-pierce', { seat: target.seat, targetId }))
      } else {
        target.unit.shield = 0
        target.unit.attackBonus = 0
        target.unit.healthBonus = 0
        target.unit.temporaryPierce = false
        events.push(visible('unit-dispelled', { seat: target.seat, targetId }))
      }
      break
    }
    case 'immunize-unit': {
      const target = targetId === null ? undefined : unitLocation(state, targetId)
      if (target) {
        target.unit.immune = true
        events.push(visible('unit-immunized', { seat: target.seat, targetId }))
      }
      break
    }
    case 'stun-unit': {
      const target = targetId === null ? undefined : unitLocation(state, targetId)
      if (target) {
        target.unit.stunned = true
        events.push(visible('unit-stunned', { seat: target.seat, targetId }))
      }
      break
    }
    case 'damage-unit': {
      const target = targetId === null ? undefined : unitLocation(state, targetId)
      if (target && (!effect.requiresShield || target.unit.shield > 0)) {
        damageUnit(state, snapshot, target.unit.id, effect.amount, effect.pierce === true, events)
        if (target.unit.hp <= 0) (frame(state).killedBySource ??= {})[sourceId] = target.unit.id
      }
      break
    }
    case 'damage-all-enemies': {
      const targets = state.seats[opposingSeat(state, seat)].board.map(unit => unit.id)
      frame(state).queue.unshift(...targets.map(target => ({
        type: 'effect' as const, seat, sourceId, targetId: target,
        effect: { type: 'damage-unit' as const, amount: effect.amount, target: 'enemy' as const, pierce: effect.pierce },
      })))
      break
    }
    case 'recover-discard': {
      const cards = player.discard.filter(card => !effect.kind || officialCard(snapshot, card.cardId).kind === effect.kind)
      frame(state).choice = { kind: 'recover-discard', seat, cards, amount: effect.amount, canPass: effect.canPass === true }
      break
    }
    case 'search-deck': {
      const cards = player.deck.filter(card => {
        const candidate = officialCard(snapshot, card.cardId)
        const data = officialCardData(candidate)
        return candidate.kind !== 'ace' && (!effect.kind || candidate.kind === effect.kind) &&
          (!effect.attr || data.attr === effect.attr) && (!effect.names || effect.names.includes(candidate.name)) &&
          (effect.evoStage === undefined || data.evoStage === effect.evoStage) &&
          (effect.evoStageMin === undefined || (data.evoStage ?? -1) >= effect.evoStageMin) &&
          (effect.attackMin === undefined || (candidate.kind === 'unit' && (data.attack ?? -1) >= effect.attackMin)) &&
          (effect.healthMin === undefined || (candidate.kind === 'unit' && (data.health ?? -1) >= effect.healthMin)) &&
          (!effect.keyword || data.keywords?.includes(effect.keyword))
      })
      const tier = effect.noTier ? 0 : officialLifeDiffTier(player.board, player.hp, state.seats[opposingSeat(state, seat)].hp, cardDataOf(snapshot))
      frame(state).choice = { kind: 'search-deck', seat, cards, amount: effect.amount + tier, canPass: effect.canPass === true }
      break
    }
    case 'look-pick': {
      const viewed = player.deck.slice(0, effect.top)
      const candidates = viewed.filter(card => {
        const data = officialCard(snapshot, card.cardId)
        return (!effect.kind || data.kind === effect.kind) && (!effect.attr || officialCardData(data).attr === effect.attr)
      })
      events.push(visible('cards-looked', { seat, cards: viewed.map(card => ({ id: card.id, cardId: card.cardId })) }, seat))
      const tier = officialLifeDiffTier(player.board, player.hp, state.seats[opposingSeat(state, seat)].hp, cardDataOf(snapshot))
      frame(state).choice = { kind: 'look-pick', seat, cards: candidates, amount: 1 + tier, viewedCount: viewed.length, canPass: effect.canPass === true }
      break
    }
    case 'pay-life': {
      const amount = effect.amount === 'half' ? Math.min(player.hp - 1, Math.max(1, Math.floor(player.hp / 2))) : effect.amount
      if (amount < 0 || player.hp <= amount) throw new TypeError('Life cost is not payable')
      player.hp -= amount
      events.push(visible('life-paid', { seat, amount, hp: player.hp }))
      break
    }
    case 'hand-cost':
      frame(state).choice = { kind: 'hand-cost', seat, sourceId, targetId, cards: [...player.hand], amount: effect.amount,
        canPass: effect.canPass, onSelect: effect.onSelect }
      break
    case 'discard-all-hand':
      for (const card of player.hand.splice(0)) {
        player.discard.push(card)
        events.push(visible('hand-discarded', { seat, card: { id: card.id, cardId: card.cardId } }))
      }
      break
    case 'discard-hand':
      frame(state).choice = { kind: 'discard-hand', seat, cards: [...player.hand], amount: effect.amount }
      break
    case 'lock-field':
      player.fieldLock = effect.attr
      events.push(visible('field-locked', { seat, attr: effect.attr }))
      break
    case 'lock-next-ap': {
      const opponent = opposingSeat(state, seat)
      if (!state.seats[opponent].lockImmune) {
        state.seats[opponent].locked = true
        events.push(visible('next-ap-locked', { seat: opponent }))
      }
      break
    }
    case 'lock-own-attacks':
      player.selfAttackLock = true
      events.push(visible('own-attacks-locked', { seat }))
      break
    case 'buff-unit': {
      const target = targetId === null ? undefined : unitLocation(state, targetId)
      if (target) {
        target.unit.attackBonus += effect.attack
        target.unit.hp += effect.health
        target.unit.healthBonus = (target.unit.healthBonus ?? 0) + effect.health
        if (effect.rush) target.unit.canAttack = true
        events.push(visible('unit-buffed', { seat: target.seat, targetId, attack: effect.attack, health: effect.health, rush: effect.rush === true }))
      }
      break
    }
    case 'shield-unit': {
      const target = targetId === null ? undefined : unitLocation(state, targetId)
      if (target) {
        target.unit.shield += effect.amount
        events.push(visible('unit-shielded', { seat: target.seat, targetId, amount: effect.amount, shield: target.unit.shield }))
      }
      break
    }
    case 'shield-all-own':
      for (const unit of player.board) {
        if (effect.excludeSource && unit.id === sourceId) continue
        unit.shield += effect.amount
        events.push(visible('unit-shielded', { seat, targetId: unit.id, amount: effect.amount, shield: unit.shield }))
      }
      break
    case 'destroy-unit':
      if (targetId !== null) destroyUnit(state, snapshot, targetId, events)
      break
    case 'draw':
      draw(state, seat, effect.amount, events)
      break
    case 'heal-core': {
      const healed = Math.max(0, Math.min(50, player.hp + effect.amount) - player.hp)
      player.hp += healed
      if (healed) events.push(visible('core-healed', { seat, amount: healed, hp: player.hp }))
      break
    }
    case 'shield-core':
      player.coreShield += effect.amount
      events.push(visible('core-shielded', { seat, amount: effect.amount, shield: player.coreShield }))
      break
    case 'register-death-attack-bonus': {
      const unit = player.board.find(item => item.id === sourceId)
      if (unit) unit.deathAttackBonus = effect.amount
      break
    }
    case 'ice-draw-pick': {
      shuffle(player.ice, random)
      const cards = player.ice.splice(Math.max(0, player.ice.length - effect.amount))
      frame(state).choice = { kind: 'ice', seat, cards }
      break
    }
    case 'cancel-spell':
      frame(state).cancelSpell = true
      break
    case 'cancel-attack':
      frame(state).cancelAttack = true
      break
    default:
      throw new TypeError('Unknown effect in locked card pool')
  }
}

function performTask(context: RuleContext<OfficialMatchState>) {
  const { snapshot, random } = context
  const state = structuredClone(context.state)
  const task = frame(state).queue.shift()
  const events: VisibleRuleEvent[] = []
  if (!task) return { state, events }
  const player = state.seats[task.seat]
  switch (task.type) {
    case 'draw-on-play':
      if (player.chainDraw) draw(state, task.seat, 1, events)
      break
    case 'sacrifice': {
      const { seat, sourceId, definition } = task
      if (definition.target) {
        const cards = sacrificeTargets(player, definition, card => officialCardData(officialCard(snapshot, card.cardId)).attr)
        frame(state).choice = { kind: 'sacrifice', seat, sourceId, definition, cards }
      } else {
        destroyUnit(state, snapshot, sourceId, events, true)
        frame(state).queue.push(...definition.steps.map(effect => ({
          type: 'effect' as const, seat, sourceId, targetId: null, effect,
        })))
      }
      break
    }
    case 'finish-sacrifice':
      destroyUnit(state, snapshot, task.sourceId, events, true)
      break
    case 'effect':
      executeEffect(state, snapshot, random, task, events)
      break
    case 'stow-played-ice':
      player.ice.push(task.card)
      events.push(visible('ice-stowed', { seat: task.seat, card: { ...task.card } }))
      break
    case 'discard-played-ice':
      player.discard.push(task.card)
      events.push(visible('ice-discarded', { seat: task.seat, card: { id: task.card.id, cardId: task.card.cardId } }))
      break
    case 'life-diff-death-draw': {
      const cap = officialLifeDiffDeathDrawCap(player.board, player.hp, state.seats[opposingSeat(state, task.seat)].hp, cardDataOf(snapshot))
      const used = player.lifeDiffDeathDrawUsed ?? 0
      if (used < cap) {
        player.lifeDiffDeathDrawUsed = used + 1
        draw(state, task.seat, 1, events)
      }
      break
    }
    case 'death-bonuses':
      for (const unit of player.board) {
        if (!unit.deathAttackBonus) continue
        unit.attackBonus += unit.deathAttackBonus
        events.push(visible('death-attack-bonus', { seat: task.seat, unitId: unit.id, amount: unit.deathAttackBonus }))
      }
      break
    case 'spell':
      player.discard.push(task.card)
      if (frame(state).cancelSpell) events.push(visible('spell-cancelled', { seat: task.seat, cardId: task.card.id }))
      else frame(state).queue.unshift({ type: 'draw-on-play', seat: task.seat }, ...effectTasks(snapshot, task.seat, task.card, 'play', task.targetId)
        .filter(step => step.type !== 'effect' || (step.effect.type !== 'lock-field' && step.effect.type !== 'lock-own-attacks')))
      break
    case 'response': {
      if ((task.trigger === 'enemy-targeted-spell' && frame(state).cancelSpell) ||
          (task.trigger === 'enemy-attacking' && frame(state).cancelAttack)) break
      const matching = player.facedown.filter(card => effectsFor(snapshot, card, task.trigger).length > 0)
      const cards = task.trigger === 'own-attack-settled'
        ? (discardedUnitCount(snapshot, player) > 0 ? matching.slice(0, 1) : [])
        : matching
      if (cards.length) frame(state).choice = { kind: 'response', seat: task.seat, trigger: task.trigger,
        ...(task.targetId === undefined ? {} : { targetId: task.targetId }),
        ...(task.originSeat === undefined ? {} : { originSeat: task.originSeat }), cards }
      break
    }
    case 'after-attack': {
      if (outcome(state)) break
      const attacker = player.board.find(unit => unit.id === task.attackerId)
      if (player.killDraw && task.targetId !== coreTargetId(opposingSeat(state, task.seat)) &&
        !unitLocation(state, task.targetId)) draw(state, task.seat, player.killDraw, events)
      applyOfficialAttackGrowth(player.board, cardDataOf(snapshot))
      if (attacker) applyOfficialFengrui(attacker, unitAttack(snapshot, player, attacker), cardDataOf(snapshot)(attacker))
      const tasks = attacker ? effectTasks(snapshot, task.seat, attacker, 'after-attack', attacker.id) : []
      frame(state).queue.unshift(...tasks, { type: 'response', seat: task.seat, trigger: 'own-attack-settled' })
      break
    }
    case 'resume-choice': {
      if (outcome(state)) break
      const choice = task.choice
      const fromDeck = choice.kind === 'look-pick' || choice.kind === 'search-deck' ||
        (choice.kind === 'place-unit-from-zone' && choice.from === 'deck')
      frame(state).choice = fromDeck
        ? { ...choice, cards: choice.cards.filter(card => player.deck.some(item => item.id === card.id)) }
        : choice
      break
    }
    case 'attack':
      finishAttack(state, snapshot, task, events)
      break
  }
  return { state, events }
}

function summonAllowed(state: OfficialMatchState, snapshot: CardPoolSnapshot, seat: SeatId, card: OfficialCardInstance) {
  const player = state.seats[seat]
  const condition = officialCardData(officialCard(snapshot, card.cardId)).summonCondition
  if (!condition) return true
  switch (condition.type) {
    case 'ownUnits':
      return player.board.filter(unit => officialCardData(officialCard(snapshot, unit.cardId)).attr === condition.attr).length >= condition.n
    case 'ownUnitName':
      return player.board.filter(unit => officialCard(snapshot, unit.cardId).name === condition.name).length >= (condition.n ?? 1)
    case 'ownGrave':
      return player.discard.length >= condition.n
    case 'coreHpAtMost':
      return player.hp <= condition.n
    case 'noOtherOwnUnits':
      return player.board.length === 0
    case 'lifeBehind':
      return player.hp < state.seats[opposingSeat(state, seat)].hp
  }
}

function boardFull(player: OfficialSeatState) {
  return player.board.length >= (player.iceEnabled ? 4 : 5)
}

function canPlayFromIce(state: OfficialMatchState, snapshot: CardPoolSnapshot, seat: SeatId, candidate: OfficialCardInstance): boolean {
  const card = officialCard(snapshot, candidate.cardId)
  return card.kind !== 'ace' && (card.kind !== 'unit' ||
    !boardFull(state.seats[seat]) && !officialCardData(card).evolveFrom?.length && summonAllowed(state, snapshot, seat, candidate))
}

function directPlayTasks(
  snapshot: CardPoolSnapshot, seat: SeatId, card: OfficialCardInstance, trigger: 'enter' | 'play', targetId: string | null,
): RuleTask[] {
  function directSteps(steps: readonly OfficialEffect[]): OfficialEffect[] {
    return steps.flatMap(effect => {
      switch (effect.type) {
        case 'hand-cost': return directSteps(effect.onSelect)
        case 'damage-unit':
        case 'draw':
        case 'ice-draw-pick':
        case 'draw-per-ice':
        case 'ice-play-pulse':
        case 'draw-and-play-into-ice':
        case 'heal-core':
        case 'shield-core':
        case 'stun-unit':
        case 'shield-unit':
        case 'immunize-unit':
        case 'buff-unit':
        case 'pierce-unit':
        case 'dispel-unit':
        case 'shield-all-own':
        case 'lock-next-ap':
        case 'pay-life':
        case 'destroy-unit':
          return [effect]
        case 'move-zone-cards':
          return [{ ...effect, choose: false }]
        case 'damage-all-enemies':
          return effect.pierce ? [] : [effect]
        default:
          return []
      }
    })
  }
  return directSteps(effectsFor(snapshot, card, trigger)).map(effect => ({ type: 'effect', seat,
    sourceId: card.id, targetId, effect }))
}

function applyChoice(context: RuleContext<OfficialMatchState>, chosenIds: readonly string[]) {
  const state = structuredClone(context.state)
  const { snapshot } = context
  const choice = selection(state)
  const picked = choice.cards.find(card => card.id === chosenIds[0])
  if (!picked) throw new TypeError('Confirmed effect choice is missing a candidate')
  const { seat } = choice
  const player = state.seats[seat]
  const events: VisibleRuleEvent[] = []
  frame(state).choice = null

  if (choice.kind === 'discard-units-for-buff') {
    for (const id of chosenIds) {
      const index = player.hand.findIndex(card => card.id === id)
      if (index < 0) throw new TypeError('Confirmed discard is no longer in hand')
      const [card] = player.hand.splice(index, 1)
      player.discard.push(card)
      events.push(visible('hand-discarded', { seat, card: { ...card } }))
    }
    frame(state).choice = { kind: 'select-attack-buff', seat, cards: [...player.board], amount: chosenIds.length * choice.per }
    return { state, events }
  }

  if (choice.kind === 'select-attack-buff') {
    const target = player.board.find(unit => unit.id === picked.id)
    if (!target) throw new TypeError('Confirmed attack buff target is no longer in play')
    target.attackBonus += choice.amount
    events.push(visible('unit-buffed', { seat, targetId: target.id, attack: choice.amount, health: 0, rush: false }))
    return { state, events }
  }

  if (choice.kind === 'sacrifice') {
    const targetId = chosenIds[0]
    frame(state).queue.unshift(...choice.definition.steps.map(effect => ({
      type: 'effect' as const, seat, sourceId: choice.sourceId, targetId, effect,
    })), { type: 'finish-sacrifice', seat, sourceId: choice.sourceId })
    return { state, events }
  }

  if (choice.kind === 'place-unit-from-zone') {
    for (const id of chosenIds) {
      const index = player[choice.from].findIndex(card => card.id === id)
      if (index < 0) throw new TypeError('Confirmed unit is no longer in source zone')
      const [card] = player[choice.from].splice(index, 1)
      if (player.board.length >= 5) {
        if (choice.from === 'deck') player.deck.unshift(card)
        else player.discard.push(card)
        continue
      }
      const unit = newUnit(snapshot, card)
      unit.canAttack = true
      player.board.push(unit)
      recordDeployment(snapshot, player, unit)
      events.push(visible('unit-placed', { seat, from: choice.from, card: { ...card } }))
    }
    return { state, events }
  }

  if (choice.kind === 'zone-move') {
    moveZoneCards(state, seat, choice, chosenIds, context.random, events)
    return { state, events }
  }

  if (choice.kind === 'ice-pulse') {
    const index = player.ice.findIndex(card => card.id === picked.id)
    if (index < 0) throw new TypeError('Confirmed pulse is no longer in ice')
    player.ice.splice(index, 1)
    events.push(visible('ice-played', { seat, card: { id: picked.id, cardId: picked.cardId } }))
    frame(state).queue.unshift(...directPlayTasks(snapshot, seat, picked, 'play', null),
      { type: 'discard-played-ice', seat, card: picked })
    return { state, events }
  }

  if (choice.kind === 'recover-discard') {
    const cards: { id: string; cardId: string }[] = []
    for (const chosenId of chosenIds) {
      const index = player.discard.findIndex(card => card.id === chosenId)
      if (index < 0) throw new TypeError('Confirmed recovered card is missing from discard')
      const [card] = player.discard.splice(index, 1)
      player.hand.push(card)
      cards.push({ id: card.id, cardId: card.cardId })
    }
    events.push(visible('cards-recovered', { seat, cards }))
    return { state, events }
  }

  if (choice.kind === 'search-deck') {
    const cards: { id: string; cardId: string }[] = []
    for (const chosenId of chosenIds) {
      const index = player.deck.findIndex(card => card.id === chosenId)
      if (index < 0) throw new TypeError('Confirmed searched card is missing from deck')
      const [card] = player.deck.splice(index, 1)
      player.hand.push(card)
      cards.push({ id: card.id, cardId: card.cardId })
    }
    events.push(visible('cards-searched', { seat, cards }, seat))
    return { state, events }
  }

  if (choice.kind === 'look-pick') {
    for (const id of chosenIds) {
      const index = player.deck.findIndex(card => card.id === id)
      if (index < 0) throw new TypeError('Confirmed looked card is missing from deck')
      player.hand.push(...player.deck.splice(index, 1))
    }
    if (choice.viewedCount > 1) shuffle(player.deck, context.random)
    for (const card of choice.cards.filter(card => chosenIds.includes(card.id)))
      events.push(visible('look-picked', { seat, card: { id: card.id, cardId: card.cardId } }, seat))
    return { state, events }
  }

  if (choice.kind === 'discard-hand' || choice.kind === 'hand-cost') {
    const discarded: OfficialCardInstance[] = []
    for (const chosenId of chosenIds) {
      const index = player.hand.findIndex(card => card.id === chosenId)
      if (index < 0) throw new TypeError('Confirmed discard is no longer in hand')
      const [card] = player.hand.splice(index, 1)
      player.discard.push(card)
      discarded.push(card)
      events.push(visible('hand-discarded', { seat, card: { id: card.id, cardId: card.cardId } }))
    }
    if (choice.kind === 'hand-cost') {
      const current = frame(state)
      current.discardedBySource ??= {}
      current.discardedBySource[choice.sourceId] = discarded
      current.queue.unshift(...choice.onSelect.map(effect => ({
        type: 'effect' as const, seat, sourceId: choice.sourceId, targetId: choice.targetId, effect,
      })))
    }
    return { state, events }
  }

  if (choice.kind === 'response') {
    const index = player.facedown.findIndex(card => card.id === picked.id)
    player.facedown.splice(index, 1)
    player.discard.push(picked)
    events.push(visible('response-revealed', { seat, card: { id: picked.id, cardId: picked.cardId } }))
    frame(state).queue.unshift(...effectTasks(snapshot, seat, picked, choice.trigger, choice.targetId ?? null, choice.originSeat, true))
    return { state, events }
  }

  const unselected = choice.cards.filter(card => card.id !== picked.id)
  player.discard.push(...unselected)
  const visibleDiscard = [...unselected].sort((left, right) => left.id < right.id ? -1 : Number(left.id > right.id))
  for (const card of visibleDiscard) {
    events.push(visible('ice-discarded', { seat, card: { id: card.id, cardId: card.cardId } }))
  }
  const card = officialCard(snapshot, picked.cardId)
  const data = officialCardData(card)
  if (card.kind === 'ace' || (card.kind === 'unit' &&
    (data.evolveFrom?.length || boardFull(player) || !summonAllowed(state, snapshot, seat, picked)))) {
    player.ice.push(picked)
    events.push(visible('ice-returned', { seat, card: { id: picked.id, cardId: picked.cardId } }))
  } else {
    const trigger = card.kind === 'unit' ? 'enter' : 'play'
    if (card.kind === 'unit') {
      const unit = newUnit(snapshot, picked)
      unit.canAttack = divineGrantsEnteringRush(player)
      player.board.push(unit)
      recordDeployment(snapshot, player, unit)
    }
    events.push(visible('ice-played', { seat, card: { id: picked.id, cardId: picked.cardId } }))
    frame(state).queue.unshift(...directPlayTasks(snapshot, seat, picked, trigger, card.kind === 'unit' ? picked.id : null),
      ...(card.kind === 'unit' ? [] : [{ type: 'discard-played-ice' as const, seat, card: picked }]))
  }
  return { state, events }
}

function officialChoices(current: ChoiceFrame, snapshot: CardPoolSnapshot): EffectChoice {
  return {
    owner: current.seat,
    candidates: current.cards.map(({ id, cardId }) => ({
      id, payload: { cardId, name: officialCard(snapshot, cardId).name },
    })),
    count: current.kind === 'discard-units-for-buff' ? current.min : current.kind === 'look-pick' ? current.amount ?? 1 : current.kind === 'discard-hand' || current.kind === 'hand-cost' || current.kind === 'search-deck' || current.kind === 'recover-discard' || current.kind === 'place-unit-from-zone' || current.kind === 'zone-move' ? current.amount : 1,
    ...(current.kind === 'discard-units-for-buff' ? { maxCount: Math.max(current.min, current.cards.length) } : {}),
    mode: current.kind === 'hand-cost' || current.kind === 'discard-units-for-buff' ? 'condition' : 'result',
    ordered: false,
    canPass: current.kind === 'response' || current.kind === 'sacrifice' || ('canPass' in current && current.canPass === true),
    visibility: current.kind === 'discard-units-for-buff' || current.kind === 'response' || current.kind === 'discard-hand' || current.kind === 'hand-cost' || current.kind === 'look-pick' || current.kind === 'search-deck' || (current.kind === 'place-unit-from-zone' && current.from === 'deck') || (current.kind === 'zone-move' && current.from === 'hand') ? 'owner' : 'public',
  }
}

function runsBeforeAnswer(task: RuleTask, state: Readonly<OfficialMatchState>): boolean {
  return (task.type === 'response' && task.trigger === 'enemy-enter') ||
    (task.type === 'draw-on-play' && state.seats[task.seat].chainDraw === true)
}

const settlement: EffectProgram<OfficialMatchState, VisibleRuleEvent> = {
  entry: 'dispatch',
  steps: {
    dispatch: {
      kind: 'branch',
      next: ({ state, snapshot }) => {
        const current = state.effect
        if (current?.choice) {
          if (current.choice.kind !== 'response' && current.queue.some(task => runsBeforeAnswer(task, state)) &&
            effectChoiceNeedsAnswer(officialChoices(current.choice, snapshot))) return 'yield-choice'
          return 'choice'
        }
        if (state.effect?.queue.length) return 'task'
        return state.effect?.deferredDeath.length && !outcome(state) ? 'flush-deferred' : 'clear'
      },
    },
    'yield-choice': {
      kind: 'apply',
      apply: ({ state }) => {
        const next = structuredClone(state)
        const current = frame(next)
        const choice = selection(next)
        const preceding = current.queue.filter(task => runsBeforeAnswer(task, next))
        current.queue = [...preceding, { type: 'resume-choice', seat: choice.seat, choice },
          ...current.queue.filter(task => !runsBeforeAnswer(task, next))]
        current.choice = null
        return { state: next }
      },
      next: 'dispatch',
    },
    task: { kind: 'apply', apply: performTask, next: 'dispatch' },
    'flush-deferred': {
      kind: 'apply',
      apply: ({ state }) => {
        const next = structuredClone(state)
        const current = frame(next)
        current.queue.push(...current.deferredDeath)
        current.deferredDeath = []
        return { state: next }
      },
      next: 'dispatch',
    },
    choice: {
      kind: 'choose',
      choices: ({ state, snapshot }) => officialChoices(selection(state), snapshot),
      apply: (context, answer) => applyChoice(context, answer.candidateIds),
      next: 'dispatch',
      pass: 'clear-choice',
      unavailable: 'clear-choice',
      empty: 'clear-choice',
    },
    'clear-choice': {
      kind: 'apply',
      apply: ({ state }) => {
        const next = structuredClone(state)
        frame(next).choice = null
        return { state: next }
      },
      next: 'dispatch',
    },
    clear: { kind: 'apply', apply: ({ state }) => ({ state: { ...state, effect: null } }) },
  },
}

const effects = createEffectRuntime({ settlement })

function resolveEffects(
  context: RuleContext<OfficialMatchState>, state: OfficialMatchState, queue: RuleTask[],
  events: readonly VisibleRuleEvent[], activeSeat = context.seat,
): OfficialResolution {
  state.effect = { queue, deferredDeath: [], cancelAttack: false, choice: null }
  const result = effects.start({ ...context, state }, 'settlement', activeSeat)
  if (result.kind === 'rejected') return result
  const allEvents = [...events, ...result.events]
  if (result.kind === 'active') return active(result.state, result.activeSeat, allEvents)
  return { ...result, events: allEvents }
}

function reject(reason: string): OfficialResolution {
  return { kind: 'rejected', reason }
}

function validEffectTarget(
  state: OfficialMatchState, snapshot: CardPoolSnapshot, seat: SeatId, card: OfficialCardInstance,
  trigger: OfficialTrigger, targets: readonly string[],
): boolean {
  function flatten(effects: readonly OfficialEffect[]): OfficialEffect[] {
    return effects.flatMap(effect => effect.type === 'hand-cost' ? [effect, ...flatten(effect.onSelect)] : [effect])
  }
  const steps = flatten(effectsFor(snapshot, card, trigger)).filter(effect => {
    if (!('target' in effect) || effect.target === 'source') return false
    return effect.type !== 'stun-unit' || effect.requiresTarget !== false
  })
  if (!steps.length) return targets.length === 0
  if (targets.length !== 1) return false
  const target = unitLocation(state, targets[0])
  return !!target && steps.every(effect =>
    'target' in effect && (effect.target === 'any' || (effect.target === 'own' ? target.seat === seat : target.seat !== seat)) &&
    (effect.type !== 'buff-unit' || !effect.attr || officialCardData(officialCard(snapshot, target.unit.cardId)).attr === effect.attr))
}

function play(
  context: RuleContext<OfficialMatchState>, state: OfficialMatchState,
  action: Extract<PlayerAction, { readonly cardId: string }>,
): OfficialResolution {
  if (state.battleMode) return reject('hand-locked')
  const { snapshot, seat } = context
  const player = state.seats[seat]
  const index = player.hand.findIndex(card => card.id === action.cardId)
  const instance = player.hand[index]
  if (!instance) return reject('card-not-in-hand')
  const card = officialCard(snapshot, instance.cardId)
  const data = officialCardData(card)
  if (card.kind !== 'unit' && player.fieldLock && data.attr === player.fieldLock) return reject('field-locked')
  const targets = action.targets ?? []
  const trigger = card.kind === 'unit' ? 'enter' : 'play'
  const steps = effectsFor(snapshot, instance, trigger)
  const first = steps.find(effect => effect.type !== 'lock-field' && effect.type !== 'lock-own-attacks')
  if (first?.type === 'place-unit-from-zone' && !player[first.from].some(card => officialCard(snapshot, card.cardId).kind === 'unit')) return reject('no-unit-in-source-zone')
  if (first?.type === 'bounce-enemy-board' && !state.seats[opposingSeat(state, seat)].board.length) return reject('invalid-target')
  if (first?.type === 'discard-units-for-buff' && player.hand.filter(card => card.id !== instance.id && officialCard(snapshot, card.cardId).kind === 'unit').length < first.min) return reject('hand-cost-unavailable')
  if (first?.type === 'hand-cost' && !first.canPass && player.hand.length - 1 < first.amount) return reject('hand-cost-unavailable')
  const costs = steps.filter(effect => effect.type === 'pay-life')
  if (costs.some(cost => cost.amount !== 'half' && player.hp <= cost.amount)) return reject('life-cost-unavailable')
  const events: VisibleRuleEvent[] = []
  let targetId: string | null = targets[0] ?? null
  if (data.oncePerTurn && player.usedCardIds.includes(card.id)) return reject('card-already-used')
  if (!summonAllowed(state, snapshot, seat, instance)) return reject('summon-condition-failed')

  const evolves = action.type === 'evolve' || !!data.evolveFrom?.length
  if (evolves) {
    const baseIndex = player.board.findIndex(unit => unit.id === targetId)
    const base = player.board[baseIndex]
    if (!base || targets.length !== 1 || !data.evolveFrom?.includes(base.cardId)) return reject('invalid-evolution-target')
    const evolved = newUnit(snapshot, instance)
    const previousHealth = officialCardData(officialCard(snapshot, base.cardId)).health ?? base.hp
    evolved.hp = Math.min(evolved.hp, base.hp + (evolved.hp - previousHealth))
    evolved.canAttack = !base.attacked && (evolved.canAttack || base.canAttack)
    evolved.attackBonus = base.attackBonus
    evolved.healthBonus = base.healthBonus ?? 0
    evolved.stealth = base.stealth
    evolved.stunned = base.stunned
    player.board[baseIndex] = evolved
    recordDeployment(snapshot, player, evolved, true)
    player.discard.push({ id: base.id, cardId: base.cardId })
    events.push(visible('evolved', { seat, fromId: base.id, card: { id: instance.id, cardId: instance.cardId } }))
    targetId = null
  } else {
    if (!validEffectTarget(state, snapshot, seat, instance, trigger, targets)) return reject('invalid-target')
    if (card.kind === 'unit') {
      if (boardFull(player)) return reject('board-full')
      const deployed = newUnit(snapshot, instance)
      if (divineGrantsEnteringRush(player)) deployed.canAttack = true
      player.board.push(deployed)
      recordDeployment(snapshot, player, deployed)
    } else if (card.kind === 'trap') {
      if (player.facedown.length >= 3) return reject('facedown-full')
      player.facedown.push(instance)
    } else {
      if (card.kind === 'ace') {
        if (player.ap <= 0) return reject('insufficient-ap')
        player.ap--
      }
      if (card.kind === 'ace') player.discard.push(instance)
    }
    if (card.kind === 'trap') events.push(visible('card-covered', { seat }))
    else events.push(visible('card-played', { seat, card: { id: instance.id, cardId: instance.cardId } }))
  }
  player.hand.splice(index, 1)
  if (data.oncePerTurn) player.usedCardIds.push(card.id)
  const tasks = effectTasks(snapshot, seat, instance, trigger, targetId)
  if (card.kind === 'spell') {
    const defender = opposingSeat(state, seat)
    const locks = tasks.filter(step => step.type === 'effect' &&
      (step.effect.type === 'lock-field' || step.effect.type === 'lock-own-attacks'))
    return resolveEffects(context, state, [
      ...locks,
      { type: 'response', seat: defender, trigger: 'enemy-spell' },
      ...(targetId === null ? [] : [{ type: 'response' as const, seat: defender, trigger: 'enemy-targeted-spell' as const }]),
      { type: 'spell', seat, card: instance, targetId },
    ], events)
  }
  if (card.kind === 'unit' && !evolves)
    tasks.push({ type: 'response', seat: opposingSeat(state, seat), trigger: 'enemy-enter', targetId: instance.id })
  if (!evolves && (card.kind !== 'ace' || targetId === null)) tasks.push({ type: 'draw-on-play', seat })
  return resolveEffects(context, state, tasks, events)
}

function attack(
  context: RuleContext<OfficialMatchState>, state: OfficialMatchState,
  action: Extract<PlayerAction, { readonly type: 'attack' }>,
): OfficialResolution {
  const { snapshot, seat } = context
  const { attackerId, targetId } = action
  const player = state.seats[seat]
  const attacker = player.board.find(unit => unit.id === attackerId)
  if (player.selfAttackLock) return reject('own-attacks-locked')
  if (!attacker || !attacker.canAttack || attacker.attacked || attacker.stunned || attacker.skillLock) {
    return reject('attacker-unavailable')
  }
  if (!state.finale && player.ap <= 0) return reject('insufficient-ap')
  const opponent = opposingSeat(state, seat)
  const defending = state.seats[opponent]
  const toCore = targetId === coreTargetId(opponent)
  if (toCore) {
    if (state.turn === 1 || defending.board.length) return reject('core-protected')
  } else {
    const target = defending.board.find(unit => unit.id === targetId)
    if (!target || target.stealth) return reject('invalid-target')
    if (!hasKeyword(snapshot, target, 'guard', '守护') &&
        (divineGrantsGuard(defending) || defending.board.some(unit => hasKeyword(snapshot, unit, 'guard', '守护')))) return reject('target-protected')
  }
  return resolveEffects(context, state, [
    { type: 'response', seat: opponent, trigger: toCore ? 'attack-core' : 'attack-unit' },
    ...(toCore ? [] : [{ type: 'response' as const, seat: opponent, trigger: 'enemy-attacking' as const, targetId: attackerId }]),
    { type: 'attack', seat, attackerId, targetId },
  ], [])
}

function endTurn(context: RuleContext<OfficialMatchState>, state: OfficialMatchState): OfficialResolution {
  const { seat, snapshot, random } = context
  const player = state.seats[seat]
  const events: VisibleRuleEvent[] = []
  state.battleMode = false
  player.usedCardIds = []
  player.fieldLock = null
  player.selfAttackLock = false
  delete player.chainDraw
  delete player.attackPierceAttr
  for (const unit of [...player.board]) {
    if (!unit.stolenFrom) continue
    const originalSeat = unit.stolenFrom
    const original = state.seats[originalSeat]
    player.board.splice(player.board.indexOf(unit), 1)
    delete unit.stolenFrom
    unit.attacked = false
    unit.canAttack = true
    if (original.board.length < 5) original.board.push(unit)
    else original.discard.push({ id: unit.id, cardId: unit.cardId })
    events.push(visible('unit-control-returned', { seat: originalSeat, targetId: unit.id, from: seat }))
  }
  player.charge = player.deployedThisTurn || player.tideConsumed ? 0 : Math.min(3, (player.charge ?? 0) + 1)
  player.board.forEach(unit => {
    unit.attacked = false
    unit.skillUsed = false
    unit.skillLock = false
    unit.stunned = false
    unit.deathAttackBonus = 0
    unit.attackBonus = 0
    unit.healthBonus = 0
    unit.temporaryPierce = false
  })
  while (player.hand.length > 7) {
    const card = player.hand.pop()!
    player.discard.push(card)
    events.push(visible('hand-limit-discard', { seat, card: { id: card.id, cardId: card.cardId } }))
  }
  const finaleValue = state.seatOrder.reduce((count, id) => count + state.seats[id].discard.length, 0)
  if (!state.finale && finaleValue >= 40) {
    state.finale = { by: seat, atTurn: state.turn }
    events.push(visible('finale-started', { seat, turn: state.turn, value: finaleValue }))
    for (const [index, id] of state.seatOrder.entries()) {
      const side = state.seats[id]
      side.deck.push(...side.hand)
      side.hand = []
      shuffle(side.deck, random)
      draw(state, id, index === 0 ? 6 : 7, events)
    }
  }
  const nextSeat = opposingSeat(state, seat)
  if (nextSeat === state.seatOrder[0]) for (const id of state.seatOrder) advanceDivineRound(state.seats[id])
  startTurn(state, snapshot, nextSeat, events)
  return active(state, nextSeat, events)
}

export const officialRules: Ruleset<OfficialMatchState, PlayerAction, EffectContinuation, OfficialRuleEvent> = {
  version: OFFICIAL_RULES_VERSION,
  artifact: {
    capabilities,
    sources: { rules: rulesSource, state: stateSource, divine: divineSource, passives: passiveSource, effects: effectSource, core: coreSource },
  },
  canInterrupt: action => action.type === 'concede',
  resolveAction(context) {
    const { seat, action, snapshot, random } = context
    const state: OfficialMatchState = structuredClone(context.state)
    if (!state.seatOrder.includes(seat)) return reject('wrong-seat')
    const player = state.seats[seat]
    switch (action.type) {
      case 'mulligan': {
        if (state.turn !== 1 || player.mulliganUsed) return reject('mulligan-unavailable')
        const ids = new Set(action.cardIds)
        if (!player.hand.length || ids.size !== player.hand.length || action.cardIds.length !== ids.size ||
            player.hand.some(card => !ids.has(card.id))) return reject('invalid-mulligan')
        const count = player.hand.length
        player.deck.unshift(...player.hand)
        player.hand = []
        shuffle(player.deck, random)
        const events = [visible('mulligan', { seat, count }, seat)]
        draw(state, seat, count, events)
        player.mulliganUsed = true
        return active(state, seat, events)
      }
      case 'begin-battle':
        if (state.battleMode) return reject('already-in-battle')
        state.battleMode = true
        return active(state, seat, [visible('battle-started', { seat })])
      case 'play-card':
      case 'evolve':
        return play(context, state, action)
      case 'attack':
        return attack(context, state, action)
      case 'activate-skill': {
        const source = player.board.find(unit => unit.id === action.sourceId)
        if (!source) return reject('invalid-skill-source')
        const sourceData = officialCardData(officialCard(snapshot, source.cardId))
        if (player.fieldLock && sourceData.attr === player.fieldLock) return reject('field-locked')
        const skill = sourceData.skill
        if (!skill || skill.id !== action.skillId) return reject('invalid-skill')
        if (skill.oncePerTurn && source.skillUsed) return reject('skill-already-used')
        const steps = effectsFor(snapshot, source, 'skill')
        const first = steps[0]
        if (first?.type === 'hand-cost' && !first.canPass && player.hand.length < first.amount) return reject('hand-cost-unavailable')
        const costs = steps.filter(effect => effect.type === 'pay-life')
        if (costs.some(cost => cost.amount !== 'half' && player.hp <= cost.amount)) return reject('life-cost-unavailable')
        if (!validEffectTarget(state, snapshot, seat, source, 'skill', action.targets ?? [])) return reject('invalid-target')
        source.skillUsed = true
        if (skill.lock) source.skillLock = true
        const queue = effectTasks(snapshot, seat, source, 'skill', action.targets?.[0] ?? null)
        return resolveEffects(context, state, queue, [visible('skill-activated', { seat, sourceId: source.id, skillId: skill.id })])
      }
      case 'activate-divine':
      case 'sacrifice': {
        const source = player.board.find(unit => unit.id === action.sourceId)
        if (!source) return reject('invalid-effect-source')
        const data = officialCardData(officialCard(snapshot, source.cardId))
        const attribute = (unit: OfficialUnit) => officialCardData(officialCard(snapshot, unit.cardId)).attr
        if (action.type === 'sacrifice') {
          if (!data.sacrifice) return reject('sacrifice-unavailable')
          return resolveEffects(context, state, [{ type: 'sacrifice', seat, sourceId: source.id, definition: data.sacrifice }], [])
        }
        if (!data.divine || !canActivateDivine(player, data.divine, attribute)) return reject('divine-unavailable')
        activateDivine(player, data.divine, attribute)
        const queue: RuleTask[] = (data.divine.steps ?? []).map(effect => ({
          type: 'effect', seat, sourceId: source.id, targetId: null, effect,
        }))
        return resolveEffects(context, state, queue, [visible('divine-activated', { seat, sourceId: source.id })])
      }
      case 'end-turn':
        return endTurn(context, state)
      case 'concede': {
        const choice = state.effect?.choice
        if (choice?.kind === 'ice') state.seats[choice.seat].ice.push(...choice.cards)
        for (const task of state.effect?.queue ?? []) {
          if (task.type === 'spell' || task.type === 'discard-played-ice') state.seats[task.seat].discard.push(task.card)
          if (task.type === 'stow-played-ice') state.seats[task.seat].ice.push(task.card)
        }
        state.effect = null
        return { kind: 'ended', state, events: [visible('conceded', { seat })],
          outcome: { winner: opposingSeat(state, seat), reason: 'conceded' } }
      }
      case 'respond':
        return reject('decision-expired')
    }
  },
  resumeDecision(context) {
    const result = effects.resume(context)
    return result.kind === 'active' ? active(result.state, result.activeSeat, result.events) : result
  },
}
