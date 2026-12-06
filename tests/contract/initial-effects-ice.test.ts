import { expect, it } from 'vitest'
import type { Card } from '../../src/deck-catalog/catalog'
import { initialEffectDefinitions } from '../../src/deck-catalog/effect-definitions'
import { MatchCore } from '../../src/match/core'
import { createOfficialSeatState, createOfficialSnapshot, officialRules, OFFICIAL_RULES_VERSION } from '../../src/match/rules'
import type { JsonValue, OfficialMatchState, OfficialUnit } from '../../src/match/rules'

function initialCard(name: string, kind: Card['kind'] = 'unit'): Card {
  const definitions = initialEffectDefinitions.filter(item => item.legacyName === name)
  if (!definitions.length) throw new Error('Required initial definition is missing')
  return { id: definitions[0].cardId, name, kind, flagship: false,
    data: { attack: 3, health: 4, skill: { id: 'skill' },
      effects: definitions.map(({ trigger, steps }) => ({ trigger, steps: steps as unknown as JsonValue })) } }
}

function unit(id: string, cardId: string): OfficialUnit {
  return { id, cardId, hp: 4, canAttack: false, attacked: false, skillUsed: false, skillLock: false,
    attackBonus: 0, deathAttackBonus: 0, stealth: false, stunned: false, shield: 0 }
}

function fixture(cards: readonly Card[]) {
  const a = createOfficialSeatState([], true)
  const b = createOfficialSeatState()
  const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: b }, turn: 2,
    finale: null, battleMode: false, effect: null }
  const snapshot = createOfficialSnapshot({ id: 'ice-transfer', rulesVersion: OFFICIAL_RULES_VERSION, cards, presets: [] })
  const setup = () => MatchCore.create({ rules: officialRules, snapshot, state, activeSeat: 'A',
    random: { kind: 'recorded', inputs: [], consumed: 0 } })
  return { a, b, setup, snapshot }
}

it('引流 restores a public discard choice before milling exactly two cards', async () => {
  const source = initialCard('引流')
  const { a, setup, snapshot } = fixture([source])
  a.board = [unit('source', source.id)]
  a.discard = ['one', 'two'].map(id => ({ id, cardId: source.id }))
  a.deck = ['first', 'second', 'third'].map(id => ({ id, cardId: source.id }))
  const core = await setup()
  const offer = core.propose({ kind: 'action', seat: 'A', expectedRevision: 0,
    action: { type: 'activate-skill', sourceId: 'source', skillId: 'skill' } })
  if (offer.kind !== 'accepted' || offer.match.progress.kind !== 'waiting') throw new Error('expected discard choice')
  expect(offer.match.progress.decision.choices).toMatchObject({ canPass: false, visibility: 'public' })
  expect(offer.match.state.seats.A.deck).toHaveLength(3)
  core.confirm(offer)
  const restored = await MatchCore.restore({ rules: officialRules, snapshot, match: JSON.parse(JSON.stringify(core.read())) })
  const done = restored.propose({ kind: 'decision', seat: 'A', expectedRevision: 1, decisionId: offer.match.progress.decision.id,
    answer: { kind: 'select', candidateIds: ['two'] } })
  if (done.kind !== 'accepted') throw new Error('expected transfer and mill')
  expect(done.match.progress.kind).toBe('active')
  expect(done.match.state.seats.A.ice.map(card => card.id)).toEqual(['two'])
  expect(done.match.state.seats.A.discard.map(card => card.id)).toEqual(['one', 'first', 'second'])
  expect(done.match.state.seats.A.deck.map(card => card.id)).toEqual(['third'])
})

it('蓄塘 sends another dead unit to ice and draws even in the opponent turn', async () => {
  const source = initialCard('蓄塘')
  const pulse = initialCard('离火', 'spell')
  const { a, b, snapshot } = fixture([source, pulse])
  a.board = [unit('living-source', source.id), unit('victim', source.id)]
  a.deck = [{ id: 'top', cardId: source.id }]
  b.hand = [{ id: 'kill', cardId: pulse.id }]
  const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: b }, turn: 3,
    finale: null, battleMode: false, effect: null }
  const result = officialRules.resolveAction({ state, snapshot, seat: 'B', random: () => 0,
    action: { type: 'play-card', cardId: 'kill', targets: ['victim'] } })
  if (result.kind !== 'active') throw new Error('expected automatic death resolution')
  expect(result.state.seats.A.board.map(card => card.id)).toEqual(['living-source'])
  expect(result.state.seats.A.discard).toHaveLength(0)
  expect(result.state.seats.A.ice.map(card => card.id)).toEqual(['victim'])
  expect(result.state.seats.A.hand.map(card => card.id)).toEqual(['top'])
})
