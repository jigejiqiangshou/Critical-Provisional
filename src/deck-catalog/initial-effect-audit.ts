import { getRuleCapabilities, officialRules } from '../match/official-rules'
import { officialCardData, OFFICIAL_RULES_VERSION } from '../match/official-state'
import type { OfficialCardData, OfficialEffect } from '../match/official-state'
import type { Card } from './catalog'
import type { InitialEffectDefinition } from './effect-definitions'
import legacySources from './legacy-card-sources.json'

type Definition = Pick<InitialEffectDefinition, 'trigger' | 'timing' | 'steps'>
type RuleMapping = { readonly kind: 'effect' | 'core'; readonly reference: string }

export interface EffectAudit {
  readonly legacyName: string
  readonly cardId: string
  readonly sourceDigest?: string
  readonly approvedDefinitions?: readonly Definition[]
  readonly fields: Readonly<Record<string, RuleMapping>>
  /** References use trigger:index[.childIndex...]:type. A legacy step can expand into multiple core steps. */
  readonly steps: Readonly<Record<string, string | readonly string[]>>
}

interface LegacySource {
  readonly name: string
  readonly line2d: number
  readonly line3d: number
  readonly ruleFields: readonly string[]
  readonly sourceSteps: readonly { readonly path: string; readonly type: string }[]
  readonly declaration: Readonly<Record<string, unknown>>
  readonly sourceDigest: string
}

const sources = new Map<string, LegacySource>(legacySources.map(source => [source.name, source]))
const sourcePages = {
  'quote/临界·模块化·2D版.html': 'line2d',
  'quote/临界·模块化·3D版.html': 'line3d',
} as const
const trapTriggers: Readonly<Record<string, string>> = {
  attackCore: 'attack-core', attackUnit: 'attack-unit', enter: 'enemy-enter',
  spellCast: 'enemy-spell', spellTarget: 'enemy-targeted-spell', attacking: 'enemy-attacking',
}
const entryPaths = ['effect', 'enter', 'deathrattle', 'skill.effect', 'trap.effect', 'passive']

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined
}

function sameValue(actual: unknown, expected: unknown): boolean {
  if (actual === expected) return true
  if (Array.isArray(actual) && Array.isArray(expected)) {
    return actual.length === expected.length && actual.every((value, index) => sameValue(value, expected[index]))
  }
  const left = record(actual)
  const right = record(expected)
  return !!left && !!right && Object.keys(left).length === Object.keys(right).length &&
    Object.keys(left).every(key => Object.hasOwn(right, key) && sameValue(left[key], right[key]))
}

function definitionPath(definition: InitialEffectDefinition, source: LegacySource): string {
  for (const [page, line] of Object.entries(sourcePages)) {
    const prefix = `${page}:${source[line]} `
    if (!definition.source.startsWith(prefix)) continue
    const path = definition.source.slice(prefix.length)
    if (entryPaths.some(entry => path === entry || path.startsWith(entry + '.')) &&
      source.sourceSteps.some(step => step.path === path || step.path.startsWith(path + '.'))) return path
  }
  throw new TypeError(`Invalid legacy source declaration: ${source.name} (${definition.source})`)
}

function verifyTrigger(definition: InitialEffectDefinition, path: string, source: LegacySource): void {
  const field = path.split('.')[0]
  const trigger = definition.trigger
  const fixed: Readonly<Record<string, string>> = {
    effect: 'play', enter: 'enter', deathrattle: 'death', skill: 'skill',
  }
  if (Object.hasOwn(fixed, field) && fixed[field] === trigger) return
  if (field === 'trap') {
    const legacyTrigger = record(source.declaration.trap)?.trigger
    if (typeof legacyTrigger === 'string' && Object.hasOwn(trapTriggers, legacyTrigger) &&
      trigger === trapTriggers[legacyTrigger]) return
  }
  if (field === 'passive') {
    const passive = record(source.declaration.passive)?.type
    if (passive === 'bonusCore' && trigger === 'attack-core') return
    if (passive === 'preStrike' && (trigger === 'attack-core' || trigger === 'attack-unit')) return
  }
  throw new TypeError(`Unsupported source trigger: ${source.name}.${path} (${trigger})`)
}

