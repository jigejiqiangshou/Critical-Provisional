import type { EffectAudit } from './initial-effect-audit'

/**
 * Per-card mappings checked against both legacy games and the inventory's card
 * face. Keep the approved definitions independent of the migrated catalog.
 */
export const supportedEffectAudits: readonly EffectAudit[] = [
  {
    // Both legacy selection handlers restrict shieldUnit to the caster's board.
    legacyName: '凝霜',
    cardId: 'initial:ningshuang',
    sourceDigest: 'bde069d89d3c24bcb4d7898cf1502045bf7f0e417c65b6645041dc42c8ec7fc5',
    approvedDefinitions: [
      { trigger: 'play', steps: [{ type: 'shield-unit', amount: 5, target: 'own' }] },
    ],
    fields: { effect: { kind: 'effect', reference: 'play:shield-unit' } },
    steps: { effect: 'play:0:shield-unit' },
  },
  {
    // The mandatory discard is an enter result. An empty hand still draws.
    legacyName: '渊瞳',
    cardId: 'initial:yuantong',
    sourceDigest: 'bc376669653034e25599ba6ce11e0e398ebf652bd0258dafb1d1d7551912c1e5',
    approvedDefinitions: [
      { trigger: 'enter', steps: [{ type: 'discard-hand', amount: 1 }, { type: 'draw', amount: 1 }] },
    ],
    fields: { enter: { kind: 'effect', reference: 'enter:discard-hand' } },
    steps: { 'enter.0': 'enter:0:discard-hand', 'enter.1': 'enter:1:draw' },
  },
  {
    // The half-life payment leaves at least one point of life and precedes draw.
    legacyName: '搏命',
    cardId: 'initial:boming',
    sourceDigest: '07b818572ed7727a2eb71054841a3b162e8dc6585dbc9dde3f8887528bb597cd',
    approvedDefinitions: [
      { trigger: 'play', steps: [{ type: 'pay-life', amount: 'half' }, { type: 'draw', amount: 5 }] },
    ],
    fields: { effect: { kind: 'effect', reference: 'play:pay-life' } },
    steps: { 'effect.0': 'play:0:pay-life', 'effect.1': 'play:1:draw' },
  },
  {
    legacyName: '金乌',
    cardId: 'initial:jinwu',
    sourceDigest: '07dcb48f5e31b9ea170496163e4c6ce5914245b8ddc606ddafbdfd02a932bf05',
    approvedDefinitions: [{ trigger: 'attack-core', steps: [{ type: 'bonus-core-attack', amount: 2 }] }],
    fields: { passive: { kind: 'effect', reference: 'attack-core:bonus-core-attack' } },
    steps: { passive: 'attack-core:0:bonus-core-attack' },
  },
  {
    legacyName: '天狼',
    cardId: 'initial:tianlang',
    sourceDigest: 'c2b63e66e5ca585ba47ac6a40ff5655fd7ab5b3a1b82181061088d2ddf626468',
    approvedDefinitions: [{ trigger: 'attack-core', steps: [{ type: 'bonus-core-attack', amount: 1 }] }],
    fields: { passive: { kind: 'effect', reference: 'attack-core:bonus-core-attack' } },
    steps: { passive: 'attack-core:0:bonus-core-attack' },
  },
  {
    // The legacy core-target path omits pre-strike. A unit killed by pre-strike takes no regular hit.
    legacyName: '朱厌',
    cardId: 'initial:zhuyan',
    sourceDigest: 'ac2bae2af91a2a4fc0e089ab3179961d91b13cb37533f85b4c8d098b31609a4b',
    approvedDefinitions: [{ trigger: 'attack-unit', steps: [{ type: 'pre-strike', amount: 1 }] }],
    fields: { passive: { kind: 'effect', reference: 'attack-unit:pre-strike' } },
    steps: { passive: 'attack-unit:0:pre-strike' },
  },
  {
    legacyName: '燎原',
    cardId: 'initial:liaoyuan',
    sourceDigest: '3a43cae217ebcca39a3e89178fd69c151586c6e20fc3179c0199eafe9505ac9c',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'lock-field', attr: '朱雀' }, { type: 'damage-all-enemies', amount: 3, pierce: false }] }],
    fields: { effect: { kind: 'effect', reference: 'play:damage-all-enemies' }, fieldLock: { kind: 'effect', reference: 'play:lock-field' } },
    steps: { effect: 'play:1:damage-all-enemies' },
  },
  {
    legacyName: '三昧真火',
    cardId: 'initial:sanmeizhenhuo',
    sourceDigest: 'e169a48a3c8e1dd5aa081e79a640d9423abee46b9b2efc402f985b93ac1652c0',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'lock-field', attr: '朱雀' }, { type: 'destroy-unit', target: 'enemy' }] }],
    fields: { effect: { kind: 'effect', reference: 'play:destroy-unit' }, fieldLock: { kind: 'effect', reference: 'play:lock-field' } },
    steps: { effect: 'play:1:destroy-unit' },
  },
  {
    legacyName: '北冥之渊',
    cardId: 'initial:beimingzhiyuan',
    sourceDigest: '2f5954d2fac9b0e5210c807e1e7a5733ee20b7dfddb4c2c5e33a09be10f4c8cb',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'lock-field', attr: '玄武' }, { type: 'lock-next-ap' }] }],
    fields: { effect: { kind: 'effect', reference: 'play:lock-next-ap' }, fieldLock: { kind: 'effect', reference: 'play:lock-field' } },
    steps: { effect: 'play:1:lock-next-ap' },
  },
  {
    legacyName: '白虹',
    cardId: 'initial:baihong',
    sourceDigest: 'ab25f4c4c422d6299b5f53adb2600a9abc0c1afbe0842b5515126be918d1ad26',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'lock-field', attr: '白虎' }, { type: 'damage-all-enemies', amount: 4, pierce: true }] }],
    fields: { effect: { kind: 'effect', reference: 'play:damage-all-enemies' }, fieldLock: { kind: 'effect', reference: 'play:lock-field' } },
    steps: { effect: 'play:1:damage-all-enemies' },
  },
  {
    legacyName: '湮灭',
    cardId: 'initial:yanmie',
    sourceDigest: 'f3f100e760a357e97c9c30a255a885670b2416daaa7d2d145db62b5500badde5',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'lock-own-attacks' }, { type: 'destroy-unit', target: 'enemy' }] }],
    fields: { effect: { kind: 'effect', reference: 'play:destroy-unit' }, selfAttackLock: { kind: 'effect', reference: 'play:lock-own-attacks' } },
    steps: { effect: 'play:1:destroy-unit' },
  },
  {
    // The defending seat may flip the response or keep it covered.
    legacyName: '镇岳',
    cardId: 'initial:zhenyue',
    sourceDigest: 'bff3d01a350dea12337e30756e52eb550a5467017114415f11a377a68e3ee69e',
    approvedDefinitions: [{ trigger: 'attack-core', steps: [{ type: 'cancel-attack' }] }],
    fields: { trap: { kind: 'effect', reference: 'attack-core:cancel-attack' } },
    steps: { 'trap.effect': 'attack-core:0:cancel-attack' },
  },
  {
    // Draw follows damage regardless of whether the targeted unit survives.
    legacyName: '炎纹',
    cardId: 'initial:yanwen',
    sourceDigest: '159f3dfd28252956c134ead80163228588b1cefaac33dbc0be20e219e2e460c7',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'damage-unit', amount: 3, target: 'enemy' }, { type: 'draw', amount: 1 }] }],
    fields: { effect: { kind: 'effect', reference: 'play:damage-unit' } },
    steps: { 'effect.0': 'play:0:damage-unit', 'effect.1': 'play:1:draw' },
  },
  {
    // The draw depends on this damage destroying its target.
    legacyName: '裂金',
    cardId: 'initial:liejin',
    sourceDigest: 'c98d1defb4cef7c2dd8be6bad496d1cc5a15218990549fb7f395a76b30c62613',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'damage-unit', target: 'enemy', amount: 5 }, { type: 'draw-if-killed', amount: 1 }] }],
    fields: { effect: { kind: 'effect', reference: 'play:damage-unit' } },
    steps: { 'effect.0': 'play:0:damage-unit', 'effect.1': 'play:1:draw-if-killed' },
  },
  {
    // Pay the full discard before draw. The bonus reads the discarded card, not the cards drawn.
    legacyName: '炽羽',
    cardId: 'initial:chiyu',
    sourceDigest: 'e5ce162bb92db061c4e03fe23ab174c5168c4f1da71cfee6a8b767c70d0145b2',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'hand-cost', amount: 1, canPass: false, onSelect: [{ type: 'draw', amount: 2 }, { type: 'buff-if-discarded-attribute', attr: '朱雀', amount: 1 }] }] }],
    fields: { effect: { kind: 'effect', reference: 'play:hand-cost' } },
    steps: { 'effect.0': 'play:0:hand-cost', 'effect.1': 'play:0.0:draw', 'effect.2': 'play:0.1:buff-if-discarded-attribute' },
  },
  {
    // The third card is drawn only if the paid discard was a unit.
    legacyName: '了断',
    cardId: 'initial:liaoduan',
    sourceDigest: 'ad440316fa12b21980eefb097f3c78bc71beb556f8aa20e62800ce6c5eef7667',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'hand-cost', amount: 1, canPass: false, onSelect: [{ type: 'draw', amount: 2 }, { type: 'draw-if-discarded-unit', amount: 1 }] }] }],
    fields: { effect: { kind: 'effect', reference: 'play:hand-cost' } },
    steps: { 'effect.0': 'play:0:hand-cost', 'effect.1': 'play:0.0:draw', 'effect.2': 'play:0.1:draw-if-discarded-unit' },
  },
]
