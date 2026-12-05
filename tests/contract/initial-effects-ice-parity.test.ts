import { expect, it } from 'vitest'
import type { Card } from '../../src/deck-catalog/catalog'
import { initialEffectDefinitions } from '../../src/deck-catalog/effect-definitions'
import { createOfficialSeatState, createOfficialSnapshot, officialRules, OFFICIAL_RULES_VERSION } from '../../src/match/rules'
import type { OfficialMatchState } from '../../src/match/rules'

function initialCard(name: string, kind: Card['kind']): Card {
  const effect = initialEffectDefinitions.find(item => item.legacyName === name)
  return { id: effect?.cardId ?? name, name, kind, flagship: false,
    data: effect ? { health: 8, skill: { id: name }, effects: [{ trigger: effect.trigger, steps: effect.steps }] } : {} }
}

function fixture(name: string, deck: Card[], ice: Card[]) {
  const skill = initialCard(name, 'unit')
  const snapshot = createOfficialSnapshot({ id: 'legacy-ice-parity', rulesVersion: OFFICIAL_RULES_VERSION,
    cards: [skill, ...deck, ...ice], presets: [] })
  const instance = (card: Card) => ({ id: card.name, cardId: card.id })
  const a = createOfficialSeatState(deck.map(instance), true)
  a.ice = ice.map(instance)
  a.board = [{ ...instance(skill), hp: 8, canAttack: false, attacked: false, skillUsed: false, skillLock: false,
    attackBonus: 0, deathAttackBonus: 0, stealth: false, stunned: false, shield: 0 }]
  const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: createOfficialSeatState() },
    turn: 7, finale: null, battleMode: false, effect: null }
  const samples: number[] = []
  const result = officialRules.resolveAction({ state, snapshot, seat: 'A',
    random: () => { samples.push(0); return 0 },
    action: { type: 'activate-skill', sourceId: name, skillId: name } })
  return { result, samples }
}

it('回潮 draws in the same order as the old deck after a fixed shuffle', () => {
  const { result, samples } = fixture('回潮', [initialCard('火鸦', 'unit'), initialCard('毕方', 'unit')],
    [initialCard('离火', 'spell'), initialCard('冰夷', 'unit')])
  if (result.kind !== 'active') throw new Error('Expected settled shuffling and draw')
  expect(samples).toEqual([0, 0, 0])
  expect(result.state.seats.A.ice).toHaveLength(0)
  expect(result.state.seats.A.hand.map(card => card.id)).toEqual(['毕方', '离火'])
  expect(result.state.seats.A.deck.map(card => card.id)).toEqual(['冰夷', '火鸦'])
})

it('择卷 puts the only eligible 星火 into grave without opening its hand-cast lookup', () => {
  const { result, samples } = fixture('择卷', [initialCard('火鸦', 'unit'), initialCard('毕方', 'unit')],
    [initialCard('星火', 'spell'), initialCard('冰夷', 'unit')])
  if (result.kind !== 'active') throw new Error(`Expected no nested look decision, received ${result.kind}`)
  expect(result.state.seats.A.discard.map(card => card.id)).toEqual(['星火'])
  expect(result.state.seats.A.ice.map(card => card.id)).toEqual(['冰夷'])
  expect(result.state.seats.A.deck.map(card => card.id)).toEqual(['火鸦', '毕方'])
  expect(samples).toEqual([])
})
