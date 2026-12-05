import type { OfficialCardData } from '../match/official-state'

export const legacyCoreFields = {
  kw: 'keywords', shield: 'shield', evolveFrom: 'evolveFrom', evoStage: 'evoStage',
  summonCondition: 'summonCondition', once: 'oncePerTurn',
} as const satisfies Record<string, keyof OfficialCardData>

export const legacyAttributes = ['朱雀', '玄武', '白虎', '青龙', '中立', '百川'] as const
export const supportedLegacyKeywords = ['突袭', '隐匿', '护盾', '穿透', '守护', '进化', '遗蜕', '过热', '锋锐', '献祭', '共鸣'] as const

type CoreKey = typeof legacyCoreFields[keyof typeof legacyCoreFields] | 'skill' | 'attack' | 'health' | 'attr'
type CoreData = Pick<OfficialCardData, CoreKey>

function positive(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

function text(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}

function object(value: unknown): Readonly<Record<string, unknown>> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined
}

function summonCondition(
  value: unknown, lookupId: (legacyName: string) => string | undefined,
): CoreData['summonCondition'] {
  const condition = object(value)
  if (!condition) return undefined
  const { type, n, attr, name } = condition
  switch (type) {
    case 'ownUnits':
      if (text(attr) && legacyAttributes.some(attribute => attribute === attr) && positive(n)) return { type, attr, n }
      break
    case 'ownUnitName':
      if (text(name) && lookupId(name) && (n === undefined || positive(n))) {
        return { type, name, ...(n === undefined ? {} : { n }) }
      }
      break
    case 'ownGrave':
    case 'coreHpAtMost':
      if (positive(n)) return { type, n }
      break
    case 'noOtherOwnUnits':
    case 'lifeBehind':
      return { type }
  }
  return undefined
}

/** Translate legacy parameters already consumed by the fixed rules runtime. */
export function resolveInitialEffectCoreFields(
  declaration: Readonly<Record<string, unknown>>,
  lookupId: (legacyName: string) => string | undefined,
  triggers: ReadonlySet<string>,
): CoreData {
  const { name, kw, shield, evolveFrom, evoStage, once, skill, attr, atk, hp } = declaration
  function unsupported(field: string): never {
    throw new TypeError(`Unsupported core rule: ${String(name)}.${field}`)
  }

  const data: { -readonly [Key in keyof CoreData]: CoreData[Key] } = {}
  if (!text(attr) || !legacyAttributes.some(attribute => attribute === attr)) unsupported('attr')
  data.attr = attr
  if (atk !== undefined) {
    if (!positive(atk)) unsupported('atk')
    data.attack = atk
  }
  if (hp !== undefined) {
    if (!positive(hp)) unsupported('hp')
    data.health = hp
  }
  if (kw !== undefined) {
    if (!Array.isArray(kw) || kw.length === 0 || new Set(kw).size !== kw.length ||
      !kw.every(word => supportedLegacyKeywords.some(keyword => keyword === word)) ||
      (kw.includes('进化') && evolveFrom === undefined) ||
      (kw.includes('护盾') && shield === undefined) ||
      (kw.includes('献祭') && !object(declaration.sacrifice)) ||
      (kw.includes('共鸣') && object(declaration.passive)?.type !== 'teamAtk') ||
      (kw.includes('遗蜕') && !triggers.has('death')) ||
      (kw.includes('过热') && (!positive(declaration.overheat) || !triggers.has('after-attack')))) unsupported('kw')
    data.keywords = [...kw]
  }
  if (shield !== undefined) {
    if (!positive(shield)) unsupported('shield')
    data.shield = shield
  }
  if (evoStage !== undefined) {
    if (!positive(evoStage)) unsupported('evoStage')
    data.evoStage = evoStage
  }
  if (evolveFrom !== undefined) {
    const baseNames: unknown[] = Array.isArray(evolveFrom) ? evolveFrom : [evolveFrom]
    const bases = baseNames.map(base => text(base) ? lookupId(base) : undefined)
    if (!bases.length || !bases.every(text) || new Set(bases).size !== bases.length) unsupported('evolveFrom')
    data.evolveFrom = bases
  }
  if (declaration.summonCondition !== undefined) {
    const condition = summonCondition(declaration.summonCondition, lookupId)
    if (!condition) unsupported('summonCondition')
    data.summonCondition = condition
  }
  if (once !== undefined) {
    if (once !== 'sameName') unsupported('once')
    data.oncePerTurn = true
  }
  if (skill !== undefined) {
    const { name: id, oncePerTurn, lock } = object(skill) ?? {}
    if (!text(id) || (oncePerTurn !== undefined && typeof oncePerTurn !== 'boolean') ||
      (lock !== undefined && typeof lock !== 'boolean')) unsupported('skill')
    data.skill = { id, ...(oncePerTurn === undefined ? {} : { oncePerTurn }), ...(lock === undefined ? {} : { lock }) }
  }
  return data
}
