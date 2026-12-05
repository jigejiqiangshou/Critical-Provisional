import { expect, it } from 'vitest'
import { captureLegacyScenario } from './legacy-runtime.mjs'

const deployment = { mode: 'confirmed-state', template: { A: 'A', B: 'B' }, turn: 7 }
type LegacyCard = { name: string }
type ExchangeRun = { steps: { state: {
  recoveryCandidates?: LegacyCard[]
  seats: Record<'A' | 'B', Record<'hand' | 'grave', LegacyCard[]>>
} }[] }
const names = (cards: LegacyCard[]) => cards.map(card => card.name)

it.each(['2d', '3d'] as const)('%s: player 兑换 can recover any card, including itself', async edition => {
  const run = await captureLegacyScenario(edition, {
    initial: { ...deployment, phase: 'player-main', seats: { A: { hand: ['兑换'], grave: ['毕方', '离火', '虎啸', '降临'] }, B: {} } },
    steps: [{ action: { name: 'playCard', args: [0] } }, { action: { name: 'chooseRecovery', args: [0] } }],
  }) as ExchangeRun
  expect(names(run.steps[0].state.recoveryCandidates!)).toEqual(['毕方', '离火', '虎啸', '降临', '兑换'])
  expect(names(run.steps[1].state.seats.A.hand)).toEqual(['毕方'])
  expect(names(run.steps[1].state.seats.A.grave)).toEqual(['离火', '虎啸', '降临', '兑换'])
})

it.each(['2d', '3d'] as const)('%s: AI 兑换 requires a pulse already in grave, then recovers itself', async edition => {
  const capture = async (grave: string[]) => (await captureLegacyScenario(edition, {
    initial: { ...deployment, phase: 'ai-main', seats: { A: {}, B: { hand: ['兑换'], grave } } },
    steps: [{ action: { name: 'playAiCard', args: [0] } }],
  }) as ExchangeRun).steps[0].state.seats.B
  const ineligible = await capture(['毕方'])
  expect(names(ineligible.hand)).toEqual(['兑换'])
  expect(names(ineligible.grave)).toEqual(['毕方'])
  const eligible = await capture(['离火', '毕方'])
  expect(names(eligible.hand)).toEqual(['兑换'])
  expect(names(eligible.grave)).toEqual(['离火', '毕方'])
})

it.each(['2d', '3d'] as const)('%s: player can abandon 兑换 when only itself is eligible', async edition => {
  const run = await captureLegacyScenario(edition, {
    initial: { ...deployment, phase: 'player-main', seats: { A: { hand: ['兑换'] }, B: {} } },
    steps: [{ action: { name: 'playCard', args: [0] } }, { action: { name: 'abandonDeckPanel' } }],
  }) as ExchangeRun
  expect(names(run.steps[0].state.recoveryCandidates!)).toEqual(['兑换'])
  expect(names(run.steps[1].state.seats.A.hand)).toEqual([])
  expect(names(run.steps[1].state.seats.A.grave)).toEqual(['兑换'])
})
