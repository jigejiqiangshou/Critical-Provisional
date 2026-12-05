import { getRuleCapabilities, officialRules } from '../match/official-rules'
import { officialCardData, OFFICIAL_RULES_VERSION } from '../match/official-state'
import type { OfficialEffect } from '../match/official-state'
import type { Card } from './catalog'
import type { InitialEffectDefinition } from './effect-definitions'
import { legacyAttributes, legacyCoreFields, resolveInitialEffectCoreFields, supportedLegacyKeywords } from './initial-effect-core-fields'
import { activationFields, isLegacyBoardPassive, verifyInitialBoardPassives, verifyInitialEffectActivation } from './initial-effect-activations'
import type { InitialEffectActivations } from './initial-effect-activations'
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
  spellCast: 'enemy-spell', spellTarget: 'enemy-targeted-spell', attacking: 'enemy-attacking', coreDamaged: 'core-damaged',
}
const entryPaths = ['effect', 'enter', 'deathrattle', 'skill.effect', 'trap.effect', 'passive', 'onEvent.effect']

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
    if (path === 'overheat' && positive(source.declaration.overheat)) return path
    if (path === 'fieldLock' && source.declaration.type === 'unit' && attr(source.declaration.fieldLock)) return path
    if (entryPaths.some(entry => path === entry || path.startsWith(entry + '.')) &&
      source.sourceSteps.some(step => step.path === path || step.path.startsWith(path + '.'))) return path
  }
  throw new TypeError(`Invalid legacy source declaration: ${source.name} (${definition.source})`)
}

function verifyTrigger(definition: InitialEffectDefinition, path: string, source: LegacySource): void {
  const field = path.split('.')[0]
  const trigger: string = definition.trigger
  const fixed: Readonly<Record<string, string>> = {
    effect: 'play', enter: 'enter', deathrattle: 'death', skill: 'skill',
  }
  if (Object.hasOwn(fixed, field) && fixed[field] === trigger) return
  if (field === 'trap') {
    const trap = record(source.declaration.trap)
    const legacyTrigger = trap?.trigger
    if (legacyTrigger === 'attackCore' && trap?.side === 'own') {
      if (trigger === 'own-attack-settled') return
    } else if (typeof legacyTrigger === 'string' && Object.hasOwn(trapTriggers, legacyTrigger) &&
      trigger === trapTriggers[legacyTrigger]) return
  }
  if (field === 'passive') {
    const passive = record(source.declaration.passive)?.type
    if (passive === 'bonusCore' && trigger === 'attack-core') return
    if ((passive === 'preStrike' || passive === 'bonusVsShield') && trigger === 'attack-unit') return
  }
  if (field === 'onEvent') {
    const event = record(source.declaration.onEvent)
    if (event?.trigger === 'unitDeath' && event.side === 'own') {
      const type = record(event.effect)?.type
      if ((type === 'unit' && trigger === 'death') || (type === 'bcDeadToIce' && trigger === 'own-unit-died')) return
    }
  }
  if (field === 'overheat' && trigger === 'after-attack') return
  if (field === 'fieldLock' && trigger === 'enter') return
  throw new TypeError(`Unsupported source trigger: ${source.name}.${path} (${trigger})`)
}

type Parameter = (value: unknown) => boolean
const integer: Parameter = value => typeof value === 'number' && Number.isSafeInteger(value)
const positive: Parameter = value => integer(value) && (value as number) > 0
const boolean: Parameter = value => typeof value === 'boolean'
const oneOf = (...allowed: string[]): Parameter => value => typeof value === 'string' && allowed.includes(value)
const target = oneOf('any', 'own', 'enemy')
const targetOrSource = oneOf('any', 'own', 'enemy', 'source')
const attr = oneOf(...legacyAttributes)
const keyword = oneOf(...supportedLegacyKeywords)
const cardName: Parameter = value => typeof value === 'string' && sources.has(value)
const names: Parameter = value => Array.isArray(value) && value.length > 0 &&
  value.every(cardName) && new Set(value).size === value.length

