interface Activation {
  readonly legacyName: string
  readonly source: string
  readonly definition: unknown
}

export interface InitialBoardPassive {
  readonly cardId: string
  readonly legacyName: string
  readonly line2d: number
  readonly line3d: number
  readonly field: 'passive' | 'atkGrowth' | 'kw'
  readonly passive?: unknown
  readonly keyword?: '锋锐'
}

export interface InitialEffectActivations {
  readonly divine: Readonly<Partial<Record<string, Activation>>>
  readonly sacrifice: Readonly<Partial<Record<string, Activation>>>
  readonly passives?: readonly InitialBoardPassive[]
}

export const activationFields = ['divine', 'sacrifice'] as const
type ActivationField = typeof activationFields[number]

export interface ActivationSource {
  readonly name: string
  readonly line2d: number
  readonly line3d: number
  readonly declaration: Readonly<Record<string, unknown>>
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined
}

function expectedDivine(source: Record<string, unknown>, effects: ReadonlySet<string>): unknown {
  const mech = record(source.mech)
  const { need: amount, needAttr: attr, dur: duration } = source
  switch (mech?.type) {
    case 'divineAtkAp':
      return { requiredUnits: { amount, attr }, duration, aura: { attr, attack: mech.n, ap: mech.n } }
    case 'divineGuardAtk':
      return { requiredUnits: { amount, attr }, duration, aura: { attack: mech.n, guard: true } }
    case 'divineFengrui':
      return { requiredUnits: { amount, attr }, activate: { attr, attack: mech.atk, rush: true, pierce: true } }
    case 'divineBuffRush':
      return { requiredUnits: { amount }, duration, aura: { enteringRush: true },
        activate: { attack: mech.atk, health: mech.hp, rush: true } }
    case 'bcSwap':
      if (effects.has('swap-deck-discard')) return { steps: [{ type: 'swap-deck-discard' }] }
  }
}

function expectedSacrifice(source: Record<string, unknown>, effects: ReadonlySet<string>, attr: unknown): unknown {
  if (source.type === 'buffUnitAtk' && effects.has('buff-unit')) {
    return { target: { attr }, steps: [{ type: 'buff-unit', target: 'own', attack: source.n, health: 0 }] }
  }
  if (source.type === 'draw' && effects.has('draw')) return { steps: [{ type: 'draw', amount: source.n }] }
}

export function verifyInitialEffectActivation(
  field: ActivationField, source: ActivationSource, activation: Activation | undefined,
  effects: ReadonlySet<string>, sameValue: (actual: unknown, expected: unknown) => boolean,
): void {
  const declaration = record(source.declaration[field])
  if (!declaration && !activation && source.declaration[field] === undefined) return

  const path = field === 'divine' ? 'divine.mech' : field
  const expected = declaration && (field === 'divine'
    ? expectedDivine(declaration, effects)
    : expectedSacrifice(declaration, effects, source.declaration.attr))
  if (!activation || expected === undefined || activation.legacyName !== source.name ||
    (activation.source !== `quote/临界·模块化·2D版.html:${source.line2d} ${path}` &&
      activation.source !== `quote/临界·模块化·3D版.html:${source.line3d} ${path}`) ||
    !sameValue(activation.definition, expected)) {
    throw new TypeError(`Unverified activation: ${source.name}.${field}`)
  }
}

const passiveTypes = new Set<unknown>(['teamHp', 'teamAtk', 'teamBuff', 'lifeDiffAura'])

export function isLegacyBoardPassive(field: string, source: ActivationSource): boolean {
  return field === 'atkGrowth' || field === 'passive' && passiveTypes.has(record(source.declaration.passive)?.type)
}

function expectedPassive(field: 'passive' | 'atkGrowth', source: ActivationSource): unknown {
  const data = record(source.declaration[field])
  if (!data) return undefined
  if (field === 'atkGrowth') return { type: 'attack-growth', attr: data.attr, amount: data.n }
  switch (data.type) {
    case 'teamHp': return { type: 'team-health', amount: data.n }
    case 'teamAtk': return { type: 'allied-count-attack', amount: data.n }
    case 'teamBuff': return { type: 'team-stats', attack: data.atk, health: data.hp }
    case 'lifeDiffAura': return { type: 'life-difference', per: data.per, cap: data.cap, deathDrawBase: 1 }
  }
}

export function verifyInitialBoardPassives(
  source: ActivationSource, rows: readonly InitialBoardPassive[],
  sameValue: (actual: unknown, expected: unknown) => boolean,
): unknown {
  if (rows.some(row => row.legacyName !== source.name || row.line2d !== source.line2d || row.line3d !== source.line3d ||
    !['passive', 'atkGrowth', 'kw'].includes(row.field))) throw new TypeError(`Invalid passive source: ${source.name}`)
  const keywords = source.declaration.kw
  const critical = Array.isArray(keywords) && keywords.includes('锋锐')
  const keywordRows = rows.filter(row => row.field === 'kw')
  if (keywordRows.length !== Number(critical) ||
    keywordRows.some(row => row.keyword !== '锋锐' || row.passive !== undefined)) {
    throw new TypeError(`Unverified passive keyword: ${source.name}`)
  }
  let passive: unknown
  for (const field of ['passive', 'atkGrowth'] as const) {
    const expected = expectedPassive(field, source)
    const matches = rows.filter(row => row.field === field)
    if (matches.length !== Number(expected !== undefined) ||
      matches.some(row => row.keyword !== undefined || !sameValue(row.passive, expected))) {
      throw new TypeError(`Unverified board passive: ${source.name}.${field}`)
    }
    if (expected !== undefined) passive = expected
  }
  return passive
}
