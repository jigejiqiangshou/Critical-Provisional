import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { expect, it } from 'vitest'
import { assertInitialEffectsReady, initialEffectDefinitions, validateInitialEffectAudits } from '../../src/deck-catalog/effect-definitions'
import type { InitialEffectDefinition } from '../../src/deck-catalog/effect-definitions'
import sources from '../../src/deck-catalog/legacy-card-sources.json'

it('independently compares the generated inventory with both original pages', () => {
  for (const edition of ['2D', '3D'] as const) {
    const html = readFileSync(new URL(`../../quote/临界·模块化·${edition}版.html`, import.meta.url), 'utf8')
    const entries: { name: string; line: number; fields: string[] }[] = []
    for (const [index, line] of html.split('\n').entries()) {
      if (!line.trimStart().startsWith('addCard(')) continue
      runInNewContext(line, { addCard: (card: Record<string, unknown>) => entries.push({
        name: String(card.name), line: index + 1,
        fields: Object.keys(card).filter(key => !['name', 'attr', 'type', 'atk', 'hp', 'text'].includes(key)),
      }) }, { timeout: 1000 })
    }
    expect(sources).toHaveLength(129)
    expect(sources.map(row => ({ name: row.name, line: edition === '2D' ? row.line2d : row.line3d, fields: row.ruleFields })))
      .toEqual(entries)
  }
})

it('traces every current registration to the exact legacy declaration and rules-bearing field', () => {
  const byName = new Map(sources.map(row => [row.name, row]))
  for (const definition of initialEffectDefinitions) {
    const row = byName.get(definition.legacyName)
    if (!row) throw new Error(`Unknown legacy source for ${definition.cardId}`)
    const [, line, field] = /^quote\/临界·模块化·2D版\.html:(\d+) (\S+)$/.exec(definition.source) ?? []
    expect(Number(line), definition.cardId).toBe(row.line2d)
    const paths = [...row.ruleFields, ...row.sourceSteps.map(step => step.path)]
    expect(paths.some(path => path === field || path.startsWith(field + '.')), definition.cardId).toBe(true)
  }
})

it.each([
  ['unrecognized trigger', { trigger: 'not-a-trigger' }, 'Unknown trigger'],
  ['unimplemented effect', { steps: [{ type: 'not-an-effect' }] }, 'Unimplemented effect'],
  ['unknown source card', { legacyName: 'not-a-card' }, 'Unknown legacy card'],
  ['stable ID assigned to another card', { cardId: initialEffectDefinitions[1].cardId }, 'Conflicting stable ID'],
  ['another stable ID for same card', { cardId: 'different-id' }, 'Conflicting stable ID'],
])('rejects %s before reporting incomplete coverage', (_name, patch, message) => {
  const list = initialEffectDefinitions as InitialEffectDefinition[]
  const original = list[0]
  list[0] = { ...original, ...patch } as InitialEffectDefinition
  try { expect(() => assertInitialEffectsReady()).toThrow(message) } finally { list[0] = original }
})