const amount = { amount: positive }
const targeted = { target }
const zone = oneOf('deck', 'hand', 'discard', 'ice')
const effectParameters: Readonly<Record<string, {
  readonly required: Readonly<Record<string, Parameter>>
  readonly optional?: Readonly<Record<string, Parameter>>
}>> = {
  'damage-unit': { required: { ...amount, target: targetOrSource }, optional: { pierce: boolean, requiresShield: boolean } },
  'draw-if-killed': { required: amount, optional: { requiresEffectQueue: boolean } },
  'draw-by-deck-total': { required: { base: positive, divisor: positive, cap: positive } },
  'draw-if-discarded-unit': { required: amount },
  'buff-if-discarded-attribute': { required: { attr, ...amount } },
  'pierce-unit': { required: { target: oneOf('own') } },
  'dispel-unit': { required: { target: oneOf('any') } },
  'damage-all-enemies': { required: { ...amount, pierce: boolean } },
  'destroy-unit': { required: targeted },
  'stun-unit': { required: targeted, optional: { requiresTarget: boolean } },
  'immunize-unit': { required: targeted },
  'shield-unit': { required: { ...amount, target } },
  'buff-unit': { required: { target: targetOrSource, attack: integer, health: integer }, optional: { rush: boolean, attr } },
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
      evoStageMin: positive, attackMin: positive, healthMin: positive, keyword, noTier: boolean },
  },
  'draw': { required: amount },
  'register-death-attack-bonus': { required: amount },
  'ice-draw-pick': { required: amount },
  'heal-core': { required: amount },
  'shield-core': { required: amount },
  'bonus-core-attack': { required: amount },
  'pre-strike': { required: amount },
  'bonus-vs-shield': { required: amount },
  'borrow-might': { required: { draw: positive } },
  'gathering-tide': { required: { per: positive, cap: positive } },
  'discard-units-for-buff': { required: { min: positive, per: positive } },
  'cancel-attack': { required: {} },
  'cancel-spell': { required: {} },
  'reflect-core-damage': { required: amount },
  'prevent-core-damage': { required: amount },
  'damage-core-per-discarded-unit': { required: {} },
  'move-zone-cards': {
    required: { from: zone, to: zone, amount: value => positive(value) || value === 'all' },
    optional: { choose: boolean, nonAce: boolean, shuffle: boolean, requiredForFollowingSteps: boolean },
  },
  'ice-play-pulse': { required: {} },
  'ice-buff-source': { required: { per: positive, attack: positive, health: positive } },
  'draw-per-ice': { required: { per: positive, cap: positive } },
  'bounce-enemy-board': { required: {} },
  'stow-dead-unit': { required: { draw: positive } },
  'damage-highest-enemy': { required: amount },
  'grant-attack-pierce': { required: { attr } },
  'register-draw-on-play': { required: {} },
  'draw-and-play-into-ice': { required: amount },
  'place-unit-from-zone': { required: { ...amount, from: oneOf('deck', 'discard'), canPass: boolean } },
  'steal-unit': { required: { target: oneOf('enemy') } },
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
      if (path === 'passive' && (prefix || !['pre-strike', 'bonus-core-attack', 'bonus-vs-shield'].includes(type))) {
        throw new TypeError(`Unsupported passive step: ${definition.legacyName}.${type}`)
      }
      if (((type === 'pre-strike' || type === 'bonus-vs-shield') && (path !== 'passive' || trigger !== 'attack-unit')) ||
          (type === 'bonus-core-attack' && (path !== 'passive' || trigger !== 'attack-core')) ||
          (type === 'cancel-attack' && !['attack-core', 'attack-unit', 'enemy-attacking'].includes(trigger)) ||
          (type === 'cancel-spell' && !['enemy-spell', 'enemy-targeted-spell'].includes(trigger)) ||
          (type === 'stow-dead-unit' && trigger !== 'own-unit-died') ||
          (type === 'damage-highest-enemy' && (trigger !== 'death' || path !== 'onEvent.effect')) ||
          ((type === 'reflect-core-damage' || type === 'prevent-core-damage') && trigger !== 'core-damaged') ||
          (type === 'damage-core-per-discarded-unit' && trigger !== 'own-attack-settled') ||
          (path === 'overheat' && (type !== 'damage-unit' || parameters.target !== 'own')) ||
          (type === 'move-zone-cards' && parameters.from === parameters.to)) {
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

const coreFields = new Set([...Object.keys(legacyCoreFields), ...activationFields])

const legacyStepTypes: Readonly<Record<string, readonly string[]>> = {
  aoe: ['damage-all-enemies'], aoePierce: ['damage-all-enemies'],
  bcGraveToIce: ['move-zone-cards'], bcDeckToGrave: ['move-zone-cards'], bcHandToIce: ['move-zone-cards'],
  bcDeckToIce: ['move-zone-cards'], bcIceToDeck: ['move-zone-cards', 'draw'], bcHandToDeck: ['move-zone-cards'],
  bcIcePulse: ['ice-play-pulse'], bcIceBuff: ['ice-buff-source'], bcIceCash: ['draw-per-ice'],
  bcBounceAll: ['bounce-enemy-board'], bcDeadToIce: ['stow-dead-unit'],
  bcIceDrawPick: ['ice-draw-pick'], bcShuChuan: ['move-zone-cards', 'draw-and-play-into-ice'],
  bonusCore: ['bonus-core-attack'],
  buffUnit: ['buff-unit'], cancel: ['cancel-attack'], cancelSpell: ['cancel-spell'],
  condBuff: ['buff-if-discarded-attribute'], condDraw: ['draw-if-discarded-unit'],
  deathAtkBuff: ['register-death-attack-bonus'], deathDiscardDraw: ['hand-cost', 'draw'], destroyUnit: ['destroy-unit'],
  discard: ['discard-hand', 'hand-cost'], discardHand: ['discard-all-hand'], dispel: ['dispel-unit'],
  draw: ['draw'], drawByPool: ['draw-by-deck-total'], drawIfKill: ['draw-if-killed'],
  graveRecover: ['recover-discard'], heal: ['heal-core'], healShieldCore: ['heal-core', 'shield-core'],
  hitCore: ['damage-core-per-discarded-unit'],
  immune: ['immunize-unit'], lock: ['lock-next-ap'], look: ['look-pick'],
  payLife: ['pay-life'], payLifeHalf: ['pay-life'], pierceBuff: ['pierce-unit'], preStrike: ['pre-strike'],
  prevent: ['prevent-core-damage'], reflect: ['reflect-core-damage'],
  rushAtk: ['buff-unit'], search: ['search-deck'], shieldAll: ['shield-all-own'],
  shieldAllOthers: ['shield-all-own'], shieldUnit: ['shield-unit'],
  stun: ['stun-unit'], stunAttack: ['stun-unit'], stunAttacker: ['stun-unit'],
  unit: ['damage-unit', 'damage-highest-enemy'], vsShieldUnit: ['damage-unit'],
  ignoreShieldAll: ['grant-attack-pierce'], chainDraw: ['register-draw-on-play'],
  summonFromDeck: ['place-unit-from-zone'], revive: ['place-unit-from-zone'], stealControl: ['steal-unit'],
  bonusVsShield: ['bonus-vs-shield'], borrowMight: ['borrow-might'], gatheringTide: ['gathering-tide'],
  burnFuel: ['discard-units-for-buff'],
}

const expandedLegacySteps: Readonly<Record<string, readonly string[]>> = {
  bcIceToDeck: ['move-zone-cards', 'draw'],
  bcShuChuan: ['move-zone-cards', 'draw-and-play-into-ice'],
  deathDiscardDraw: ['hand-cost', 'draw'],
  healShieldCore: ['heal-core', 'shield-core'],
}

function declarationAt(source: LegacySource, path: string): unknown {
  return path.split('.').reduce<unknown>((value, key) => {
    if (Array.isArray(value)) return value[Number(key)]
    const node = record(value)
    return node && Object.hasOwn(node, key) ? node[key] : undefined
  }, source.declaration)
}

const legacyZoneMoves: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
  bcGraveToIce: { from: 'discard', to: 'ice', choose: true },
  bcDeckToGrave: { from: 'deck', to: 'discard' },
  bcShuChuan: { from: 'deck', to: 'discard' },
  bcHandToIce: { from: 'hand', to: 'ice', choose: true, nonAce: true },
  bcDeckToIce: { from: 'deck', to: 'ice' },
  bcIceToDeck: { from: 'ice', to: 'deck', amount: 'all', shuffle: true },
  bcHandToDeck: { from: 'hand', to: 'deck', choose: true, nonAce: true, shuffle: true,
    requiredForFollowingSteps: true },
}

