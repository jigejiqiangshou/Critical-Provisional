import { describe, expect, it } from 'vitest'
import { MatchCore } from '../../src/match/core'
import { initialEffectDefinitions } from '../../src/deck-catalog/effect-definitions'
import { coreTargetId, createOfficialSeatState, createOfficialSnapshot, officialRules, OFFICIAL_RULES_VERSION } from '../../src/match/rules'
import type { JsonValue, OfficialMatchState, OfficialUnit } from '../../src/match/rules'
import type { Card, Release } from '../../src/deck-catalog/catalog'

function definition(name: string) {
  const found = initialEffectDefinitions.find(entry => entry.legacyName === name)
  if (!found) throw new Error(`missing definition ${name}`)
  return found
}
function unit(id: string, cardId: string): OfficialUnit {
  return { id, cardId, hp: 1, canAttack: false, attacked: false, skillUsed: false, skillLock: false,
    attackBonus: 0, deathAttackBonus: 0, stealth: false, stunned: false, shield: 0 }
}

describe('partial T045 definitions: core settlement samples', () => {
  it.each(['毕方', '冰夷', '青苗'])('%s triggers its own owner draw before the spell draw', name => {
    const pulse = definition('炎纹')
    const victim = definition(name)
    const cards: Card[] = [
      { id: pulse.cardId, name: pulse.legacyName, kind: 'spell', flagship: false,
        data: { effects: [{ trigger: pulse.trigger, steps: pulse.steps }] } },
      { id: victim.cardId, name: victim.legacyName, kind: 'unit', flagship: false,
        data: { attack: 2, health: 1, effects: [{ trigger: victim.trigger, steps: victim.steps }] } },
      { id: 'filler', name: 'filler', kind: 'unit', flagship: false, data: { attack: 1, health: 1 } },
    ]
    const release: Release = { id: 'partial', rulesVersion: OFFICIAL_RULES_VERSION, cards, presets: [] }
    const a = createOfficialSeatState([{ id: 'a-draw', cardId: 'filler' }])
    const b = createOfficialSeatState([{ id: 'b-draw', cardId: 'filler' }])
    a.hand = [{ id: 'pulse', cardId: pulse.cardId }]
    b.board = [unit('victim', victim.cardId)]
    const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: b }, turn: 2,
      finale: null, battleMode: false, effect: null }
    const result = officialRules.resolveAction({ state, snapshot: createOfficialSnapshot(release), seat: 'A',
      random: () => 0, action: { type: 'play-card', cardId: 'pulse', targets: ['victim'] } })
    expect(result.kind).toBe('active')
    if (result.kind !== 'active') throw new Error('expected settled action')
    expect(result.state.seats.B.board).toHaveLength(0)
    expect(result.state.seats.B.hand.map(card => card.id)).toEqual(['b-draw'])
    expect(result.state.seats.A.hand.map(card => card.id)).toEqual(['a-draw'])
    const events = result.events.flatMap(event => event.type === 'rule-event' ? [event.name] : [])
    expect(events.indexOf('unit-destroyed')).toBeLessThan(events.indexOf('draw'))
    const drawSeats = result.events.flatMap(event => event.type === 'rule-event' && event.name === 'draw'
      ? [(event.data as { seat: string }).seat] : [])
    expect(drawSeats).toEqual(['B', 'A'])
  })
  it.each([['青鸾', 'enter', 1], ['传讯', 'play', 1], ['洞察', 'play', 2]] as const)(
    '%s applies its draw when the card is played', (name, trigger, amount) => {
      const entry = definition(name)
      expect(entry.trigger).toBe(trigger)
      const cards: Card[] = [
        { id: entry.cardId, name, kind: trigger === 'enter' ? 'unit' : 'spell', flagship: false,
          data: { attack: 1, health: 1, effects: [{ trigger: entry.trigger, steps: entry.steps }] } },
        { id: 'filler', name: 'filler', kind: 'unit', flagship: false, data: { attack: 1, health: 1 } },
      ]
      const release: Release = { id: 'partial', rulesVersion: OFFICIAL_RULES_VERSION, cards, presets: [] }
      const a = createOfficialSeatState([{ id: 'draw-1', cardId: 'filler' }, { id: 'draw-2', cardId: 'filler' }])
      a.hand = [{ id: 'played', cardId: entry.cardId }]
      const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: createOfficialSeatState() },
        turn: 2, finale: null, battleMode: false, effect: null }
      const result = officialRules.resolveAction({ state, snapshot: createOfficialSnapshot(release), seat: 'A',
        random: () => 0, action: { type: 'play-card', cardId: 'played' } })
      expect(result.kind).toBe('active')
      if (result.kind !== 'active') throw new Error('expected settled action')
      expect(result.state.seats.A.hand.map(card => card.id)).toEqual(['draw-1', 'draw-2'].slice(0, amount))
    },
  )
  it.each([['春风', 5], ['复苏', 8], ['回天', 12], ['麒麟', 3], ['龟息', 6]] as const)(
    '%s heals its owner and clamps at 50', (name, amount) => {
      const entry = definition(name)
      const kind = entry.trigger === 'enter' ? 'unit' : 'spell'
      const card: Card = { id: entry.cardId, name, kind, flagship: false,
        data: { attack: 1, health: 1, effects: [{ trigger: entry.trigger, steps: entry.steps }] } }
      const release: Release = { id: 'partial', rulesVersion: OFFICIAL_RULES_VERSION, cards: [card], presets: [] }
      for (const startingHp of [20, 49, 50]) {
        const a = createOfficialSeatState()
        a.hp = startingHp
        a.coreShield = 2
        a.hand = [{ id: 'played', cardId: entry.cardId }]
        const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: createOfficialSeatState() },
          turn: 2, finale: null, battleMode: false, effect: null }
        const result = officialRules.resolveAction({ state, snapshot: createOfficialSnapshot(release), seat: 'A',
          random: () => 0, action: { type: 'play-card', cardId: 'played' } })
        expect(result.kind).toBe('active')
        if (result.kind !== 'active') throw new Error('expected settled action')
        expect(result.state.seats.A.hp).toBe(Math.min(50, startingHp + amount))
        expect(result.state.seats.A.coreShield).toBe(name === '龟息' ? 5 : 2)
        if (name === '龟息' && startingHp < 50) {
          const events = result.events.flatMap(event => event.type === 'rule-event' ? [event.name] : [])
          expect(events.indexOf('core-healed')).toBeGreaterThanOrEqual(0)
          expect(events.indexOf('core-shielded')).toBeGreaterThan(events.indexOf('core-healed'))
        }
      }
    },
  )
  it.each(['三昧真火', '湮灭'])('%s destroys the selected enemy through shield and triggers death', name => {
    const spell = definition(name), victim = definition('毕方')
    const cards: Card[] = [
      { id: spell.cardId, name, kind: 'spell', flagship: false,
        data: { effects: [{ trigger: spell.trigger, steps: spell.steps }] } },
      { id: victim.cardId, name: victim.legacyName, kind: 'unit', flagship: false,
        data: { health: 1, effects: [{ trigger: victim.trigger, steps: victim.steps }] } },
    ]
    const release: Release = { id: 'partial', rulesVersion: OFFICIAL_RULES_VERSION, cards, presets: [] }
    const a = createOfficialSeatState(), b = createOfficialSeatState([{ id: 'draw', cardId: victim.cardId }])
    a.hand = [{ id: 'spell', cardId: spell.cardId }]
    a.board = [unit('own', victim.cardId)]
    b.board = [{ ...unit('enemy', victim.cardId), hp: 100, shield: 100 }]
    const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: b }, turn: 2,
      finale: null, battleMode: false, effect: null }
    const invoke = (target: string) => officialRules.resolveAction({ state, snapshot: createOfficialSnapshot(release),
      seat: 'A', random: () => 0, action: { type: 'play-card', cardId: 'spell', targets: [target] } })
    expect(invoke('own').kind).toBe('rejected')
    const result = invoke('enemy')
    expect(result.kind).toBe('active')
    if (result.kind !== 'active') throw new Error('expected settled action')
    expect(result.state.seats.B.board).toHaveLength(0)
    expect(result.state.seats.B.discard.map(card => card.id)).toEqual(['enemy'])
    expect(result.state.seats.B.hand.map(card => card.id)).toEqual(['draw'])
    const events = result.events.flatMap(event => event.type === 'rule-event' ? [event.name] : [])
    expect(events.indexOf('unit-destroyed')).toBeLessThan(events.indexOf('draw'))
  })
  it.each([['金乌', 3, 2], ['三足金乌', 5, 2], ['天狼', 4, 1]] as const)(
    '%s applies its bonus to core attacks only and shields absorb it', (name, attack, bonus) => {
      const entry = definition(name)
      const attacker: Card = { id: entry.cardId, name, kind: 'unit', flagship: false,
        data: { attack, health: 5, effects: [{ trigger: entry.trigger, steps: entry.steps }] } }
      const defender: Card = { id: 'defender', name: 'defender', kind: 'unit', flagship: false,
        data: { attack: 1, health: 20 } }
      const release: Release = { id: 'partial', rulesVersion: OFFICIAL_RULES_VERSION, cards: [attacker, defender], presets: [] }
      const makeState = () => {
        const a = createOfficialSeatState(), b = createOfficialSeatState()
        a.ap = 1
        a.board = [{ ...unit('attacker', entry.cardId), hp: 5, canAttack: true }]
        b.coreShield = 2
        return { seatOrder: ['A', 'B'], seats: { A: a, B: b }, turn: 2, finale: null,
          battleMode: false, effect: null } satisfies OfficialMatchState
      }
      const state = makeState()
      const core = officialRules.resolveAction({ state, snapshot: createOfficialSnapshot(release), seat: 'A',
        random: () => 0, action: { type: 'attack', attackerId: 'attacker', targetId: coreTargetId('B') } })
      expect(core.kind).toBe('active')
      if (core.kind !== 'active') throw new Error('expected settled action')
      expect(core.state.seats.B.hp).toBe(50 - attack - bonus + 2)
      expect(core.state.seats.B.coreShield).toBe(0)
      const versus = makeState()
      versus.seats.B.board = [{ ...unit('target', defender.id), hp: 20 }]
      const target = officialRules.resolveAction({ state: versus, snapshot: createOfficialSnapshot(release), seat: 'A',
        random: () => 0, action: { type: 'attack', attackerId: 'attacker', targetId: 'target' } })
      expect(target.kind).toBe('active')
      if (target.kind !== 'active') throw new Error('expected settled action')
      expect(target.state.seats.B.board[0].hp).toBe(20 - attack)
    },
  )
  it.each([['燎原', 3, false], ['白虹', 4, true], ['祝融', 2, false], ['蓐收', 2, false]] as const)(
    '%s damages every enemy with correct shielding and sequential death', (name, damage, pierce) => {
      const entry = definition(name), victim = definition('毕方')
      const kind = entry.trigger === 'skill' ? 'unit' : 'spell'
      const cards: Card[] = [
        { id: entry.cardId, name, kind, flagship: false,
          data: { attack: 1, health: 1, skill: { id: 'skill', lock: name === '祝融' }, effects: [{ trigger: entry.trigger, steps: entry.steps }] } },
        { id: victim.cardId, name: victim.legacyName, kind: 'unit', flagship: false,
          data: { health: 1, effects: [{ trigger: victim.trigger, steps: victim.steps }] } },
      ]
      const release: Release = { id: 'partial', rulesVersion: OFFICIAL_RULES_VERSION, cards, presets: [] }
      const a = createOfficialSeatState(), b = createOfficialSeatState([
        { id: 'draw-1', cardId: victim.cardId }, { id: 'draw-2', cardId: victim.cardId }])
      if (entry.trigger === 'skill') a.board = [unit('source', entry.cardId)]
      else a.hand = [{ id: 'source', cardId: entry.cardId }]
      b.board = [{ ...unit('first', victim.cardId), hp: 1 },
        { ...unit('shielded', victim.cardId), hp: 1, shield: damage },
        { ...unit('last', victim.cardId), hp: 1 }]
      const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: b }, turn: 2,
        finale: null, battleMode: false, effect: null }
      const action = entry.trigger === 'skill'
        ? { type: 'activate-skill' as const, sourceId: 'source', skillId: 'skill' }
        : { type: 'play-card' as const, cardId: 'source' }
      const result = officialRules.resolveAction({ state, snapshot: createOfficialSnapshot(release), seat: 'A',
        random: () => 0, action })
      expect(result.kind).toBe('active')
      if (result.kind !== 'active') throw new Error('expected settled action')
      expect(result.state.seats.B.board.map(card => card.id)).toEqual(pierce ? [] : ['shielded'])
      if (!pierce) expect(result.state.seats.B.board[0].shield).toBe(0)
      if (name === '祝融') {
        expect(result.state.seats.A.board[0].skillLock).toBe(true)
        expect(result.state.seats.A.selfAttackLock).toBe(false)
      }
      const events = result.events.flatMap(event => event.type === 'rule-event' ? [event.name] : [])
      expect(events.indexOf('unit-destroyed')).toBeLessThan(events.indexOf('draw'))
      expect(events.indexOf('draw')).toBeLessThan(events.lastIndexOf('unit-destroyed'))
    },
  )
  it('朱厌 pre-strikes through a shield, and does not hit again after a pre-strike kill', () => {
    const entry = definition('朱厌')
    const cards: Card[] = [
      { id: entry.cardId, name: entry.legacyName, kind: 'unit', flagship: false,
        data: { attack: 5, health: 4, effects: [{ trigger: entry.trigger, steps: entry.steps }] } },
      { id: 'target', name: 'target', kind: 'unit', flagship: false, data: { attack: 1, health: 10 } },
    ]
    const release: Release = { id: 'partial', rulesVersion: OFFICIAL_RULES_VERSION, cards, presets: [] }
    for (const hp of [1, 10]) {
      const a = createOfficialSeatState(), b = createOfficialSeatState()
      a.ap = 1
      a.board = [{ ...unit('attacker', entry.cardId), canAttack: true }]
      b.board = [{ ...unit('defender', 'target'), hp, shield: 10 }]
      const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: b }, turn: 2,
        finale: null, battleMode: false, effect: null }
      const result = officialRules.resolveAction({ state, snapshot: createOfficialSnapshot(release), seat: 'A',
        random: () => 0, action: { type: 'attack', attackerId: 'attacker', targetId: 'defender' } })
      expect(result.kind).toBe('active')
      if (result.kind !== 'active') throw new Error('expected settled action')
      const hitEvents = result.events.filter(event => event.type === 'rule-event' && event.name === 'unit-damaged')
      expect(hitEvents).toHaveLength(hp === 1 ? 1 : 2)
      if (hp === 1) expect(result.state.seats.B.board).toHaveLength(0)
      else expect(result.state.seats.B.board[0]).toMatchObject({ hp: 9, shield: 5 })
    }
  })
  it('朱厌 hits a shielded core only with its regular damage', () => {
    const entries = initialEffectDefinitions.filter(item => item.legacyName === '朱厌')
    const card: Card = { id: entries[0].cardId, name: '朱厌', kind: 'unit', flagship: false,
      data: { attack: 5, health: 4, effects: entries.map(entry => ({ trigger: entry.trigger, steps: entry.steps })) } }
    const release: Release = { id: 'partial', rulesVersion: OFFICIAL_RULES_VERSION, cards: [card], presets: [] }
    for (const hp of [1, 50]) {
      const a = createOfficialSeatState(), b = createOfficialSeatState()
      a.ap = 1; a.board = [{ ...unit('attacker', card.id), canAttack: true }]
      b.hp = hp; b.coreShield = 10
      const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: b }, turn: 2,
        finale: null, battleMode: false, effect: null }
      const result = officialRules.resolveAction({ state, snapshot: createOfficialSnapshot(release), seat: 'A',
        random: () => 0, action: { type: 'attack', attackerId: 'attacker', targetId: coreTargetId('B') } })
      if (result.kind !== 'active') throw new Error('expected shield to absorb the regular hit')
      expect(result.state.seats.B.hp).toBe(hp)
      expect(result.state.seats.B.coreShield).toBe(5)
      expect(result.events.filter(event => event.type === 'rule-event' && event.name === 'core-damaged')).toHaveLength(1)
    }
  })
  it.each(['朱厌', '金乌'])('镇岳 cancels %s attack including its pre-strike or bonus', name => {
    const entries = initialEffectDefinitions.filter(item => item.legacyName === name)
    const trap = definition('镇岳')
    const cards: Card[] = [
      { id: entries[0].cardId, name, kind: 'unit', flagship: false,
        data: { attack: 5, health: 4, effects: entries.map(entry => ({ trigger: entry.trigger, steps: entry.steps })) } },
      { id: trap.cardId, name: '镇岳', kind: 'trap', flagship: false,
        data: { effects: [{ trigger: trap.trigger, steps: trap.steps }] } },
    ]
    const release: Release = { id: 'partial', rulesVersion: OFFICIAL_RULES_VERSION, cards, presets: [] }
    const a = createOfficialSeatState(), b = createOfficialSeatState()
    a.ap = 1; a.board = [{ ...unit('attacker', entries[0].cardId), canAttack: true }]
    b.facedown = [{ id: 'trap', cardId: trap.cardId }]; b.coreShield = 10
    const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: b }, turn: 2,
      finale: null, battleMode: false, effect: null }
    const snapshot = createOfficialSnapshot(release)
    const waiting = officialRules.resolveAction({ state, snapshot, seat: 'A', random: () => 0,
      action: { type: 'attack', attackerId: 'attacker', targetId: coreTargetId('B') } })
    expect(waiting.kind).toBe('waiting')
    if (waiting.kind !== 'waiting') throw new Error('expected response window')
    const result = officialRules.resumeDecision({ state: waiting.state, snapshot, seat: 'B', random: () => 0,
      decision: { id: 'decision', ...waiting.decision }, answer: { kind: 'select', candidateIds: ['trap'] } })
    expect(result.kind).toBe('active')
    if (result.kind !== 'active') throw new Error('expected settled action')
    expect(result.state.seats.B.hp).toBe(50)
    expect(result.state.seats.B.coreShield).toBe(10)
    expect(result.events.filter(event => event.type === 'rule-event' && event.name === 'core-damaged')).toHaveLength(0)
  })
  it('白泽 skill draws once and cannot be reused in the same turn', () => {
    const entry = definition('白泽')
    const cards: Card[] = [
      { id: entry.cardId, name: '白泽', kind: 'unit', flagship: false,
        data: { attack: 2, health: 3, skill: { id: 'skill', oncePerTurn: true },
          effects: [{ trigger: entry.trigger, steps: entry.steps }] } },
      { id: 'filler', name: 'filler', kind: 'unit', flagship: false, data: { attack: 1, health: 1 } },
    ]
    const release: Release = { id: 'partial', rulesVersion: OFFICIAL_RULES_VERSION, cards, presets: [] }
    const a = createOfficialSeatState([{ id: 'first', cardId: 'filler' }, { id: 'second', cardId: 'filler' }])
    a.board = [unit('source', entry.cardId)]
    const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: createOfficialSeatState() },
      turn: 2, finale: null, battleMode: false, effect: null }
    const snapshot = createOfficialSnapshot(release)
    const invoke = (position: OfficialMatchState) => officialRules.resolveAction({ state: position, snapshot, seat: 'A',
      random: () => 0, action: { type: 'activate-skill', sourceId: 'source', skillId: 'skill' } })
    const result = invoke(state)
    expect(result.kind).toBe('active')
    if (result.kind !== 'active') throw new Error('expected settlement')
    expect(result.state.seats.A.hand.map(card => card.id)).toEqual(['first'])
    expect(invoke(result.state)).toMatchObject({ kind: 'rejected', reason: 'skill-already-used' })
  })
  it('maps 离火 to five damage against an enemy unit', () => {
    expect(definition('离火')).toMatchObject({ trigger: 'play', steps: [{ type: 'damage-unit', amount: 5, target: 'enemy' }] })
  })
})

