import { expect, it } from 'vitest'
import { captureLegacyScenario } from './legacy-runtime.mjs'

const fixture = { mode: 'confirmed-state', template: { A: 'A', B: 'B' }, turn: 7, phase: 'player-main' }

type ChainScene = { steps: { state: { effect: { card: string } | null; seats: { A: { hand: { name: string }[] } } } }[] }

it.each(['2d', '3d'] as const)('%s: 泉涌 draws after deployment begins while its entry choice stays pending', async edition => {
  const run = await captureLegacyScenario(edition, {
    initial: { ...fixture, seats: {
      A: { ap: 2, hand: ['泉涌', '焰羽'], deck: ['青鸾', '毕方', '火鸦', '朱厌'] }, B: {},
    } },
    steps: [{ action: { name: 'playCard', args: [0] } }, { action: { name: 'playCard', args: [0] } }],
  }) as ChainScene
  expect(run.steps[0].state.seats.A.hand.map(card => card.name)).toEqual(['焰羽', '青鸾'])
  expect(run.steps[1].state.seats.A.hand.map(card => card.name)).toEqual(['青鸾', '毕方'])
  expect(run.steps[1].state.effect?.card).toBe('焰羽')
})

it.each(['2d', '3d'] as const)('%s: a targeted ace returns without drawing a 泉涌 bonus', async edition => {
  const run = await captureLegacyScenario(edition, {
    initial: { ...fixture, seats: {
      A: { ap: 2, hand: ['泉涌', '夺魂'], deck: ['青鸾', '毕方'] }, B: { board: [{ name: '火鸦' }] },
    } },
    steps: [{ action: { name: 'playCard', args: [0] } }, { action: { name: 'playCard', args: [0] } },
      { action: { name: 'chooseUnit', args: ['top', 0] } }],
  }) as ChainScene
  expect(run.steps[0].state.seats.A.hand.map(card => card.name)).toEqual(['夺魂', '青鸾'])
  expect(run.steps[2].state.seats.A.hand.map(card => card.name)).toEqual(['青鸾'])
})