function verifyStepOrigin(source: LegacySource, path: string, effect: OfficialEffect): boolean {
  const step = record(effect)!
  const legacy = record(declarationAt(source, path))
  const type = legacy?.type
  if (typeof type !== 'string' || !Object.hasOwn(legacyStepTypes, type) ||
      typeof step.type !== 'string' || !legacyStepTypes[type].includes(step.type)) return false
  if (step.type === 'move-zone-cards' && Object.hasOwn(legacyZoneMoves, type)) {
    const { type: _type, ...parameters } = step
    return sameValue(parameters, { amount: legacy?.n, ...legacyZoneMoves[type] })
  }
  if (step.type === 'damage-unit' || step.type === 'buff-unit') {
    const legacySkillSource = path === 'skill.effect' && (type === 'unit' || type === 'buffUnit')
    if ((step.target === 'source') !== legacySkillSource) return false
  }
  if (step.type === 'stun-unit') {
    if (step.requiresTarget !== (type === 'stunAttack' ? false : undefined)) return false
  }
  if (step.type === 'draw-if-killed') {
    if (step.requiresEffectQueue !== (path.startsWith('trap.effect.') ? true : undefined)) return false
  }
  if (step.type === 'place-unit-from-zone') {
    return step.amount === legacy?.n && step.from === (type === 'revive' ? 'discard' : 'deck') &&
      legacy?.ignoreCondition === true && legacy.canAttack === true
  }
  if (step.type === 'steal-unit') return legacy?.n === 1 && legacy.dur === 'turnEnd'
  if (step.type === 'borrow-might') return step.draw === legacy?.killDraw && legacy?.half === true
  if (step.type === 'gathering-tide') return step.per === legacy?.per && step.cap === legacy?.cap
  if (step.type === 'discard-units-for-buff') return step.min === legacy?.min && step.per === legacy?.buffPer
  if (step.type === 'search-deck') {
    const filter = record(legacy?.filter)
    if (!filter) return false
    const kind = filter.kind === 'pulse' ? 'spell' : filter.kind
    const names = typeof filter.name === 'string' ? [filter.name] : filter.names
    return step.amount === filter.n && (kind === undefined || step.kind === kind) &&
      step.attr === filter.attr && sameValue(step.names, names) &&
      step.evoStage === filter.evoStage && step.evoStageMin === filter.evoStageMin &&
      step.attackMin === filter.atkMin && step.healthMin === filter.hpMin && step.keyword === filter.kw &&
      !!step.noTier === !!legacy?.noTier
  }
  if (step.type === 'look-pick') {
    const filter = record(legacy?.filter)
    return step.top === legacy?.top && step.kind === filter?.kind && step.attr === filter?.attr
  }
  if (step.type === 'damage-all-enemies' && step.pierce !== (type === 'aoePierce')) return false
  if (step.type === 'shield-all-own' && step.excludeSource !== (type === 'shieldAllOthers')) return false
  if (step.type === 'draw-by-deck-total') {
    return step.base === legacy?.base && step.divisor === legacy?.div && step.cap === legacy?.cap
  }
  if (step.type === 'ice-buff-source') {
    return step.per === legacy?.per && step.attack === legacy?.atk && step.health === legacy?.hp
  }
  if (step.type === 'draw-per-ice') return step.per === legacy?.per && step.cap === legacy?.cap
  if (step.type === 'stow-dead-unit') return step.draw === legacy?.draw
  if (type === 'ignoreShieldAll') return step.attr === record(legacy?.filter)?.attr
  if (type === 'payLifeHalf') return step.type === 'pay-life' && step.amount === 'half'
  if (type === 'healShieldCore') {
    return step.type === 'heal-core' && step.amount === legacy?.heal ||
      step.type === 'shield-core' && step.amount === legacy?.shield
  }
  if (type === 'bcIceToDeck' && step.type === 'draw' || step.type === 'draw-and-play-into-ice') {
    return step.amount === legacy?.draw
  }
  if (type === 'deathDiscardDraw') {
    if (step.type === 'hand-cost') return step.amount === legacy?.discard && step.canPass === legacy?.optional
    if (step.type === 'draw') return step.amount === legacy?.draw
  }
  if (typeof legacy?.n === 'number' && 'amount' in step) return step.amount === legacy.n
  return true
}