type Parameter = (value: unknown) => boolean
const integer: Parameter = value => typeof value === 'number' && Number.isSafeInteger(value)
const positive: Parameter = value => integer(value) && (value as number) > 0
const boolean: Parameter = value => typeof value === 'boolean'
const oneOf = (...allowed: string[]): Parameter => value => typeof value === 'string' && allowed.includes(value)
const target = oneOf('any', 'own', 'enemy')
const attributes = ['朱雀', '玄武', '白虎', '青龙', '中立', '百川']
const attr = oneOf(...attributes)
const keywords = ['突袭', '隐匿', '护盾', '穿透', '守护', '进化', '遗蜕']
const keyword = oneOf(...keywords)
const cardName: Parameter = value => typeof value === 'string' && sources.has(value)
const names: Parameter = value => Array.isArray(value) && value.length > 0 &&
  value.every(cardName) && new Set(value).size === value.length

const amount = { amount: positive }
const targeted = { target }
const effectParameters: Readonly<Record<string, {
  readonly required: Readonly<Record<string, Parameter>>
  readonly optional?: Readonly<Record<string, Parameter>>
}>> = {
  'damage-unit': { required: { ...amount, target }, optional: { pierce: boolean, requiresShield: boolean } },
  'draw-if-killed': { required: amount },
  'draw-by-deck-total': { required: { base: positive, divisor: positive, cap: positive } },
  'draw-if-discarded-unit': { required: amount },
  'buff-if-discarded-attribute': { required: { attr, ...amount } },
  'pierce-unit': { required: { target: oneOf('own') } },
  'dispel-unit': { required: { target: oneOf('any') } },
  'damage-all-enemies': { required: { ...amount, pierce: boolean } },
  'destroy-unit': { required: targeted },
  'stun-unit': { required: targeted },
  'immunize-unit': { required: targeted },
  'shield-unit': { required: { ...amount, target } },
  'buff-unit': { required: { target, attack: integer, health: integer }, optional: { rush: boolean, attr } },
  'shield-all-own': { required: { ...amount, excludeSource: boolean } },
  'lock-field': { required: { attr } },
  'lock-own-attacks': { required: {} },
  'lock-next-ap': { required: {} },
  'discard-hand': { required: amount },
  'discard-all-hand': { required: {} },
  'recover-discard': { required: amount, optional: { kind: oneOf('spell'), canPass: boolean } },
  'hand-cost': {
    required: { ...amount, canPass: boolean, onSelect: value => Array.isArray(value) && value.length > 0 },
  },
  'pay-life': { required: { amount: value => value === 'half' || positive(value) } },
  'look-pick': { required: { top: positive }, optional: { kind: oneOf('unit'), attr, canPass: boolean } },
  'search-deck': {
    required: amount,
    optional: { kind: oneOf('unit', 'spell'), attr, names, canPass: boolean, evoStage: positive,
      evoStageMin: positive, attackMin: positive, healthMin: positive, keyword },
  },
  'draw': { required: amount },
  'register-death-attack-bonus': { required: amount },
  'ice-draw-pick': { required: amount },
  'heal-core': { required: amount },
  'shield-core': { required: amount },
  'bonus-core-attack': { required: amount },
  'pre-strike': { required: amount },
  'cancel-attack': { required: {} },
  'cancel-spell': { required: {} },
}

function verifyParameters(
  data: Record<string, unknown>,
  required: Readonly<Record<string, Parameter>>,
  optional: Readonly<Record<string, Parameter>>,
): boolean {
  return Object.entries(required).every(([key, verify]) => Object.hasOwn(data, key) && verify(data[key])) &&
    Object.entries(data).every(([key, value]) =>
      Object.hasOwn(required, key) || (Object.hasOwn(optional, key) && optional[key](value)))
}

interface Registration {
  readonly definition: InitialEffectDefinition
  readonly path: string
  readonly steps: ReadonlyMap<string, OfficialEffect>
}

