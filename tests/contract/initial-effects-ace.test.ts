import { expect, it } from 'vitest'
import { initialEffectDefinitions } from '../../src/deck-catalog/effect-definitions'
import { MatchCore } from '../../src/match/core'
import { projectOfficialMatch } from '../../src/match/player-interface'
import { createOfficialSeatState, createOfficialSnapshot, officialRules, OFFICIAL_RULES_VERSION } from '../../src/match/rules'
import type { JsonValue, OfficialMatchState } from '../../src/match/rules'

it.each([
  ['降临', 'deck', 'owner'],
  ['回魂', 'discard', 'public'],
] as const)('%s exposes placement candidates only to authorized viewers', async (name, from, visibility) => {
  const effect = initialEffectDefinitions.find(definition => definition.legacyName === name)
  if (!effect) throw new Error(`Missing ${name} definition`)
  const candidate = { id: 'candidate-instance', cardId: 'candidate-card' }
  const snapshot = createOfficialSnapshot({ id: 'ace-placement', rulesVersion: OFFICIAL_RULES_VERSION, presets: [], cards: [
    { id: effect.cardId, name, kind: 'ace', flagship: false,
      data: { effects: [{ trigger: effect.trigger, steps: effect.steps as unknown as JsonValue }] } },
    { id: candidate.cardId, name: '候选', kind: 'unit', flagship: false, data: { health: 4 } },
  ] })
  const a = createOfficialSeatState()
  a.hand = [{ id: 'ace', cardId: effect.cardId }]
  a[from] = [candidate]
  a.ap = 1
  const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: createOfficialSeatState() },
    turn: 7, finale: null, battleMode: false, effect: null }
  const core = await MatchCore.create({ rules: officialRules, snapshot, state, activeSeat: 'A',
    random: { kind: 'recorded', inputs: [], consumed: 0 } })
  const offer = core.propose({ kind: 'action', seat: 'A', expectedRevision: 0, action: { type: 'play-card', cardId: 'ace' } })
  if (offer.kind !== 'accepted' || offer.match.progress.kind !== 'waiting') throw new Error('Expected placement choice')
  const decision = offer.match.progress.decision
  expect(decision.choices).toMatchObject({ visibility, canPass: true, min: 1, max: 1 })
  expect(decision.choices.candidates.map(card => card.id)).toEqual([candidate.id])
  const spectator = JSON.stringify(projectOfficialMatch(offer.match, snapshot, { type: 'spectator' }))
  expect(spectator.includes(candidate.id)).toBe(visibility === 'public')
  core.confirm(offer)
  const result = core.propose({ kind: 'decision', seat: 'A', expectedRevision: 1, decisionId: decision.id,
    answer: { kind: 'select', candidateIds: [candidate.id] } })
  if (result.kind !== 'accepted') throw new Error('Expected confirmed placement')
  expect(result.match.state.seats.A.board).toMatchObject([{ ...candidate, canAttack: true }])
  expect(result.match.state.seats.A.ap).toBe(0)
})