function verifyCard(
  card: Card, source: LegacySource, definitions: readonly Definition[],
  registrations: readonly Registration[], idsByName: ReadonlyMap<string, string>,
): void {
  const data = officialCardData(card)
  const { type, divine } = source.declaration
  if (card.name !== source.name || card.kind !== type || card.flagship !== !!divine ||
      !sameValue(data.effects ?? [], definitions)) {
    throw new TypeError(`Release card differs from its audited definition: ${source.name}`)
  }
  const core = resolveInitialEffectCoreFields(source.declaration, name => idsByName.get(name),
    new Set(registrations.map(row => row.definition.trigger)))
  for (const field of [...Object.values(legacyCoreFields), 'attr', 'attack', 'health', 'skill'] as const) {
    if (!sameValue(data[field], core[field])) {
      throw new TypeError(`Unverified core rule parameters: ${source.name}.${field}`)
    }
  }
}

function verifyCoverage(audit: EffectAudit, source: LegacySource, registrations: readonly Registration[]) {
  if (!sameValue(Object.keys(audit.fields).sort(), [...source.ruleFields].sort())) {
    throw new TypeError(`Unreviewed rules field: ${source.name}`)
  }
  const isCore = (field: string) => coreFields.has(field) || isLegacyBoardPassive(field, source)
  const requiredSteps = source.sourceSteps.filter(({ path }) => !isCore(path.split('.')[0]))
  if (!sameValue(Object.keys(audit.steps).sort(), requiredSteps.map(step => step.path).sort())) {
    throw new TypeError(`Unreviewed legacy step: ${source.name}`)
  }
  const used = new Set<string>()
  for (const [path, references] of Object.entries(audit.steps)) {
    const values = typeof references === 'string' ? [references] : references
    if (!values.length) throw new TypeError(`Unimplemented legacy step: ${source.name}.${path}`)
    const legacyType = record(declarationAt(source, path))?.type
    const expanded = typeof legacyType === 'string' && Object.hasOwn(expandedLegacySteps, legacyType)
      ? expandedLegacySteps[legacyType]
      : undefined
    if (expanded) {
      const row = registrations.find(registration => values.every(reference => registration.steps.has(reference)))
      const ordered = row && [...row.steps].filter(([reference]) => values.includes(reference))
      const cost = ordered?.[0]?.[1]
      const following = ordered?.[1]?.[1]
      const dependent = legacyType !== 'deathDiscardDraw' ||
        (cost?.type === 'hand-cost' && cost.onSelect.length === 1 && cost.onSelect[0] === following)
      if (!ordered || !dependent || !sameValue(ordered.map(([, step]) => step.type), expanded)) {
        throw new TypeError(`Incomplete legacy step expansion: ${source.name}.${path}`)
      }
    }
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
    if (mapping.kind === 'core' && mapping.reference === field && isCore(field)) continue
    if (mapping.kind !== 'effect' || isCore(field)) throw new TypeError(`Unverified core rule: ${mapping.reference}`)
    const supplemental = field === 'fieldLock' ? 'lock-field' : field === 'selfAttackLock' ? 'lock-own-attacks'
      : field === 'overheat' ? 'damage-unit' : null
    const [trigger, type, extra] = mapping.reference.split(':')
    const match = registrations.find(row => row.definition.trigger === trigger &&
      (field === row.path.split('.')[0] || supplemental && field !== 'overheat' &&
        row.path.split('.')[0] === 'effect') &&
      row.definition.steps.some(step => step.type === type))
    if (!match || extra !== undefined) throw new TypeError(`Unimplemented effect mapping: ${source.name}.${field}`)
    if (supplemental) {
      const entry = [...match.steps].find(([, step]) =>
        (field === 'fieldLock' && step.type === 'lock-field' && step.attr === source.declaration.fieldLock) ||
        (field === 'selfAttackLock' && step.type === 'lock-own-attacks' && source.declaration.selfAttackLock === true) ||
        (field === 'overheat' && step.type === 'damage-unit' && step.target === 'own' &&
          step.amount === source.declaration.overheat && !step.pierce && !step.requiresShield))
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

/** Validate migration metadata and optionally check the concrete release cards. */
export function validateInitialEffectAudits(
  audits: readonly EffectAudit[],
  definitions: readonly InitialEffectDefinition[],
  cards?: readonly Card[],
  rulesVersion = OFFICIAL_RULES_VERSION,
  activations?: InitialEffectActivations,
): void {
  const capabilities = getRuleCapabilities(rulesVersion)
  if (!capabilities || rulesVersion !== officialRules.version ||
    record(officialRules.artifact)?.capabilities !== capabilities) {
    throw new TypeError('Initial rules version is unavailable')
  }
  const triggers = new Set<string>(capabilities.triggers)
  const effects = new Set<string>(capabilities.effects)
  const activationTags = record(capabilities)?.activations
  const implementedActivations = new Set<string>(Array.isArray(activationTags) ? activationTags : [])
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
    const source = sources.get(definition.legacyName)!
    const deferred = source.sourceSteps.some(step =>
      (step.path === path || step.path.startsWith(path + '.')) && step.type === 'deathDiscardDraw')
    if (deferred ? definition.timing !== 'after-action'
      : definition.timing !== undefined && definition.timing !== 'immediate') {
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
  for (const field of activationFields) {
    for (const [id, activation] of Object.entries(activations?.[field] ?? {})) {
      if (!activation) throw new TypeError(`Missing activation: ${id}.${field}`)
      registerId(activation.legacyName, id)
    }
  }
  for (const passive of activations?.passives ?? []) registerId(passive.legacyName, passive.cardId)
  for (const audit of audits) {
    const source = sources.get(audit.legacyName)!
    const rows = byName.get(audit.legacyName) ?? []
    const approved = rows.map(({ definition: { trigger, timing, steps } }) =>
      ({ trigger, ...(timing === undefined ? {} : { timing }), steps }))
    if (!sameValue(approved, audit.approvedDefinitions)) throw new TypeError(`Changed audited definition: ${source.name}`)
    verifyCoverage(audit, source, rows)
    if (audit.sourceDigest !== source.sourceDigest) throw new TypeError(`Changed audited legacy declaration: ${source.name}`)
    const card = cardsById.get(audit.cardId)
    if (cards !== undefined && !card) throw new TypeError(`Missing release card: ${source.name}`)
    for (const field of activationFields) {
      const activation = activations?.[field][audit.cardId]
      if (activation && !implementedActivations.has(field)) {
        throw new TypeError(`Unavailable activation: ${source.name}.${field}`)
      }
      verifyInitialEffectActivation(field, source, activation, effects, sameValue)
      if (card && !sameValue(record(officialCardData(card))?.[field], activation?.definition)) {
        throw new TypeError(`Unverified release activation: ${source.name}.${field}`)
      }
    }
    const passiveRows = (activations?.passives ?? []).filter(row => row.cardId === audit.cardId)
    if (passiveRows.length && !implementedActivations.has('board-passive')) {
      throw new TypeError(`Unavailable board passive: ${source.name}`)
    }
    const passive = verifyInitialBoardPassives(source, passiveRows, sameValue)
    if (card && !sameValue(record(officialCardData(card))?.passive, passive)) {
      throw new TypeError(`Unverified release passive: ${source.name}`)
    }
    if (card) verifyCard(card, source, approved, rows, idsByName)
    else resolveInitialEffectCoreFields(source.declaration, name => idsByName.get(name),
      new Set(rows.map(row => row.definition.trigger)))
  }
  const incomplete = sources.size - audited.size
  if (incomplete) throw new TypeError(`Initial effect migration incomplete: ${incomplete} cards`)
}