function verifySteps(definition: InitialEffectDefinition, path: string, effects: ReadonlySet<string>) {
  const steps = new Map<string, OfficialEffect>()
  function visit(list: readonly OfficialEffect[], prefix = '') {
    if (!Array.isArray(list) || !list.length) throw new TypeError(`Missing effect steps: ${definition.legacyName}`)
    for (let index = 0; index < list.length; index++) {
      const step = list[index]
      const parsed = record(step)
      const type = parsed?.type
      if (typeof type !== 'string' || !effects.has(type) || !Object.hasOwn(effectParameters, type)) {
        throw new TypeError(`Unimplemented effect: ${String(type)}`)
      }
      const { type: _type, ...parameters } = parsed!
      const schema = effectParameters[type]
      if (!verifyParameters(parameters, schema.required, schema.optional ?? {})) {
        throw new TypeError(`Invalid effect parameters: ${definition.legacyName}.${type}`)
      }
      const trigger = definition.trigger as string
      if (path === 'passive' && (prefix || !['pre-strike', 'bonus-core-attack'].includes(type))) {
        throw new TypeError(`Unsupported passive step: ${definition.legacyName}.${type}`)
      }
      if ((type === 'pre-strike' && (path !== 'passive' || !['attack-core', 'attack-unit'].includes(trigger))) ||
          (type === 'bonus-core-attack' && (path !== 'passive' || trigger !== 'attack-core')) ||
          (type === 'cancel-attack' && !['attack-core', 'attack-unit', 'enemy-attacking'].includes(trigger)) ||
          (type === 'cancel-spell' && !['enemy-spell', 'enemy-targeted-spell'].includes(trigger))) {
        throw new TypeError(`Unsupported effect context: ${definition.legacyName}.${type}`)
      }
      const stepIndex = `${prefix}${index}`
      steps.set(`${trigger}:${stepIndex}:${type}`, step)
      if (step.type === 'hand-cost') visit(step.onSelect, stepIndex + '.')
    }
  }
  visit(definition.steps)
  return steps
}

const coreFields = new Set(['kw', 'shield', 'evolveFrom', 'evoStage', 'summonCondition', 'once'])

function expectedCoreField(
  field: string, source: LegacySource, idsByName: ReadonlyMap<string, string>, registrations: readonly Registration[],
): unknown {
  const value = source.declaration[field]
  switch (field) {
    case 'evolveFrom': {
      const legacyNames = Array.isArray(value) ? value : [value]
      const ids = legacyNames.map((name: string) => idsByName.get(name))
      if (ids.every(id => id !== undefined)) return ids
      break
    }
    case 'kw':
      if (Array.isArray(value) && value.length > 0 && value.every(word => keyword(word)) &&
          (!value.includes('进化') || source.ruleFields.includes('evolveFrom')) &&
          (!value.includes('护盾') || source.ruleFields.includes('shield')) &&
          (!value.includes('遗蜕') || registrations.some(row => row.definition.trigger === 'death'))) return value
      break
    case 'shield':
    case 'evoStage':
      if (positive(value)) return value
      break
    case 'once':
      if (value === 'sameName') return true
      break
    case 'summonCondition': {
      const conditions: Readonly<Record<string, Readonly<Record<string, Parameter>>>> = {
        ownUnits: { attr, n: positive },
        ownUnitName: { name: cardName, n: positive },
        ownGrave: { n: positive },
        coreHpAtMost: { n: positive },
        noOtherOwnUnits: {},
        lifeBehind: {},
      }
      const condition = record(value)
      if (!condition) break
      const { type, ...parameters } = condition
      if (typeof type === 'string' && Object.hasOwn(conditions, type) &&
        verifyParameters(parameters, conditions[type], {})) return value
      break
    }
  }
  throw new TypeError(`Unsupported core rule: ${source.name}.${field}`)
}

const cardRuntimeFields = {
  kw: 'keywords', shield: 'shield', evolveFrom: 'evolveFrom', evoStage: 'evoStage',
  summonCondition: 'summonCondition', once: 'oncePerTurn',
} as const satisfies Record<string, keyof OfficialCardData>

const legacyStepTypes: Readonly<Record<string, readonly string[]>> = {
  aoe: ['damage-all-enemies'], aoePierce: ['damage-all-enemies'],
  bcIceDrawPick: ['ice-draw-pick'], bonusCore: ['bonus-core-attack'],
  buffUnit: ['buff-unit'], cancel: ['cancel-attack'], cancelSpell: ['cancel-spell'],
  condBuff: ['buff-if-discarded-attribute'], condDraw: ['draw-if-discarded-unit'],
  deathAtkBuff: ['register-death-attack-bonus'], destroyUnit: ['destroy-unit'],
  discard: ['discard-hand', 'hand-cost'], discardHand: ['discard-all-hand'], dispel: ['dispel-unit'],
  draw: ['draw'], drawByPool: ['draw-by-deck-total'], drawIfKill: ['draw-if-killed'],
  graveRecover: ['recover-discard'], heal: ['heal-core'], healShieldCore: ['heal-core', 'shield-core'],
  immune: ['immunize-unit'], lock: ['lock-next-ap'], look: ['look-pick'],
  payLife: ['pay-life'], payLifeHalf: ['pay-life'], pierceBuff: ['pierce-unit'], preStrike: ['pre-strike'],
  rushAtk: ['buff-unit'], search: ['search-deck'], shieldAll: ['shield-all-own'],
  shieldAllOthers: ['shield-all-own'], shieldUnit: ['shield-unit'],
  stun: ['stun-unit'], stunAttack: ['stun-unit'], stunAttacker: ['stun-unit'],
  unit: ['damage-unit'], vsShieldUnit: ['damage-unit'],
}