it.each(['select', 'pass'] as const)('藏锋 %s resolves a unit attack and spends its action', answer => {
  const trap = definition('藏锋')
  const cards: Card[] = [
    { id: 'unit', name: 'unit', kind: 'unit', flagship: false, data: { attack: 3, health: 8 } },
    { id: trap.cardId, name: '藏锋', kind: 'trap', flagship: false, data: { effects: [{ trigger: trap.trigger, steps: trap.steps }] } },
  ]
  const snapshot = createOfficialSnapshot({ id: 'cangfeng', rulesVersion: OFFICIAL_RULES_VERSION, cards, presets: [] })
  const a = createOfficialSeatState(), b = createOfficialSeatState()
  a.ap = 1; a.board = [{ ...unit('attacker', 'unit'), hp: 8, canAttack: true }]
  b.board = [{ ...unit('target', 'unit'), hp: 8 }]; b.facedown = [{ id: 'trap', cardId: trap.cardId }]
  const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: b }, turn: 2, finale: null, battleMode: false, effect: null }
  const waiting = officialRules.resolveAction({ state, snapshot, seat: 'A', random: () => 0,
    action: { type: 'attack', attackerId: 'attacker', targetId: 'target' } })
  if (waiting.kind !== 'waiting') throw new Error('expected response window')
  const result = officialRules.resumeDecision({ state: waiting.state, snapshot, seat: 'B', random: () => 0,
    decision: { id: 'decision', ...waiting.decision }, answer: answer === 'select' ? { kind: 'select', candidateIds: ['trap'] } : { kind: 'pass' } })
  if (result.kind !== 'active') throw new Error('expected settled attack')
  expect(result.state.seats.B.board[0].hp).toBe(answer === 'select' ? 8 : 5)
  expect(result.state.seats.A.ap).toBe(0)
  expect(result.state.seats.A.board[0].attacked).toBe(true)
  expect(result.state.seats.B.facedown).toHaveLength(answer === 'select' ? 0 : 1)
})

