import { expect, it } from 'vitest'
import { captureLegacyScenario } from './legacy-runtime.mjs'

const initial = { mode: 'confirmed-state', template: { A: 'A', B: 'B' }, turn: 7, phase: 'player-main' }
type LegacyRun = { steps: { state: { seats: { A: {
  hp: number; coreShield: number; hand: { name: string }[]; board: { shield: number }[];
} } } }[] }

it.each(['2d', '3d'] as const)('%s: 凝霜 declines an enemy target and adds five to the allied shield', async edition => {
  const run = await captureLegacyScenario(edition, {
    initial: { ...initial, seats: {
      A: { hand: ['凝霜'], board: [{ name: '冰夷', shield: 2 }] }, B: { board: [{ name: '火鸦' }] },
    } },
    steps: [{ action: { name: 'playCard', args: [0] } }, { action: { name: 'chooseUnit', args: ['top', 0] } },
      { action: { name: 'chooseUnit', args: ['bot', 0] } }],
  }) as LegacyRun
  expect(run.steps[1].state.seats.A.hand.map(card => card.name)).toEqual(['凝霜'])
  expect(run.steps[2].state.seats.A.hand).toHaveLength(0)
  expect(run.steps[2].state.seats.A.board[0].shield).toBe(7)
})

it.each(['2d', '3d'] as const)('%s: 渊瞳 proceeds to draw with no hand card left to discard', async edition => {
  const run = await captureLegacyScenario(edition, {
    initial: { ...initial, seats: { A: { hand: ['渊瞳'], deck: ['冰夷'] }, B: {} } },
    steps: [{ action: { name: 'playCard', args: [0] } }],
  }) as LegacyRun
  expect(run.steps[0].state.seats.A.hand.map(card => card.name)).toEqual(['冰夷'])
})

it.each(['2d', '3d'] as const)('%s: 搏命 bypasses core shield, floors life at one and draws five', async edition => {
  for (const [hp, expected] of [[1, 1], [3, 2], [5, 3]]) {
    const deck = ['冰夷', '火鸦', '焰羽', '毕方', '虎啸']
    const run = await captureLegacyScenario(edition, {
      initial: { ...initial, seats: { A: { hp, coreShield: 8, hand: ['搏命'], deck }, B: {} } },
      steps: [{ action: { name: 'playCard', args: [0] } }],
    }) as LegacyRun
    const a = run.steps[0].state.seats.A
    expect(a).toMatchObject({ hp: expected, coreShield: 8 })
    expect(a.hand.map(card => card.name)).toEqual(deck)
  }
})

it.each(['2d', '3d'] as const)('%s: terminal fatigue clears a deferred 朱雀羽 trigger', async edition => {
  const run = await captureLegacyScenario(edition, {
    initial: { ...initial, seats: {
      A: { hp: 1, hand: ['炎纹'] }, B: { hand: ['毕方'], deck: ['焰羽', '火鸦'], board: [{ name: '朱雀羽', hp: 1 }] },
    } },
    steps: [{ action: { name: 'playCard', args: [0] } }, { action: { name: 'chooseUnit', args: ['top', 0] } }],
  }) as { steps: { state: { winner: string; seats: { B: { hand: { name: string }[]; grave: { name: string }[] } } } }[] }
  const { winner, seats } = run.steps[1].state
  expect(winner).toBe('B')
  expect(seats.B.hand.map(card => card.name)).toEqual(['毕方'])
  expect(seats.B.grave.map(card => card.name)).toEqual(['朱雀羽'])
})
