import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import fixture from '../baseline/fixtures.json'
import sources from '../../src/deck-catalog/legacy-card-sources.json'
import { assertInitialEffectsReady, buildInitialEffectCards, validateInitialEffectAudits, initialEffectDefinitions } from '../../src/deck-catalog/effect-definitions'

describe('independent first release effect acceptance', () => {
  it('accounts for each card in both legacy game sources and its printed face', () => {
    expect(sources).toHaveLength(129)
    expect(new Set(sources.map(item => item.name)).size).toBe(129)
    for (const edition of ['2d', '3d'] as const) {
      const reference = fixture.cardDefinitions[edition] as Record<string, { text: string }>
      expect(sources.map(item => item.name).sort()).toEqual(Object.keys(reference).sort())
      const path = `quote/临界·模块化·${edition.toUpperCase()}版.html`
      const lines = readFileSync(path, 'utf8').split('\n')
      for (const item of sources) {
        expect(item.faceText).toBe(reference[item.name].text)
        expect(lines[(edition === '2d' ? item.line2d : item.line3d) - 1]).toContain(`name:'${item.name}'`)
      }
    }
  })

  it('allows the first release only after every source entry is implemented and reviewed', () => {
    expect(() => assertInitialEffectsReady()).not.toThrow()
  })

  it('materializes a unique stable card for every audited source and rejects a missing card', () => {
    const cards = buildInitialEffectCards()
    expect(cards).toHaveLength(sources.length)
    expect(new Set(cards.map(card => card.id)).size).toBe(sources.length)
    expect(cards.map(card => card.name)).toEqual(sources.map(source => source.name))
    for (const [index, card] of cards.entries()) {
      const source = sources[index].declaration
      expect(card.kind).toBe(source.type)
      expect(card.data.attr).toBe(source.attr)
      if ('atk' in source) expect(card.data.attack).toBe(source.atk)
      if ('hp' in source) expect(card.data.health).toBe(source.hp)
    }
    expect(() => assertInitialEffectsReady(cards.slice(1))).toThrow('Missing release card')
  })

  it('rejects missing, unknown and incomplete source audits', () => {
    expect(() => validateInitialEffectAudits([])).toThrow()
    expect(() => validateInitialEffectAudits([{ legacyName: '不存在', cardId: 'missing', fields: {}, steps: {} }])).toThrow()
    expect(() => validateInitialEffectAudits([{ legacyName: '毕方', cardId: 'initial:bifang', fields: {}, steps: {} }])).toThrow()
  })
})

it('accepts the four audited entries while still rejecting missing fields and steps', () => {
  const audits: import('../../src/deck-catalog/effect-definitions').EffectAudit[] = [
    { legacyName: '传讯', cardId: 'initial:chuanxun', fields: { effect: { kind: 'effect' as const, reference: 'play:draw' } }, steps: { effect: 'play:0:draw' } },
    { legacyName: '离火', cardId: 'initial:lihuo', fields: { effect: { kind: 'effect' as const, reference: 'play:damage-unit' } }, steps: { effect: 'play:0:damage-unit' } },
    { legacyName: '星火', cardId: 'initial:xinghuo', fields: { effect: { kind: 'effect' as const, reference: 'play:look-pick' } }, steps: { 'effect.0': 'play:0:look-pick' } },
    { legacyName: '蓄势', cardId: 'initial:xushi', fields: { effect: { kind: 'effect' as const, reference: 'play:hand-cost' } }, steps: { 'effect.0': 'play:0:hand-cost', 'effect.1': 'play:0.0:draw' } },
  ]
  const approved = audits.map(audit => ({ ...audit, sourceDigest: sources.find(source => source.name === audit.legacyName)?.sourceDigest, approvedDefinitions: initialEffectDefinitions.filter(item => item.cardId === audit.cardId).map(({ trigger, timing, steps }) => ({ trigger, ...(timing === undefined ? {} : { timing }), steps: structuredClone(steps) })) }))
  expect(() => validateInitialEffectAudits(approved)).toThrow('Initial effect migration incomplete: 125 cards')
  expect(() => validateInitialEffectAudits([{ ...approved[0], fields: {} }])).toThrow('Unreviewed rules field')
  expect(() => validateInitialEffectAudits([{ ...approved[3], steps: { 'effect.0': 'play:0:hand-cost' } }])).toThrow('Unreviewed legacy step')
  const definitions = initialEffectDefinitions as import('../../src/deck-catalog/effect-definitions').InitialEffectDefinition[]
  const index = definitions.findIndex(item => item.cardId === 'initial:lihuo')
  const original = definitions[index]
  try {
    definitions[index] = { ...original, steps: [{ type: 'damage-unit', amount: 6, target: 'enemy' }] }
    expect(() => validateInitialEffectAudits(approved)).toThrow('Changed audited definition: 离火')
    definitions[index] = { ...original, steps: [{ type: 'damage-unit', amount: 5, target: 'any' }] }
    expect(() => validateInitialEffectAudits(approved)).toThrow('Changed audited definition: 离火')
  } finally { definitions[index] = original }
})