it.each(['select', 'pass'] as const)('伏兵 %s resolves before core damage', answer => {
  const trap = definition('伏兵')
  const cards: Card[] = [
    { id: 'unit', name: 'unit', kind: 'unit', flagship: false, data: { attack: 3, health: 8 } },
    { id: trap.cardId, name: '伏兵', kind: 'trap', flagship: false, data: { effects: [{ trigger: trap.trigger, steps: trap.steps }] } },
  ]
  const snapshot = createOfficialSnapshot({ id: 'fubing', rulesVersion: OFFICIAL_RULES_VERSION, cards, presets: [] })
  const a = createOfficialSeatState(), b = createOfficialSeatState([{ id: 'd1', cardId: 'unit' }, { id: 'd2', cardId: 'unit' }])
  a.ap = 1; a.board = [{ ...unit('attacker', 'unit'), hp: 8, canAttack: true }]
  b.facedown = [{ id: 'trap', cardId: trap.cardId }]
  const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: b }, turn: 2, finale: null, battleMode: false, effect: null }
  const waiting = officialRules.resolveAction({ state, snapshot, seat: 'A', random: () => 0,
    action: { type: 'attack', attackerId: 'attacker', targetId: coreTargetId('B') } })
  if (waiting.kind !== 'waiting') throw new Error('expected response window')
  const result = officialRules.resumeDecision({ state: waiting.state, snapshot, seat: 'B', random: () => 0,
    decision: { id: 'decision', ...waiting.decision }, answer: answer === 'select' ? { kind: 'select', candidateIds: ['trap'] } : { kind: 'pass' } })
  if (result.kind !== 'active') throw new Error('expected settled attack')
  expect(result.state.seats.B.hp).toBe(47)
  expect(result.state.seats.B.hand.map(card => card.id)).toEqual(answer === 'select' ? ['d1', 'd2'] : [])
  expect(result.state.seats.A.ap).toBe(0)
  expect(result.state.seats.B.facedown).toHaveLength(answer === 'select' ? 0 : 1)
})

