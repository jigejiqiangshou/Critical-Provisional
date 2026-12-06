import { expect, it } from 'vitest'
import { buildInitialEffectCards } from '../../src/deck-catalog/effect-definitions'
import { MatchCore } from '../../src/match/core'
import { createOfficialSeatState, createOfficialSnapshot, officialRules, OFFICIAL_RULES_VERSION } from '../../src/match/rules'
import type { OfficialMatchState } from '../../src/match/rules'

it.each(['焰羽', '夺魂'] as const)('泉涌 places its bonus draw at the legacy point for %s', async name => {
  const cards = buildInitialEffectCards()
  const instance = (id: string, cardName: string) => ({ id, cardId: cards.find(card => card.name === cardName)!.id })
  const snapshot = createOfficialSnapshot({ id: 'draw-order', cards, rulesVersion: OFFICIAL_RULES_VERSION, presets: [] })
  const a = createOfficialSeatState([instance('first', '青鸾'), instance('second', '毕方'), instance('third', '火鸦')])
  const b = createOfficialSeatState()
  a.ap = 2
  a.hand = [instance('chain', '泉涌'), instance('follow-up', name)]
  if (name === '夺魂') b.board = [{ ...instance('opponent', '火鸦'), hp: 2, shield: 0, canAttack: false,
    attacked: false, skillUsed: false, skillLock: false, attackBonus: 0, deathAttackBonus: 0, stealth: false, stunned: false }]
  const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: b },
    turn: 7, finale: null, battleMode: false, effect: null }
  const core = await MatchCore.create({ state, snapshot, rules: officialRules, activeSeat: 'A',
    random: { kind: 'recorded', inputs: [], consumed: 0 } })
  const start = core.propose({ kind: 'action', seat: 'A', expectedRevision: 0, action: { type: 'play-card', cardId: 'chain' } })
  if (start.kind !== 'accepted') throw new Error('Expected the chain-draw effect to settle')
  expect(start.match.state.seats.A.hand.map(card => card.id)).toEqual(['follow-up', 'first'])
  core.confirm(start)

  const result = core.propose({ kind: 'action', seat: 'A', expectedRevision: 1,
    action: { type: 'play-card', cardId: 'follow-up', ...(name === '夺魂' ? { targets: ['opponent'] } : {}) } })
  if (result.kind !== 'accepted') throw new Error('Expected follow-up play')
  if (name === '夺魂') {
    expect(result.match.progress.kind).toBe('active')
    expect(result.match.state.seats.A.hand.map(card => card.id)).toEqual(['first'])
  } else {
    if (result.match.progress.kind !== 'waiting') throw new Error('Expected suspended deployment entry')
    expect(result.match.state.seats.A.hand.map(card => card.id)).toEqual(['first', 'second'])
    expect(result.match.progress.decision.choices.candidates.map(card => card.id)).toEqual(['third'])
  }
})