it('rejects incomplete fields, missing mappings and unverified core references in individual audits', () => {
  const approvedDefinitions = initialEffectDefinitions.filter(item => item.cardId === 'initial:yanwen').map(({ trigger, timing, steps }) => ({ trigger, ...(timing === undefined ? {} : { timing }), steps }))
  const sourceDigest = sources.find(source => source.name === '炎纹')?.sourceDigest
  const steps = { 'effect.0': 'play:0:damage-unit', 'effect.1': 'play:1:draw' }
  const audit = { legacyName: '炎纹', cardId: 'initial:yanwen', approvedDefinitions, sourceDigest, fields: {}, steps } as const
  expect(() => validateInitialEffectAudits([audit])).toThrow('Unreviewed rules field')
  expect(() => validateInitialEffectAudits([{ ...audit, fields: { effect: { kind: 'effect', reference: 'play:unimplemented' } } }]))
    .toThrow('Unimplemented effect mapping')
  expect(() => validateInitialEffectAudits([{ ...audit, fields: { effect: { kind: 'core', reference: 'fake' } } }]))
    .toThrow('Unverified core rule')
  expect(() => validateInitialEffectAudits([{ ...audit, fields: { effect: { kind: 'effect', reference: '' } } }]))
    .toThrow('Unimplemented effect mapping')
  const validField = { effect: { kind: 'effect' as const, reference: 'play:damage-unit' } }
  expect(() => validateInitialEffectAudits([{ ...audit, fields: validField, sourceDigest: 'stale-source-digest' }]))
    .toThrow('Changed audited legacy declaration')
  expect(() => validateInitialEffectAudits([{ ...audit, fields: validField, steps: { 'effect.0': 'play:0:damage-unit' } }]))
    .toThrow('Unreviewed legacy step')
  expect(() => validateInitialEffectAudits([{ ...audit, fields: validField, steps: {
    'effect.0': 'play:0:damage-unit', 'effect.1': 'play:0:damage-unit' } }]))
    .toThrow('Unimplemented legacy step')
  expect(() => validateInitialEffectAudits([{ ...audit, fields: validField, steps: {
    'effect.0': 'play:0:damage-unit', 'effect.1': 'play:1:draw' } }]))
    .toThrow('Initial effect migration incomplete: 128 cards')
})

it('audits nested hand-cost continuation steps individually', () => {
  const approvedDefinitions = initialEffectDefinitions.filter(item => item.cardId === 'initial:fenghuoling').map(({ trigger, timing, steps }) => ({ trigger, ...(timing === undefined ? {} : { timing }), steps }))
  const audit = { legacyName: '烽火令', cardId: 'initial:fenghuoling', approvedDefinitions,
    sourceDigest: sources.find(source => source.name === '烽火令')?.sourceDigest,
    fields: { effect: { kind: 'effect' as const, reference: 'play:hand-cost' } }, steps: {} }
  expect(() => validateInitialEffectAudits([{ ...audit, steps: { 'effect.0': 'play:0:hand-cost' } }]))
    .toThrow('Unreviewed legacy step')
  expect(() => validateInitialEffectAudits([{ ...audit, steps: {
    'effect.0': 'play:0:hand-cost', 'effect.1': 'play:0.0:draw' } }]))
    .toThrow('Unimplemented legacy step')
  expect(() => validateInitialEffectAudits([{ ...audit, steps: {
    'effect.0': 'play:0:hand-cost', 'effect.1': 'play:0:hand-cost' } }]))
    .toThrow('Unimplemented legacy step')
  expect(() => validateInitialEffectAudits([{ ...audit, steps: {
    'effect.0': 'play:0:hand-cost', 'effect.1': 'play:0.0:search-deck' } }]))
    .toThrow('Initial effect migration incomplete: 128 cards')
})

it('rejects a forged lookup filter even when the audit repeats the changed definition', () => {
  const definitions = initialEffectDefinitions as InitialEffectDefinition[]
  const index = definitions.findIndex(item => item.cardId === 'initial:xinghuo')
  const original = definitions[index]
  const forged = { ...original, steps: [{ type: 'look-pick', top: 2, kind: 'unit', canPass: true }] } as const
  definitions[index] = forged
  const source = sources.find(item => item.name === '星火')
  try {
    expect(() => validateInitialEffectAudits([{
      legacyName: '星火', cardId: forged.cardId, sourceDigest: source?.sourceDigest,
      approvedDefinitions: [{ trigger: forged.trigger, steps: forged.steps }],
      fields: { effect: { kind: 'effect', reference: 'play:look-pick' } },
      steps: { 'effect.0': 'play:0:look-pick' },
    }])).toThrow('Unimplemented legacy step: 星火.effect.0')
  } finally { definitions[index] = original }
})