it.each([['弱水', 0], ['缚龙索', 2]] as const)('%s targets an enemy, stuns until its turn ends, and limits reuse', (name, damage) => {
  const effect = definition(name)
  const cards: Card[] = [
    { id: 'unit', name: 'unit', kind: 'unit', flagship: false, data: { attack: 1, health: 8 } },
    { id: effect.cardId, name, kind: 'spell', flagship: false, data: { oncePerTurn: true, effects: [{ trigger: effect.trigger, steps: effect.steps }] } },
  ]
  const snapshot = createOfficialSnapshot({ id: 'stun', rulesVersion: OFFICIAL_RULES_VERSION, cards, presets: [] })
  const a = createOfficialSeatState(), b = createOfficialSeatState()
  a.ap = 3; a.hand = [{ id: 'first', cardId: effect.cardId }, { id: 'second', cardId: effect.cardId }]
  a.board = [{ ...unit('own', 'unit'), hp: 8 }]; b.board = [{ ...unit('enemy', 'unit'), hp: 8, canAttack: true }]
  const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: b }, turn: 2, finale: null, battleMode: false, effect: null }
  const play = (position: OfficialMatchState, source: string, target: string) => officialRules.resolveAction({ state: position, snapshot, seat: 'A', random: () => 0,
    action: { type: 'play-card', cardId: source, targets: [target] } })
  expect(play(state, 'first', 'own').kind).toBe('rejected')
  const result = play(state, 'first', 'enemy')
  if (result.kind !== 'active') throw new Error('expected settled spell')
  expect(result.state.seats.B.board[0]).toMatchObject({ hp: 8 - damage, stunned: true })
  expect(play(result.state, 'second', 'enemy').kind).toBe('rejected')
  if (damage) {
    const names = result.events.flatMap(event => event.type === 'rule-event' ? [event.name] : [])
    expect(names.indexOf('unit-stunned')).toBeLessThan(names.indexOf('unit-damaged'))
  }
  const next = officialRules.resolveAction({ state: result.state, snapshot, seat: 'A', random: () => 0, action: { type: 'end-turn' } })
  if (next.kind !== 'active') throw new Error('expected B turn')
  expect(officialRules.resolveAction({ state: next.state, snapshot, seat: 'B', random: () => 0,
    action: { type: 'attack', attackerId: 'enemy', targetId: coreTargetId('A') } }).kind).toBe('rejected')
  const back = officialRules.resolveAction({ state: next.state, snapshot, seat: 'B', random: () => 0, action: { type: 'end-turn' } })
  if (back.kind !== 'active') throw new Error('expected A turn')
  expect(back.state.seats.B.board[0].stunned).toBe(false)
  expect(play(back.state, 'second', 'enemy').kind).toBe('active')
})

