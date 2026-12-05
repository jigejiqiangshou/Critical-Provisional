import { expect, it } from 'vitest'
import { captureLegacyScenario } from './legacy-runtime.mjs'

const fixture = { mode: 'confirmed-state', template: { A: 'A', B: 'B' }, turn: 7, phase: 'player-main' }
type State = { seats: Record<'A' | 'B', { hp: number; coreShield: number; grave: { name: string }[] }> }
type Run = { steps: { state: State }[] }

it.each(['2d', '3d'] as const)('%s: 化险 flips after core damage, with no prevention on the legacy path', async edition => {
  const run = await captureLegacyScenario(edition, {
    initial: { ...fixture, seats: {
      A: { ap: 1, board: [{ name: '朱厌', canAttack: true }] }, B: { hp: 20, facedown: ['化险'] },
    } },
    steps: [{ action: { name: 'startAttack', args: [0] } }, { action: { name: 'chooseCore' } }],
  }) as Run
  expect(run.steps[1].state.seats.B.hp).toBe(15)
  expect(run.steps[1].state.seats.B.grave.map(card => card.name)).toEqual(['化险'])
})

it.each(['2d', '3d'] as const)('%s: 涅槃余烬 reflects to the source core even when the shield absorbs all attack damage', async edition => {
  const run = await captureLegacyScenario(edition, {
    initial: { ...fixture, seats: {
      A: { ap: 1, board: [{ name: '朱厌', canAttack: true }] }, B: { hp: 20, coreShield: 10, facedown: ['涅槃余烬'] },
    } },
    steps: [{ action: { name: 'startAttack', args: [0] } }, { action: { name: 'chooseCore' } }],
  }) as Run
  expect(run.steps[1].state.seats.B).toMatchObject({ hp: 20, coreShield: 5 })
  expect(run.steps[1].state.seats.B.grave.map(card => card.name)).toEqual(['涅槃余烬'])
  expect(run.steps[1].state.seats.A.hp).toBe(47)
})

it.each(['2d', '3d'] as const)('%s: 焰迹 is offered after an attack on a unit and damages its controller’s core', async edition => {
  const run = await captureLegacyScenario(edition, {
    initial: { ...fixture, seats: {
      A: { ap: 1, board: [{ name: '毕方', canAttack: true }], grave: ['焰羽'], facedown: ['焰迹'] },
      B: { hp: 20, board: [{ name: '冰夷' }] },
    } },
    steps: [{ action: { name: 'startAttack', args: [0] } }, { action: { name: 'chooseUnit', args: ['top', 0] } },
      { action: { name: 'confirmResponse', args: ['0:0'] } }],
  }) as Run
  expect(run.steps[1].state.seats.B.hp).toBe(20)
  expect(run.steps[2].state.seats.B.hp).toBe(19)
  expect(run.steps[2].state.seats.A.grave.map(card => card.name)).toEqual(['焰羽', '焰迹'])
})
