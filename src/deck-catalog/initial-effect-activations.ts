interface Activation {
  readonly legacyName: string
  readonly source: string
  readonly definition: unknown
}

export interface InitialEffectActivations {
  readonly divine: Readonly<Partial<Record<string, Activation>>>
  readonly sacrifice: Readonly<Partial<Record<string, Activation>>>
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