it.each([0, 5])('断金 with target shield %i applies only through shields', shield => {
  const effect = definition('断金')
  const cards: Card[] = [
    { id: 'unit', name: 'unit', kind: 'unit', flagship: false, data: { attack: 1, health: 12 } },
    { id: effect.cardId, name: '断金', kind: 'spell', flagship: false, data: { effects: [{ trigger: effect.trigger, steps: effect.steps }] } },
  ]
  const snapshot = createOfficialSnapshot({ id: 'duanjin', rulesVersion: OFFICIAL_RULES_VERSION, cards, presets: [] })
  const a = createOfficialSeatState(), b = createOfficialSeatState()
  a.hand = [{ id: 'source', cardId: effect.cardId }]
  a.board = [{ ...unit('own', 'unit'), hp: 12, shield: 5 }]
  b.board = [{ ...unit('enemy', 'unit'), hp: 12, shield }]
  const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: b }, turn: 2, finale: null, battleMode: false, effect: null }
  const cast = (target: string) => officialRules.resolveAction({ state, snapshot, seat: 'A', random: () => 0,
    action: { type: 'play-card', cardId: 'source', targets: [target] } })
  expect(cast('own').kind).toBe('rejected')
  const result = cast('enemy')
  if (result.kind !== 'active') throw new Error('expected settled spell')
  expect(result.state.seats.B.board[0]).toMatchObject({ hp: shield ? 4 : 12, shield })
})

it.each([0, 2])('重筮 discards %i remaining cards before drawing four', count => {
  const effect = definition('重筮')
  const cards: Card[] = [
    { id: 'unit', name: 'unit', kind: 'unit', flagship: false, data: { health: 1 } },
    { id: effect.cardId, name: '重筮', kind: 'spell', flagship: false, data: { oncePerTurn: true, effects: [{ trigger: effect.trigger, steps: effect.steps }] } },
  ]
  const snapshot = createOfficialSnapshot({ id: 'chongshi', rulesVersion: OFFICIAL_RULES_VERSION, cards, presets: [] })
  const a = createOfficialSeatState(Array.from({ length: 4 }, (_, i) => ({ id: `draw-${i}`, cardId: 'unit' })))
  a.hand = [{ id: 'source', cardId: effect.cardId }, ...Array.from({ length: count }, (_, i) => ({ id: `old-${i}`, cardId: 'unit' }))]
  const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: createOfficialSeatState() }, turn: 2, finale: null, battleMode: false, effect: null }
  const result = officialRules.resolveAction({ state, snapshot, seat: 'A', random: () => 0, action: { type: 'play-card', cardId: 'source' } })
  if (result.kind !== 'active') throw new Error('expected settled spell')
  expect(result.state.seats.A.discard.map(card => card.id)).toEqual(['source', ...Array.from({ length: count }, (_, i) => `old-${i}`)])
  expect(result.state.seats.A.hand.map(card => card.id)).toEqual(['draw-0', 'draw-1', 'draw-2', 'draw-3'])
  const events = result.events.flatMap(event => event.type === 'rule-event' ? [event.name] : [])
  expect(events.filter(name => name === 'hand-discarded')).toHaveLength(count)
  if (count) expect(events.lastIndexOf('hand-discarded')).toBeLessThan(events.indexOf('draw'))
  expect(result.state.seats.A.usedCardIds).toContain(effect.cardId)
})

it.each(['normal', 'pierce', 'group'] as const)('庇护 prevents %s damage until next own turn', attack => {
  const effect = definition('庇护')
  const cards: Card[] = [
    { id: 'unit', name: 'unit', kind: 'unit', flagship: false, data: { health: 12 } },
    { id: effect.cardId, name: '庇护', kind: 'spell', flagship: false, data: { oncePerTurn: true, effects: [{ trigger: effect.trigger, steps: effect.steps }] } },
    { id: 'attack', name: 'attack', kind: 'spell', flagship: false, data: { effects: [{ trigger: 'play', steps: attack !== 'group'
      ? [{ type: 'damage-unit', target: 'enemy', amount: 8, pierce: attack === 'pierce' }] : [{ type: 'damage-all-enemies', amount: 8 }] }] } },
  ]
  const snapshot = createOfficialSnapshot({ id: 'bihu', rulesVersion: OFFICIAL_RULES_VERSION, cards, presets: [] })
  const a = createOfficialSeatState(), b = createOfficialSeatState()
  a.ap = 3; a.hand = [{ id: 'source', cardId: effect.cardId }, { id: 'second', cardId: effect.cardId }]
  a.board = [{ ...unit('protected', 'unit'), hp: 12, shield: 5 }]
  b.board = [{ ...unit('enemy', 'unit'), hp: 12 }]; b.hand = [{ id: 'attack-card', cardId: 'attack' }]
  const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: b }, turn: 2, finale: null, battleMode: false, effect: null }
  const cast = (position: OfficialMatchState, target: string, source = 'source') => officialRules.resolveAction({ state: position, snapshot, seat: 'A', random: () => 0,
    action: { type: 'play-card', cardId: source, targets: [target] } })
  expect(cast(state, 'enemy').kind).toBe('rejected')
  const protectedResult = cast(state, 'protected')
  if (protectedResult.kind !== 'active') throw new Error('expected immunity')
  expect(cast(protectedResult.state, 'protected', 'second').kind).toBe('rejected')
  const next = officialRules.resolveAction({ state: protectedResult.state, snapshot, seat: 'A', random: () => 0, action: { type: 'end-turn' } })
  if (next.kind !== 'active') throw new Error('expected B turn')
  const damage = officialRules.resolveAction({ state: next.state, snapshot, seat: 'B', random: () => 0,
    action: { type: 'play-card', cardId: 'attack-card', ...(attack !== 'group' ? { targets: ['protected'] } : {}) } })
  if (damage.kind !== 'active') throw new Error('expected damage settlement')
  expect(damage.state.seats.A.board[0]).toMatchObject({ hp: 12, shield: 5, immune: true })
  const back = officialRules.resolveAction({ state: damage.state, snapshot, seat: 'B', random: () => 0, action: { type: 'end-turn' } })
  if (back.kind !== 'active') throw new Error('expected A turn')
  expect(back.state.seats.A.board[0].immune).toBe(false)
  expect(cast(back.state, 'protected', 'second').kind).toBe('active')
})

