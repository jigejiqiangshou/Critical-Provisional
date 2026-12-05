import { expect, it } from 'vitest'
import { initialEffectDefinitions } from '../../src/deck-catalog/effect-definitions'
import type { Card } from '../../src/deck-catalog/catalog'
import { MatchCore } from '../../src/match/core'
import { createOfficialSeatState, createOfficialSnapshot, officialRules, OFFICIAL_RULES_VERSION } from '../../src/match/rules'
import type { OfficialMatchState } from '../../src/match/rules'

it('player 兑换 can choose any discard card or pass', async () => {
  const exchange = initialEffectDefinitions.find(item => item.legacyName === '兑换')!
  const priorCards: Card[] = (['unit', 'spell', 'trap', 'ace'] as const).map(kind =>
    ({ id: kind, kind, name: kind, flagship: false, data: {} }))
  const cards: Card[] = [...priorCards, { id: exchange.cardId, kind: 'spell', name: exchange.legacyName, flagship: false,
    data: { effects: [{ trigger: exchange.trigger, steps: exchange.steps }] } }]
  const snapshot = createOfficialSnapshot({ id: 'exchange', rulesVersion: OFFICIAL_RULES_VERSION, cards, presets: [] })
  const a = createOfficialSeatState()
  a.hand = [{ id: 'played', cardId: exchange.cardId }]
  a.discard = priorCards.map(card => ({ id: card.id, cardId: card.id }))
  const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: createOfficialSeatState() }, turn: 7,
    finale: null, battleMode: false, effect: null }
  const core = await MatchCore.create({ rules: officialRules, snapshot, state, activeSeat: 'A',
    random: { kind: 'recorded', inputs: [], consumed: 0 } })
  const offer = core.propose({ kind: 'action', seat: 'A', expectedRevision: 0, action: { type: 'play-card', cardId: 'played' } })
  if (offer.kind !== 'accepted' || offer.match.progress.kind !== 'waiting') throw new Error('Expected a recovery decision')
  const decision = offer.match.progress.decision
  expect(decision.choices).toMatchObject({ canPass: true, min: 1, max: 1 })
  expect(decision.choices.candidates.map(candidate => candidate.id)).toEqual(['unit', 'spell', 'trap', 'ace', 'played'])
  core.confirm(offer)
  const passed = core.propose({ kind: 'decision', seat: 'A', expectedRevision: 1, decisionId: decision.id, answer: { kind: 'pass' } })
  if (passed.kind !== 'accepted') throw new Error('Expected abandonment to settle')
  expect(passed.match.state.seats.A.hand).toHaveLength(0)
  expect(passed.match.state.seats.A.discard.map(card => card.id)).toEqual(['unit', 'spell', 'trap', 'ace', 'played'])
  const recovery = core.propose({ kind: 'decision', seat: 'A', expectedRevision: 1, decisionId: decision.id,
    answer: { kind: 'select', candidateIds: ['unit'] } })
  if (recovery.kind !== 'accepted') throw new Error('Expected recovery to settle')
  expect(recovery.match.state.seats.A.hand.map(card => card.id)).toEqual(['unit'])
  expect(recovery.match.state.seats.A.discard.map(card => card.id)).toEqual(['spell', 'trap', 'ace', 'played'])
})