function declarationAt(source: LegacySource, path: string): unknown {
  return path.split('.').reduce<unknown>((value, key) => {
    if (Array.isArray(value)) return value[Number(key)]
    const node = record(value)
    return node && Object.hasOwn(node, key) ? node[key] : undefined
  }, source.declaration)
}

function verifyStepOrigin(source: LegacySource, path: string, step: OfficialEffect): boolean {
  const legacy = record(declarationAt(source, path))
  const type = legacy?.type
  if (typeof type !== 'string' || !Object.hasOwn(legacyStepTypes, type) ||
      !legacyStepTypes[type].includes(step.type)) return false
  if (type === 'payLifeHalf') return step.type === 'pay-life' && step.amount === 'half'
  if (typeof legacy?.n === 'number' && 'amount' in step) return step.amount === legacy.n
  return true
}

function verifyCard(
  card: Card, source: LegacySource, definitions: readonly Definition[],
  registrations: readonly Registration[], idsByName: ReadonlyMap<string, string>,
): void {
  const data = officialCardData(card)
  const { type, attr, atk, hp, divine } = source.declaration
  if (card.name !== source.name || card.kind !== type || card.flagship !== !!divine ||
      !sameValue(data.attr, attr) || !sameValue(data.attack, atk) || !sameValue(data.health, hp) ||
      !sameValue(data.effects ?? [], definitions)) {
    throw new TypeError(`Release card differs from its audited definition: ${source.name}`)
  }
  for (const [field, key] of Object.entries(cardRuntimeFields)) {
    const expected = source.ruleFields.includes(field) ? expectedCoreField(field, source, idsByName, registrations) : undefined
    if (!sameValue(data[key], expected)) throw new TypeError(`Unverified core rule parameters: ${source.name}.${field}`)
  }
  const skill = record(source.declaration.skill)
  const expectedSkill = skill && {
    id: skill.name,
    ...(skill.oncePerTurn === undefined ? {} : { oncePerTurn: skill.oncePerTurn }),
    ...(skill.lock === undefined ? {} : { lock: skill.lock }),
  }
  if (!sameValue(data.skill, expectedSkill)) throw new TypeError(`Unverified skill parameters: ${source.name}`)
}

function verifyCoverage(audit: EffectAudit, source: LegacySource, registrations: readonly Registration[]) {
  if (!sameValue(Object.keys(audit.fields).sort(), [...source.ruleFields].sort())) {
    throw new TypeError(`Unreviewed rules field: ${source.name}`)
  }
  const requiredSteps = source.sourceSteps.filter(({ path }) => !coreFields.has(path.split('.')[0]))
  if (!sameValue(Object.keys(audit.steps).sort(), requiredSteps.map(step => step.path).sort())) {
    throw new TypeError(`Unreviewed legacy step: ${source.name}`)
  }
  const used = new Set<string>()
  for (const [path, references] of Object.entries(audit.steps)) {
    const values = typeof references === 'string' ? [references] : references
    if (!values.length) throw new TypeError(`Unimplemented legacy step: ${source.name}.${path}`)
    for (const reference of values) {
      const row = registrations.find(row => row.steps.has(reference) &&
        (path === row.path || path.startsWith(row.path + '.')))
      const step = row?.steps.get(reference)
      if (!step || used.has(reference) || !verifyStepOrigin(source, path, step)) {
        throw new TypeError(`Unimplemented legacy step: ${source.name}.${path}`)
      }
      used.add(reference)
    }
  }
  for (const [field, mapping] of Object.entries(audit.fields)) {
    if (mapping.kind === 'core' && mapping.reference === field && coreFields.has(field)) continue
    if (mapping.kind !== 'effect' || coreFields.has(field)) throw new TypeError(`Unverified core rule: ${mapping.reference}`)
    const supplemental = field === 'fieldLock' ? 'lock-field' : field === 'selfAttackLock' ? 'lock-own-attacks' : null
    const [trigger, type, extra] = mapping.reference.split(':')
    const match = registrations.find(row => row.definition.trigger === trigger &&
      (field === row.path.split('.')[0] || supplemental && row.path.split('.')[0] === 'effect') &&
      row.definition.steps.some(step => step.type === type))
    if (!match || extra !== undefined) throw new TypeError(`Unimplemented effect mapping: ${source.name}.${field}`)
    if (supplemental) {
      const entry = [...match.steps].find(([, step]) =>
        (field === 'fieldLock' && step.type === 'lock-field' && step.attr === source.declaration.fieldLock) ||
        (field === 'selfAttackLock' && step.type === 'lock-own-attacks' && source.declaration.selfAttackLock === true))
      if (!entry || type !== supplemental || used.has(entry[0])) {
        throw new TypeError(`Unimplemented legacy rule field: ${source.name}.${field}`)
      }
      used.add(entry[0])
    }
  }
  if (registrations.some(row => [...row.steps.keys()].some(reference => !used.has(reference)))) {
    throw new TypeError(`Effect step lacks legacy provenance: ${source.name}`)
  }
}