it('evolution does not inherit 庇护 immunity', () => {
  const cards: Card[] = [
    { id: 'base', name: 'base', kind: 'unit', flagship: false, data: { health: 5 } },
    { id: 'evolved', name: 'evolved', kind: 'unit', flagship: false, data: { health: 8, evolveFrom: ['base'] } },
  ]
  const snapshot = createOfficialSnapshot({ id: 'immune-evolution', rulesVersion: OFFICIAL_RULES_VERSION, cards, presets: [] })
  const a = createOfficialSeatState()
  a.hand = [{ id: 'evo-card', cardId: 'evolved' }]
  a.board = [{ ...unit('base-unit', 'base'), immune: true, hp: 5 }]
  const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: createOfficialSeatState() }, turn: 2, finale: null, battleMode: false, effect: null }
  const result = officialRules.resolveAction({ state, snapshot, seat: 'A', random: () => 0,
    action: { type: 'evolve', cardId: 'evo-card', targets: ['base-unit'] } })
  if (result.kind !== 'active') throw new Error('expected evolution')
  expect(result.state.seats.A.board[0].cardId).toBe('evolved')
  expect(result.state.seats.A.board[0].immune).not.toBe(true)
})

it.each([['虎啸', 3], ['藤缚', 5], ['暗哨', 0]] as const)('%s responds after enemy deployment and survives restoration', async (name, amount) => {
  const effect = definition(name)
  const cards: Card[] = [
    { id: 'unit', name: 'unit', kind: 'unit', flagship: false, data: { health: 10, effects: [{ trigger: 'enter', steps: [{ type: 'draw', amount: 1 }] }] } },
    { id: 'other', name: 'other', kind: 'unit', flagship: false, data: { health: 10 } },
    { id: effect.cardId, name, kind: 'trap', flagship: false, data: { effects: [{ trigger: effect.trigger, steps: effect.steps }] } },
  ]
  const snapshot = createOfficialSnapshot({ id: 'enter-response', rulesVersion: OFFICIAL_RULES_VERSION, cards, presets: [] })
  const a = createOfficialSeatState([{ id: 'a-draw', cardId: 'other' }]), b = createOfficialSeatState([{ id: 'b-draw', cardId: 'other' }])
  a.hand = [{ id: 'played', cardId: 'unit' }]; a.board = [{ ...unit('existing', 'other'), hp: 10 }]
  b.facedown = [{ id: 'trap', cardId: effect.cardId }]
  const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: b }, turn: 2, finale: null, battleMode: false, effect: null }
  const core = await MatchCore.create({ rules: officialRules, snapshot, state, activeSeat: 'A', random: { kind: 'recorded', inputs: [], consumed: 0 } })
  const offer = core.propose({ kind: 'action', seat: 'A', expectedRevision: 0, action: { type: 'play-card', cardId: 'played' } })
  if (offer.kind !== 'accepted' || offer.match.progress.kind !== 'waiting') throw new Error('expected response')
  expect(offer.match.state.seats.A.hand.map(card => card.id)).toEqual(['a-draw'])
  core.confirm(offer)
  const restored = await MatchCore.restore({ rules: officialRules, snapshot, match: JSON.parse(JSON.stringify(core.read())) })
  const pending = restored.read()
  if (pending.progress.kind !== 'waiting') throw new Error('expected response after restore')
  const decisionId = pending.progress.decision.id
  const respond = (pass: boolean) => restored.propose({ kind: 'decision', seat: 'B', expectedRevision: 1, decisionId,
    answer: pass ? { kind: 'pass' } : { kind: 'select', candidateIds: ['trap'] } })
  const pass = respond(true), flip = respond(false)
  if (pass.kind !== 'accepted' || flip.kind !== 'accepted') throw new Error('expected settlement')
  expect(pass.match.state.seats.A.board.find(card => card.id === 'played')?.hp).toBe(10)
  expect(pass.match.state.seats.B.facedown).toHaveLength(1)
  expect(flip.match.state.seats.A.board.find(card => card.id === 'played')?.hp).toBe(10 - amount)
  expect(flip.match.state.seats.A.board.find(card => card.id === 'existing')?.hp).toBe(10)
  expect(flip.match.state.seats.B.hand.map(card => card.id)).toEqual(name === '暗哨' ? ['b-draw'] : [])
  expect(flip.match.state.seats.B.facedown).toHaveLength(0)
})

it.each(['虎啸', '藤缚', '暗哨'])('%s does not respond to evolution', name => {
  const effect = definition(name)
  const cards: Card[] = [
    { id: 'base', name: 'base', kind: 'unit', flagship: false, data: { health: 5 } },
    { id: 'evolved', name: 'evolved', kind: 'unit', flagship: false, data: { health: 8, evolveFrom: ['base'] } },
    { id: effect.cardId, name, kind: 'trap', flagship: false, data: { effects: [{ trigger: effect.trigger, steps: effect.steps }] } },
  ]
  const snapshot = createOfficialSnapshot({ id: 'enter-evolution', rulesVersion: OFFICIAL_RULES_VERSION, cards, presets: [] })
  const a = createOfficialSeatState(), b = createOfficialSeatState()
  a.hand = [{ id: 'evo-card', cardId: 'evolved' }]; a.board = [{ ...unit('base-unit', 'base'), hp: 5 }]
  b.facedown = [{ id: 'trap', cardId: effect.cardId }]
  const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: b }, turn: 2, finale: null, battleMode: false, effect: null }
  const result = officialRules.resolveAction({ state, snapshot, seat: 'A', random: () => 0,
    action: { type: 'evolve', cardId: 'evo-card', targets: ['base-unit'] } })
  if (result.kind !== 'active') throw new Error('expected evolution without response')
  expect(result.state.seats.B.facedown).toHaveLength(1)
})

