import type { DivineDefinition, SacrificeDefinition } from '../match/official-divine'

interface LegacyActivation<Definition> {
  readonly legacyName: string
  readonly source: string
  readonly definition: Definition
}

export const initialDivineDefinitions: Readonly<Partial<Record<string, LegacyActivation<DivineDefinition>>>> = {
  'initial:lingguang': {
    legacyName: '朱雀·陵光',
    source: 'quote/临界·模块化·2D版.html:569 divine.mech',
    definition: {
      requiredUnits: { amount: 3, attr: '朱雀' },
      duration: 2,
      aura: { attr: '朱雀', attack: 1, ap: 1 },
    },
  },
  'initial:xuanwuzhiming': {
    legacyName: '玄武·执明',
    source: 'quote/临界·模块化·2D版.html:585 divine.mech',
    definition: {
      requiredUnits: { amount: 3, attr: '玄武' },
      duration: 3,
      aura: { attack: 2, guard: true },
    },
  },
  'initial:jianbing': {
    legacyName: '白虎·监兵',
    source: 'quote/临界·模块化·2D版.html:618 divine.mech',
    definition: {
      requiredUnits: { amount: 3, attr: '白虎' },
      activate: { attr: '白虎', attack: 2, rush: true, pierce: true },
    },
  },
  'initial:mengzhang': {
    legacyName: '青龙·孟章',
    source: 'quote/临界·模块化·2D版.html:632 divine.mech',
    definition: {
      requiredUnits: { amount: 4 },
      duration: 2,
      aura: { enteringRush: true },
      activate: { attack: 1, health: 1, rush: true },
    },
  },
  'initial:baichuan': {
    legacyName: '百川·东到海',
    source: 'quote/临界·模块化·2D版.html:701 divine.mech',
    definition: { steps: [{ type: 'swap-deck-discard' }] },
  },
}

export const initialSacrificeDefinitions: Readonly<Partial<Record<string, LegacyActivation<SacrificeDefinition>>>> = {
  'initial:baiehu': {
    legacyName: '白额虎',
    source: 'quote/临界·模块化·2D版.html:609 sacrifice',
    definition: {
      target: { attr: '白虎' },
      steps: [{ type: 'buff-unit', target: 'own', attack: 3, health: 0 }],
    },
  },
  'initial:ximu': {
    legacyName: '牺木',
    source: 'quote/临界·模块化·2D版.html:628 sacrifice',
    definition: { steps: [{ type: 'draw', amount: 2 }] },
  },
}
