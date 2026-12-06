import { expect, it } from 'vitest'
import { captureLegacyScenario } from '../baseline/legacy-runtime.mjs'
import { initialSacrificeDefinitions } from '../../src/deck-catalog/initial-divine-definitions'
import { createOfficialSeatState, createOfficialSnapshot, officialRules, OFFICIAL_RULES_VERSION } from '../../src/match/rules'
import type { JsonValue, OfficialMatchState, OfficialUnit } from '../../src/match/rules'

it.each(['2d', '3d'] as const)('%s: sacrificing 牺木 does not activate the registered death bonus', async edition => {
  const run = await captureLegacyScenario(edition, {
    initial: { mode: 'confirmed-state', template: { A: 'A', B: 'B' }, turn: 7, phase: 'player-main',
      seats: { A: { board: [{ name: '火鸦' }, { name: '牺木' }], deck: ['毕方', '冰夷'] }, B: {} } },
    steps: [{ action: { name: 'useSkill', args: [0] } }, { action: { name: 'sacrifice', args: [1] } }],
  }) as { steps: { state: { seats: { A: { board: { atk: number }[]; grave: { name: string }[]; hand: { name: string }[] } } } }[] }
  expect(run.steps[0].state.seats.A.board[0].atk).toBe(3)
  expect(run.steps[1].state.seats.A.board.map(unit => unit.atk)).toEqual([3])
  expect(run.steps[1].state.seats.A.grave.map(card => card.name)).toEqual(['牺木'])
  expect(run.steps[1].state.seats.A.hand.map(card => card.name)).toEqual(['毕方', '冰夷'])
})

it('sacrificing 牺木 preserves the registered death bonus for an actual death', () => {
  const activation = initialSacrificeDefinitions['initial:ximu']
  if (!activation) throw new Error('Missing 牺木 sacrifice registration')
  const sacrifice = activation.definition as unknown as JsonValue
  const snapshot = createOfficialSnapshot({ id: 'sacrifice-parity', rulesVersion: OFFICIAL_RULES_VERSION, presets: [], cards: [
    { id: 'initial:ximu', name: '牺木', kind: 'unit', flagship: false, data: { health: 4, sacrifice } },
    { id: 'crow', name: '火鸦', kind: 'unit', flagship: false, data: { attack: 3, health: 2 } },
  ] })
  const unit = (id: string, cardId: string): OfficialUnit => ({
    id, cardId, hp: 2, shield: 0, canAttack: false, attacked: false, skillUsed: false, skillLock: false,
    attackBonus: 0, deathAttackBonus: 0, stealth: false, stunned: false,
  })
  const a = createOfficialSeatState([{ id: 'first', cardId: 'crow' }, { id: 'second', cardId: 'crow' }])
  a.board = [{ ...unit('crow', 'crow'), deathAttackBonus: 1 }, unit('sacrifice', 'initial:ximu')]
  const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: createOfficialSeatState() }, turn: 7,
    finale: null, battleMode: false, effect: null }
  const result = officialRules.resolveAction({ state, snapshot, seat: 'A', random: () => 0,
    action: { type: 'sacrifice', sourceId: 'sacrifice' } })
  if (result.kind !== 'active') throw new Error('Expected settled sacrifice')
  expect(result.state.seats.A.board).toEqual([{ ...unit('crow', 'crow'), deathAttackBonus: 1 }])
  expect(result.state.seats.A.discard.map(card => card.id)).toEqual(['sacrifice'])
  expect(result.state.seats.A.hand.map(card => card.id)).toEqual(['first', 'second'])
})