it('multiple deployment responses allow only one selected card', async () => {
  const tiger = definition('虎啸'), vine = definition('藤缚'), scout = definition('暗哨')
  const cards: Card[] = [
    { id: 'unit', name: 'unit', kind: 'unit', flagship: false, data: { health: 3 } },
    ...[tiger, vine, scout].map(effect => ({ id: effect.cardId, name: effect.legacyName, kind: 'trap' as const, flagship: false,
      data: { effects: [{ trigger: effect.trigger, steps: effect.steps }] } })),
  ]
  const snapshot = createOfficialSnapshot({ id: 'many-responses', rulesVersion: OFFICIAL_RULES_VERSION, cards, presets: [] })
  const a = createOfficialSeatState(), b = createOfficialSeatState([{ id: 'draw', cardId: 'unit' }])
  a.hand = [{ id: 'played', cardId: 'unit' }]
  b.facedown = [{ id: 'scout', cardId: scout.cardId }, { id: 'vine', cardId: vine.cardId }, { id: 'tiger', cardId: tiger.cardId }]
  const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: b }, turn: 2, finale: null, battleMode: false, effect: null }
  const core = await MatchCore.create({ rules: officialRules, snapshot, state, activeSeat: 'A', random: { kind: 'recorded', inputs: [], consumed: 0 } })
  const first = core.propose({ kind: 'action', seat: 'A', expectedRevision: 0, action: { type: 'play-card', cardId: 'played' } })
  if (first.kind !== 'accepted') throw new Error('expected offer')
  core.confirm(first)
  const pending = core.read()
  if (pending.progress.kind !== 'waiting') throw new Error('expected choice')
  expect(pending.progress.decision.choices.candidates.map(item => item.id).sort()).toEqual(['scout', 'tiger', 'vine'])
  const result = core.propose({ kind: 'decision', seat: 'B', expectedRevision: pending.revision, decisionId: pending.progress.decision.id,
    answer: { kind: 'select', candidateIds: ['tiger'] } })
  if (result.kind !== 'accepted') throw new Error('expected answer')
  core.confirm(result)
  expect(core.read().progress.kind).toBe('active')
  expect(core.read().state.seats.A.board).toHaveLength(0)
  expect(core.read().state.seats.B.facedown.map(card => card.id)).toEqual(['scout', 'vine'])
  expect(core.read().state.seats.B.hand).toHaveLength(0)
})

it.each([[0, 0], [3, 0], [5, 1]])('北冥之渊 locks next AP with ownTurn %i to %i', (priorTurns, expectedAp) => {
  const effect = definition('北冥之渊')
  const cards: Card[] = [
    { id: effect.cardId, name: effect.legacyName, kind: 'spell', flagship: false, data: { attr: '玄武', effects: [{ trigger: effect.trigger, steps: effect.steps }] } },
    { id: 'xuanwu', name: 'xuanwu', kind: 'spell', flagship: false, data: { attr: '玄武', effects: [{ trigger: 'play', steps: [{ type: 'draw', amount: 1 }] }] } },
  ]
  const snapshot = createOfficialSnapshot({ id: 'ap-lock', rulesVersion: OFFICIAL_RULES_VERSION, cards, presets: [] })
  const a = createOfficialSeatState(), b = createOfficialSeatState()
  a.hand = [{ id: 'source', cardId: effect.cardId }, { id: 'again', cardId: effect.cardId }, { id: 'other', cardId: 'xuanwu' }]; b.ownTurn = priorTurns
  const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: b }, turn: 2, finale: null, battleMode: false, effect: null }
  const result = officialRules.resolveAction({ state, snapshot, seat: 'A', random: () => 0, action: { type: 'play-card', cardId: 'source' } })
  if (result.kind !== 'active') throw new Error('expected effect')
  expect(result.state.seats.A.fieldLock).toBe('玄武')
  expect(result.state.seats.B.locked).toBe(true)
  expect(officialRules.resolveAction({ state: result.state, snapshot, seat: 'A', random: () => 0, action: { type: 'play-card', cardId: 'other' } }).kind).toBe('rejected')
  const next = officialRules.resolveAction({ state: result.state, snapshot, seat: 'A', random: () => 0, action: { type: 'end-turn' } })
  if (next.kind !== 'active') throw new Error('expected B turn')
  expect(next.state.seats.B).toMatchObject({ ap: expectedAp, locked: false, lockImmune: true })
  const back = officialRules.resolveAction({ state: next.state, snapshot, seat: 'B', random: () => 0, action: { type: 'end-turn' } })
  if (back.kind !== 'active') throw new Error('expected A turn')
  expect(back.state.seats.B.lockImmune).toBe(true)
  const immune = officialRules.resolveAction({ state: back.state, snapshot, seat: 'A', random: () => 0, action: { type: 'play-card', cardId: 'again' } })
  if (immune.kind !== 'active') throw new Error('expected immune lock attempt')
  expect(immune.state.seats.B.locked).toBe(false)
  const again = officialRules.resolveAction({ state: immune.state, snapshot, seat: 'A', random: () => 0, action: { type: 'end-turn' } })
  if (again.kind !== 'active') throw new Error('expected B turn again')
  expect(again.state.seats.B.lockImmune).toBe(false)
})