/** Validate the effect inventory against the exact version and cards consumed by the release builder. */
export function validateInitialEffectAudits(
  audits: readonly EffectAudit[],
  definitions: readonly InitialEffectDefinition[],
  cards?: readonly Card[],
  rulesVersion = OFFICIAL_RULES_VERSION,
): void {
  const capabilities = getRuleCapabilities(rulesVersion)
  if (!capabilities || rulesVersion !== officialRules.version ||
    record(officialRules.artifact)?.capabilities !== capabilities) {
    throw new TypeError('Initial rules version is unavailable')
  }
  const triggers = new Set<string>(capabilities.triggers)
  const effects = new Set<string>(capabilities.effects)
  const idsByName = new Map<string, string>()
  const namesById = new Map<string, string>()
  const registerId = (name: string, id: string) => {
    if (!sources.has(name)) throw new TypeError(`Unknown legacy card: ${name}`)
    if (!/^initial:[a-z0-9][a-z0-9-]*$/.test(id) ||
        (namesById.has(id) && namesById.get(id) !== name) ||
        (idsByName.has(name) && idsByName.get(name) !== id)) throw new TypeError(`Conflicting stable ID: ${id}`)
    idsByName.set(name, id)
    namesById.set(id, name)
  }
  const byName = new Map<string, Registration[]>()
  for (const definition of definitions) {
    registerId(definition.legacyName, definition.cardId)
    if (!triggers.has(definition.trigger)) throw new TypeError(`Unknown trigger: ${definition.trigger}`)
    const path = definitionPath(definition, sources.get(definition.legacyName)!)
    verifyTrigger(definition, path, sources.get(definition.legacyName)!)
    if (definition.timing !== undefined && definition.timing !== 'immediate' &&
        !(definition.timing === 'after-action' && definition.trigger === 'death')) {
      throw new TypeError(`Unsupported effect timing: ${definition.legacyName}`)
    }
    const rows = byName.get(definition.legacyName) ?? []
    if (rows.some(row => row.definition.trigger === definition.trigger)) {
      throw new TypeError(`Duplicate effect registration: ${definition.cardId}|${definition.trigger}`)
    }
    rows.push({ definition, path, steps: verifySteps(definition, path, effects) })
    byName.set(definition.legacyName, rows)
  }
  const audited = new Set<string>()
  for (const audit of audits) {
    registerId(audit.legacyName, audit.cardId)
    if (audited.has(audit.legacyName)) throw new TypeError('Invalid initial effect audit coverage')
    audited.add(audit.legacyName)
  }
  const cardsById = new Map<string, Card>()
  for (const card of cards ?? []) {
    registerId(card.name, card.id)
    if (cardsById.has(card.id)) throw new TypeError(`Duplicate release card: ${card.id}`)
    cardsById.set(card.id, card)
  }
  for (const audit of audits) {
    const source = sources.get(audit.legacyName)!
    const rows = byName.get(audit.legacyName) ?? []
    const approved = rows.map(({ definition: { trigger, timing, steps } }) =>
      ({ trigger, ...(timing === undefined ? {} : { timing }), steps }))
    if (!sameValue(approved, audit.approvedDefinitions)) throw new TypeError(`Changed audited definition: ${source.name}`)
    verifyCoverage(audit, source, rows)
    if (audit.sourceDigest !== source.sourceDigest) throw new TypeError(`Changed audited legacy declaration: ${source.name}`)
    const card = cardsById.get(audit.cardId)
    if (card) verifyCard(card, source, approved, rows, idsByName)
    else if (source.ruleFields.some(field => field === 'skill' || coreFields.has(field))) {
      throw new TypeError(`Unverified core rule data: ${source.name}`)
    }
  }
  const incomplete = sources.size - audited.size
  if (incomplete) throw new TypeError(`Initial effect migration incomplete: ${incomplete} cards`)
  if (cardsById.size !== sources.size) throw new TypeError('Initial release cards are required for final effect verification')
}
