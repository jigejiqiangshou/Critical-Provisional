import { expect, it } from 'vitest'
import { initialEffectDefinitions } from '../../src/deck-catalog/effect-definitions'
import type { Card } from '../../src/deck-catalog/catalog'
import { MatchCore } from '../../src/match/core'
import { createOfficialSeatState, createOfficialSnapshot, officialRules, OFFICIAL_RULES_VERSION } from '../../src/match/rules'
import type { OfficialMatchState, OfficialUnit } from '../../src/match/rules'

const red: Card = { id: 'red', name: 'red unit', kind: 'unit', flagship: false, data: { attr: '朱雀', health: 5 } }
const blue: Card = { id: 'blue', name: 'blue spell', kind: 'spell', flagship: false, data: { attr: '玄武' } }
const unit = (id: string): OfficialUnit => ({
  id, cardId: red.id, hp: 5, canAttack: false, attacked: false, skillUsed: false, skillLock: false,
  attackBonus: 0, deathAttackBonus: 0, stealth: false, stunned: false, shield: 0,
})
function setup(name: string) {
  const definition = initialEffectDefinitions.find(item => item.legacyName === name)!
  const card: Card = { id: definition.cardId, name, kind: 'spell', flagship: false,
    data: { effects: [{ trigger: definition.trigger, steps: definition.steps }] } }
  const snapshot = createOfficialSnapshot({ id: 'conditional-effects', rulesVersion: OFFICIAL_RULES_VERSION,
    cards: [card, red, blue], presets: [] })
  const a = createOfficialSeatState(Array.from({ length: 3 }, (_, index) => ({ id: `draw-${index}`, cardId: blue.id })))
  const b = createOfficialSeatState()
  a.hand = [{ id: 'effect', cardId: card.id }]
  const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: b }, turn: 3,
    finale: null, battleMode: false, effect: null }
  return { snapshot, state, a, b }
}

it.each(['炽羽', '了断'] as const)('%s uses the confirmed discard outcome after reload', async name => {
  const { snapshot, state, a } = setup(name)
  a.board = [unit('ally')]
  a.hand.push({ id: 'red-cost', cardId: red.id }, { id: 'blue-cost', cardId: blue.id })
  const core = await MatchCore.create({ rules: officialRules, snapshot, state, activeSeat: 'A',
    random: { kind: 'recorded', inputs: [], consumed: 0 } })
  const play = core.propose({ kind: 'action', seat: 'A', expectedRevision: 0, action: { type: 'play-card', cardId: 'effect' } })
  if (play.kind !== 'accepted' || play.match.progress.kind !== 'waiting') throw new Error('Expected a cost decision')
  core.confirm(play)
  const restored = await MatchCore.restore({ rules: officialRules, snapshot, match: JSON.parse(JSON.stringify(core.read())) })
  const decisionId = play.match.progress.decision.id
  for (const color of ['red', 'blue'] as const) {
    const candidateId = `${color}-cost`
    const selected = restored.propose({ kind: 'decision', seat: 'A', expectedRevision: 1, decisionId,
      answer: { kind: 'select', candidateIds: [candidateId] } })
    if (selected.kind !== 'accepted' || selected.match.progress.kind !== 'active') throw new Error('Expected settlement')
    const owner = selected.match.state.seats.A
    expect(owner.discard.map(card => card.id)).toEqual(['effect', candidateId])
    expect(owner.hand.filter(card => card.id.startsWith('draw-'))).toHaveLength(name === '了断' && color === 'red' ? 3 : 2)
    expect(owner.board[0].attackBonus).toBe(name === '炽羽' && color === 'red' ? 1 : 0)
  }
})

it.each([0, 1])('裂金 only draws if its damage destroys the target, with starting shield %i', shield => {
  const { snapshot, state, b } = setup('裂金')
  b.board = [{ ...unit('target'), shield }]
  const resolved = officialRules.resolveAction({ state, snapshot, seat: 'A', random: () => 0,
    action: { type: 'play-card', cardId: 'effect', targets: ['target'] } })
  if (resolved.kind !== 'active') throw new Error('Expected settlement')
  expect(resolved.state.seats.A.hand.map(card => card.id)).toEqual(shield ? [] : ['draw-0'])
  expect(resolved.state.seats.B.board).toHaveLength(shield ? 1 : 0)
})