it.each([true, false])('commits the deployment response ahead of the saved entry choice (flip: %s)', async flip => {
  const entry = definition('焰羽')
  const response = definition('虎啸')
  const cards: Card[] = [
    { id: entry.cardId, name: entry.legacyName, kind: 'unit', flagship: false,
      data: { health: 3, effects: [{ trigger: entry.trigger, steps: entry.steps }] } },
    { id: response.cardId, name: response.legacyName, kind: 'trap', flagship: false,
      data: { effects: [{ trigger: response.trigger, steps: response.steps }] } },
  ]
  const snapshot = createOfficialSnapshot({ id: 'saved-entry', rulesVersion: OFFICIAL_RULES_VERSION, cards, presets: [] })
  const a = createOfficialSeatState(['first', 'second'].map(id => ({ id, cardId: entry.cardId })))
  const b = createOfficialSeatState()
  a.hand = [{ id: 'deployed', cardId: entry.cardId }]
  b.facedown = [{ id: 'response', cardId: response.cardId }]
  const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: b }, turn: 2,
    finale: null, battleMode: false, effect: null }
  const core = await MatchCore.create({ rules: officialRules, snapshot, state, activeSeat: 'A',
    random: { kind: 'recorded', inputs: [], consumed: 0 } })
  const offer = core.propose({ kind: 'action', seat: 'A', expectedRevision: 0,
    action: { type: 'play-card', cardId: 'deployed' } })
  if (offer.kind !== 'accepted' || offer.match.progress.kind !== 'waiting') throw new Error('expected response')
  expect(offer.match.progress.decision.owner).toBe('B')
  expect(offer.events.filter(event => event.type === 'effect-decision' && event.stage === 'offered')).toHaveLength(1)
  expect(offer.events).toContainEqual(expect.objectContaining({ name: 'cards-looked', privateTo: 'A' }))
  core.confirm(offer)

  const restored = await MatchCore.restore({ rules: officialRules, snapshot, match: JSON.parse(JSON.stringify(core.read())) })
  const responseResult = restored.propose({ kind: 'decision', seat: 'B', expectedRevision: 1, decisionId: offer.match.progress.decision.id,
    answer: flip ? { kind: 'select', candidateIds: ['response'] } : { kind: 'pass' } })
  if (responseResult.kind !== 'accepted' || responseResult.match.progress.kind !== 'waiting') throw new Error('expected restored entry choice')
  expect(responseResult.match.state.seats.A.board).toHaveLength(flip ? 0 : 1)
  expect(responseResult.match.state.seats.B.facedown).toHaveLength(flip ? 0 : 1)
  expect(responseResult.match.progress.decision.owner).toBe('A')
  expect(responseResult.match.progress.decision.choices.candidates.map(candidate => candidate.id)).toEqual(['first', 'second'])
  expect(responseResult.events).not.toContainEqual(expect.objectContaining({ name: 'cards-looked' }))
  restored.confirm(responseResult)

  const result = restored.propose({ kind: 'decision', seat: 'A', expectedRevision: 2, decisionId: responseResult.match.progress.decision.id,
    answer: { kind: 'select', candidateIds: ['second'] } })
  if (result.kind !== 'accepted') throw new Error('expected completed entry')
  expect(result.match.progress.kind).toBe('active')
  expect(result.match.state.seats.A.hand.map(card => card.id)).toEqual(['second'])
})

it.each(['cast', 'target', 'pass'] as const)('settles cast and targeted spell responses before damage (%s)', async branch => {
  const spell = definition('离火')
  const cast = definition('招摇')
  const target = definition('寒鉴')
  const cards: Card[] = [spell, cast, target].map(item => ({
    id: item.cardId, name: item.legacyName, kind: item === spell ? 'spell' : 'trap', flagship: false,
    data: { effects: [{ trigger: item.trigger, steps: item.steps as unknown as JsonValue }] },
  }))
  cards.push({ id: 'victim', name: 'victim', kind: 'unit', flagship: false, data: { health: 8 } })
  const snapshot = createOfficialSnapshot({ id: 'spell-response', rulesVersion: OFFICIAL_RULES_VERSION, cards, presets: [] })
  const a = createOfficialSeatState()
  const b = createOfficialSeatState()
  a.hand = [{ id: 'spell', cardId: spell.cardId }]
  b.board = [{ ...unit('victim', 'victim'), hp: 8 }]
  b.facedown = [{ id: 'cast', cardId: cast.cardId }, { id: 'target', cardId: target.cardId }]
  const state: OfficialMatchState = { seatOrder: ['A', 'B'], seats: { A: a, B: b }, turn: 2,
    finale: null, battleMode: false, effect: null }
  const core = await MatchCore.create({ rules: officialRules, snapshot, state, activeSeat: 'A',
    random: { kind: 'recorded', inputs: [], consumed: 0 } })
  const offer = core.propose({ kind: 'action', seat: 'A', expectedRevision: 0,
    action: { type: 'play-card', cardId: 'spell', targets: ['victim'] } })
  if (offer.kind !== 'accepted' || offer.match.progress.kind !== 'waiting') throw new Error('expected cast response')
  expect(offer.match.progress.decision.choices.candidates.map(candidate => candidate.id)).toEqual(['cast'])
  expect(offer.match.state.seats.A.hand).toEqual([])
  expect(offer.match.state.seats.A.discard).toEqual([])
  core.confirm(offer)

  const response = core.propose({ kind: 'decision', seat: 'B', expectedRevision: 1, decisionId: offer.match.progress.decision.id,
    answer: branch === 'cast' ? { kind: 'select', candidateIds: ['cast'] } : { kind: 'pass' } })
  if (response.kind !== 'accepted') throw new Error('expected cast response to settle')
  if (branch === 'cast') {
    expect(response.match.progress.kind).toBe('active')
    expect(response.match.state.seats.A.discard.map(card => card.id)).toEqual(['spell'])
    expect(response.match.state.seats.B.board[0].hp).toBe(8)
    expect(response.match.state.seats.B.facedown.map(card => card.id)).toEqual(['target'])
    return
  }
  if (response.match.progress.kind !== 'waiting') throw new Error('expected targeted response')
  expect(response.match.state.seats.A.discard).toEqual([])
  expect(response.match.progress.decision.choices.candidates.map(candidate => candidate.id)).toEqual(['target'])
  core.confirm(response)
  const result = core.propose({ kind: 'decision', seat: 'B', expectedRevision: 2, decisionId: response.match.progress.decision.id,
    answer: branch === 'target' ? { kind: 'select', candidateIds: ['target'] } : { kind: 'pass' } })
  if (result.kind !== 'accepted') throw new Error('expected spell to settle')
  expect(result.match.progress.kind).toBe('active')
  expect(result.match.state.seats.A.discard.map(card => card.id)).toEqual(['spell'])
  expect(result.match.state.seats.B.board[0].hp).toBe(branch === 'target' ? 8 : 3)
  expect(result.match.state.seats.B.facedown.map(card => card.id)).toEqual(branch === 'target' ? ['cast'] : ['cast', 'target'])
})
