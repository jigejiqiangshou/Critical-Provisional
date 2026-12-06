import { expect, it } from 'vitest'
import { captureLegacyScenario } from './legacy-runtime.mjs'

const fixture = { mode: 'confirmed-state', template: { A: 'A', B: 'B' }, turn: 7, phase: 'player-main' }

type SkillScene = { steps: { state: { seats: {
  A: { fieldLock: string | null; selfAttackLock: boolean; board: { hp: number; atk: number; skillLock: boolean }[] }
  B: { hp: number; board: { hp: number }[] }
} } }[] }

it.each(['2d', '3d'] as const)('%s: player skills scope self effects and attack locks to the acting unit', async edition => {
  for (const name of ['句芒', '青龙·孟章', '朱雀·陵光', '祝融']) {
    const run = await captureLegacyScenario(edition, {
      initial: { ...fixture, seats: {
        A: { board: [{ name }, { name: '青鸾' }] }, B: { board: [{ name: '毕方', hp: 8 }] },
      } },
      steps: [{ action: { name: 'useSkill', args: [0] } }],
    }) as SkillScene
    const { A, B } = run.steps[0].state.seats
    const selfBuff = name === '句芒' || name === '青龙·孟章'
    expect(A.board[0].hp).toBe(selfBuff ? 10 : name === '朱雀·陵光' ? 4 : 8)
    expect(A.board[0].atk).toBe(name === '句芒' ? 7 : name === '青龙·孟章' ? 8 : 8)
    expect(A.board[1]).toMatchObject({ hp: 3, atk: 3 })
    expect(A.board[1].skillLock ?? false).toBe(false)
    expect(A.board[0].skillLock ?? false).toBe(!selfBuff)
    expect(A.fieldLock ?? null).toBeNull()
    expect(A.selfAttackLock ?? false).toBe(false)
    expect(B.board[0].hp).toBe(name === '祝融' ? 6 : 8)
  }
})
