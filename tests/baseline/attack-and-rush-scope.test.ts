import { expect, it } from 'vitest'
import { captureLegacyScenario } from './legacy-runtime.mjs'

const fixture = { mode: 'confirmed-state', template: { A: 'A', B: 'B' }, turn: 7, phase: 'player-main' }
type Outcome = { steps: { state: {
  seats: { A: { hand: unknown[]; board: { atk: number; canAttack: boolean }[] }; B: { hp: number; coreShield: number } }
} }[] }

it.each(['2d', '3d'] as const)('%s: 朱厌 attacks a shielded core without pre-strike', async edition => {
  const run = await captureLegacyScenario(edition, {
    initial: { ...fixture, seats: {
      A: { ap: 1, board: [{ name: '朱厌', canAttack: true }] },
      B: { hp: 1, coreShield: 10 },
    } },
    steps: [{ action: { name: 'startAttack', args: [0] } }, { action: { name: 'chooseCore' } }],
  }) as Outcome
  expect(run.steps[1].state.seats.B).toMatchObject({ hp: 1, coreShield: 5 })
})

it.each(['2d', '3d'] as const)('%s: player 烈焰奔袭 can buff an allied 玄武 unit', async edition => {
  const run = await captureLegacyScenario(edition, {
    initial: { ...fixture, seats: {
      A: { hand: ['烈焰奔袭'], board: [{ name: '冰夷' }] },
      B: {},
    } },
    steps: [{ action: { name: 'playCard', args: [0] } }, { action: { name: 'chooseUnit', args: ['bot', 0] } }],
  }) as Outcome
  expect(run.steps[1].state.seats.A.hand).toHaveLength(0)
  expect(run.steps[1].state.seats.A.board[0]).toMatchObject({ atk: 3, canAttack: true })
})
