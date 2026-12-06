import { expect, it } from 'vitest'
import { captureLegacyScenario } from './legacy-runtime.mjs'

type LegacyCard = { name: string }
type Scene = { steps: { trace: unknown[]; state: { seats: {
  A: { board: { hp: number }[]; grave: LegacyCard[] }
  B: { facedown: LegacyCard[]; grave: LegacyCard[] }
} } }[] }

it.each(['2d', '3d'] as const)('%s: 招摇 resolves first and keeps 寒鉴 covered', async edition => {
  const run = await captureLegacyScenario(edition, {
    initial: { mode: 'confirmed-state', template: { A: 'A', B: 'B' }, turn: 7, phase: 'player-main',
      seats: { A: { hand: ['凝霜'], board: [{ name: '冰夷', hp: 4 }] }, B: { facedown: ['招摇', '寒鉴'] } } },
    steps: [{ action: { name: 'playCard', args: [0] } }, { action: { name: 'chooseUnit', args: ['bot', 0] } }],
  }) as Scene
  expect(run.steps[1].state.seats.A.grave.map(card => card.name)).toEqual(['凝霜'])
  expect(run.steps[1].state.seats.B.grave.map(card => card.name)).toEqual(['招摇'])
  expect(run.steps[1].state.seats.B.facedown.map(card => card.name)).toEqual(['寒鉴'])
  expect(run.steps[1].trace).toContainEqual({ event: 'resolveTrap', seat: 'B', effect: 'cancelSpell',
    responseGrave: ['招摇'], opponentGrave: [] })
})

it.each(['2d', '3d'] as const)('%s: 寒鉴 resolves even when the spell targets the caster’s unit', async edition => {
  const run = await captureLegacyScenario(edition, {
    initial: { mode: 'confirmed-state', template: { A: 'A', B: 'B' }, turn: 7, phase: 'player-main',
      seats: { A: { hand: ['青翠'], board: [{ name: '青鸾', hp: 2 }] }, B: { facedown: ['寒鉴'] } } },
    steps: [{ action: { name: 'playCard', args: [0] } }, { action: { name: 'chooseUnit', args: ['bot', 0] } }],
  }) as Scene
  expect(run.steps[1].state.seats.A.board[0].hp).toBe(2)
  expect(run.steps[1].state.seats.B.grave.map(card => card.name)).toEqual(['寒鉴'])
  expect(run.steps[1].trace).toContainEqual({ event: 'resolveTrap', seat: 'B', effect: 'cancelSpell',
    responseGrave: ['寒鉴'], opponentGrave: [] })
})
