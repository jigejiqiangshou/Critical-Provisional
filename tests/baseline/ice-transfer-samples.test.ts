import { expect, it } from 'vitest'
import { captureLegacyScenario } from './legacy-runtime.mjs'

const fixture = { mode: 'confirmed-state', template: { A: 'A', B: 'B' }, turn: 7, phase: 'player-main' }
type Card = { name: string }
type Run = { steps: { state: {
  pending: { kind: string; candidates: Card[] } | null
  seats: { A: Record<'hand' | 'deck' | 'ice' | 'grave', Card[]> }
} }[] }
const names = (cards: Card[]) => cards.map(card => card.name)

it.each(['2d', '3d'] as const)('%s: 引流 moves the chosen discard before milling the top two cards', async edition => {
  const run = await captureLegacyScenario(edition, {
    initial: { ...fixture, seats: { A: { hasIce: true, board: [{ name: '引流' }], grave: ['火鸦', '离火'],
      deck: ['毕方', '焰羽', '冰夷'] }, B: {} } },
    steps: [{ action: { name: 'useSkill', args: [0] } }, { action: { name: 'chooseIce', args: [1] } }],
  }) as Run
  expect(names(run.steps[0].state.pending!.candidates)).toEqual(['火鸦', '离火'])
  expect(names(run.steps[0].state.seats.A.deck)).toEqual(['毕方', '焰羽', '冰夷'])
  expect(names(run.steps[1].state.seats.A.ice)).toEqual(['离火'])
  expect(names(run.steps[1].state.seats.A.grave)).toEqual(['火鸦', '毕方', '焰羽'])
  expect(names(run.steps[1].state.seats.A.deck)).toEqual(['冰夷'])
})

it.each(['2d', '3d'] as const)('%s: 回潮 returns ice to deck, then draws in the captured shuffle order', async edition => {
  const run = await captureLegacyScenario(edition, {
    initial: { ...fixture, seats: { A: { hasIce: true, board: [{ name: '回潮' }], deck: ['火鸦', '毕方'],
      ice: ['离火', '冰夷'] }, B: {} } },
    steps: [{ action: { name: 'useSkill', args: [0], randomValues: [0, 0, 0] } }],
  }) as Run
  expect(names(run.steps[0].state.seats.A.ice)).toEqual([])
  expect(names(run.steps[0].state.seats.A.hand)).toEqual(['毕方', '离火'])
  expect(names(run.steps[0].state.seats.A.deck)).toEqual(['冰夷', '火鸦'])
})

it.each(['2d', '3d'] as const)('%s: 择卷 discards 星火 without nested selection', async edition => {
  const run = await captureLegacyScenario(edition, {
    initial: { ...fixture, seats: { A: { hasIce: true, board: [{ name: '择卷' }], deck: ['火鸦', '毕方'],
      ice: ['星火', '冰夷'] }, B: {} } },
    steps: [{ action: { name: 'useSkill', args: [0] } }, { action: { name: 'chooseIce', args: [0] } }],
  }) as Run
  expect(names(run.steps[0].state.pending!.candidates)).toEqual(['星火'])
  expect(run.steps[1].state.pending).toBeNull()
  expect(names(run.steps[1].state.seats.A.grave)).toEqual(['星火'])
  expect(names(run.steps[1].state.seats.A.ice)).toEqual(['冰夷'])
  expect(names(run.steps[1].state.seats.A.deck)).toEqual(['火鸦', '毕方'])
})

it.each(['2d', '3d'] as const)('%s: surviving 蓄塘 triggers once each on another unit’s death', async edition => {
  const run = await captureLegacyScenario(edition, {
    initial: { ...fixture, seats: { A: { hasIce: true, board: [{ name: '蓄塘' }, { name: '蓄塘' }, { name: '冰夷' }],
      deck: ['火鸦', '毕方', '焰羽'] }, B: {} } },
    steps: [{ action: { name: 'killUnit', args: [2] } }],
  }) as Run
  expect(names(run.steps[0].state.seats.A.hand)).toEqual(['火鸦', '毕方', '焰羽'])
  expect(names(run.steps[0].state.seats.A.grave)).toEqual([])
  expect(names(run.steps[0].state.seats.A.ice)).toEqual(['冰夷', '冰夷'])
})
