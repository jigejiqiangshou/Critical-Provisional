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
    // Legacy core attacks omit pre-strike. The migrated core applies the documented T045 ruling.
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
  {
    // Both legacy human handlers allow any owned unit. The face describes a 朱雀 target.
    legacyName: '烈焰奔袭',
    cardId: 'initial:lienyanbenxi',
    sourceDigest: '78e39679c4e80b8f222c5e91325bddd7cbcffb989ead8cda6264f6b15b4bf678',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'buff-unit', target: 'own', attack: 1, health: 0, rush: true }] }],
    fields: { effect: { kind: 'effect', reference: 'play:buff-unit' } },
    steps: { effect: 'play:0:buff-unit' },
  },
  {
    // The legacy recovery panel includes all discard cards and permits passing.
    legacyName: '兑换',
    cardId: 'initial:duihuan',
    sourceDigest: '9710ed91d6acf5292953970993b3ae86fcb06fd0b5ffefdc909a638fee1d858e',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'recover-discard', canPass: true, amount: 1 }] }],
    fields: { effect: { kind: 'effect', reference: 'play:recover-discard' } },
    steps: { effect: 'play:0:recover-discard' },
  },
  {
    // The optional response cancels the spell before its result steps.
    legacyName: '招摇',
    cardId: 'initial:zhaoyao',
    sourceDigest: '964337a9507c0fbe16f8c29d5108bc1dc6d1bdf4383262b882d974cbc21245d8',
    approvedDefinitions: [{ trigger: 'enemy-spell', steps: [{ type: 'cancel-spell' }] }],
    fields: { trap: { kind: 'effect', reference: 'enemy-spell:cancel-spell' } },
    steps: { 'trap.effect': 'enemy-spell:0:cancel-spell' },
  },
  {
    // Both legacy human cast paths open this window even for caster-owned targets.
    legacyName: '寒鉴',
    cardId: 'initial:hanjian',
    sourceDigest: '326f4b96fdf3e3fc4689dabb781586e90d7934315d0864e075f8b8b4ebc87076',
    approvedDefinitions: [{ trigger: 'enemy-targeted-spell', steps: [{ type: 'cancel-spell' }] }],
    fields: { trap: { kind: 'effect', reference: 'enemy-targeted-spell:cancel-spell' } },
    steps: { 'trap.effect': 'enemy-targeted-spell:0:cancel-spell' },
  },
  {
    // The legacy attacking window occurs on a unit target. Its stun leaves the current hit intact.
    legacyName: '冰封',
    cardId: 'initial:bingfeng',
    sourceDigest: '145ce29c36769b39230b207d4f4cb58b2f071c4bf999b881d0a35c9b3b0642f2',
    approvedDefinitions: [{ trigger: 'enemy-attacking', steps: [{ type: 'stun-unit', target: 'enemy' }] }],
    fields: { trap: { kind: 'effect', reference: 'enemy-attacking:stun-unit' } },
    steps: { 'trap.effect': 'enemy-attacking:0:stun-unit' },
  },
  {
    legacyName: '虎啸',
    cardId: 'initial:huxiao',
    sourceDigest: '918022e6f15afc65756a849e08eac743556a41cfd8ca4416222802bb8a0403f4',
    approvedDefinitions: [{ trigger: 'enemy-enter', steps: [{ type: 'damage-unit', target: 'enemy', amount: 3 }] }],
    fields: { trap: { kind: 'effect', reference: 'enemy-enter:damage-unit' } },
    steps: { 'trap.effect': 'enemy-enter:0:damage-unit' },
  },
  {
    legacyName: '藤缚',
    cardId: 'initial:tengfu',
    sourceDigest: '9034e58564a9f374f4c8def783f119a67fd8916758435da46608bd2672b358be',
    approvedDefinitions: [{ trigger: 'enemy-enter', steps: [{ type: 'damage-unit', target: 'enemy', amount: 5 }] }],
    fields: { trap: { kind: 'effect', reference: 'enemy-enter:damage-unit' } },
    steps: { 'trap.effect': 'enemy-enter:0:damage-unit' },
  },
  {
    legacyName: '暗哨',
    cardId: 'initial:anshao',
    sourceDigest: '00623850cbe9de8ab9594d45b4e4a64eda8464421434e1197a9f34296b04897a',
    approvedDefinitions: [{ trigger: 'enemy-enter', steps: [{ type: 'draw', amount: 1 }] }],
    fields: { trap: { kind: 'effect', reference: 'enemy-enter:draw' } },
    steps: { 'trap.effect': 'enemy-enter:0:draw' },
  },
  {
    // A hand discard is optional and settles after the current action.
    legacyName: '朱雀羽',
    cardId: 'initial:zhuqueyu',
    sourceDigest: '5db61331cedc39f71d94abf46e6c4d225703261ce5ae514a7202b88edb5e2613',
    approvedDefinitions: [{
      trigger: 'death',
      timing: 'after-action',
      steps: [{ type: 'hand-cost', amount: 1, canPass: true, onSelect: [{ type: 'draw', amount: 2 }] }],
    }],
    fields: { deathrattle: { kind: 'effect', reference: 'death:hand-cost' } },
    steps: { deathrattle: ['death:0:hand-cost', 'death:0.0:draw'] },
  },
  {
    // Starts with shield 3 and restores it at the owner's turn start.
    legacyName: '玄龟',
    cardId: 'initial:xuangui',
    sourceDigest: 'c3acb23281391a349b02a5e95f124a7f1b68dc39b4aa8d4b650e85cc82f1dc22',
    approvedDefinitions: [],
    fields: { kw: { kind: 'core', reference: 'kw' }, shield: { kind: 'core', reference: 'shield' } },
    steps: {},
  },
  {
    // Rush is intrinsic. Its evolution is registered on the destination card.
    legacyName: '残牙',
    cardId: 'initial:canya',
    sourceDigest: 'ac5ddf9e06327591c308266581e3bab9e7a7d0ebd8682c6839fafbea511c7ce7',
    approvedDefinitions: [],
    fields: { kw: { kind: 'core', reference: 'kw' } },
    steps: {},
  },
  {
    // Unlike 朱雀羽, its death draw is immediate, with no player decision.
    legacyName: '毕方',
    cardId: 'initial:bifang',
    sourceDigest: '7382cfd2d8e62fd7ec78edc39b5200a1399cc0745873390058e2128a555ee527',
    approvedDefinitions: [{ trigger: 'death', steps: [{ type: 'draw', amount: 1 }] }],
    fields: { deathrattle: { kind: 'effect', reference: 'death:draw' }, kw: { kind: 'core', reference: 'kw' } },
    steps: { deathrattle: 'death:0:draw' },
  },
  {
    legacyName: '冰夷',
    cardId: 'initial:bingyi',
    sourceDigest: 'e53bfa795b841e999704f36096e015e322d5747cccf8b56bdf5040e8b3b2f1a9',
    approvedDefinitions: [{ trigger: 'death', steps: [{ type: 'draw', amount: 1 }] }],
    fields: { deathrattle: { kind: 'effect', reference: 'death:draw' }, kw: { kind: 'core', reference: 'kw' } },
    steps: { deathrattle: 'death:0:draw' },
  },
  {
    legacyName: '青苗',
    cardId: 'initial:qingmiao',
    sourceDigest: 'faa63b41afea1b2703e5f9c218cbbe02318135f1bb20a82246a08c69dc7eee1c',
    approvedDefinitions: [{ trigger: 'death', steps: [{ type: 'draw', amount: 1 }] }],
    fields: { deathrattle: { kind: 'effect', reference: 'death:draw' }, kw: { kind: 'core', reference: 'kw' } },
    steps: { deathrattle: 'death:0:draw' },
  },
  {
    legacyName: '青鸾',
    cardId: 'initial:qingluan',
    sourceDigest: 'f05cf73963e667adde802849a81e3e73ea95e579161ebe15c433c7587199ef5f',
    approvedDefinitions: [{ trigger: 'enter', steps: [{ type: 'draw', amount: 1 }] }],
    fields: { enter: { kind: 'effect', reference: 'enter:draw' }, kw: { kind: 'core', reference: 'kw' } },
    steps: { 'enter.0': 'enter:0:draw' },
  },
  {
    // The owner's board must be empty before the unit enters and heals.
    legacyName: '麒麟',
    cardId: 'initial:qilin',
    sourceDigest: 'fac43baabeb3b183e073e2c901618dda099850498d612004cf5f02cf7263ed8c',
    approvedDefinitions: [{ trigger: 'enter', steps: [{ type: 'heal-core', amount: 3 }] }],
    fields: { enter: { kind: 'effect', reference: 'enter:heal-core' }, kw: { kind: 'core', reference: 'kw' }, summonCondition: { kind: 'core', reference: 'summonCondition' } },
    steps: { 'enter.0': 'enter:0:heal-core' },
  },
  {
    legacyName: '洞察',
    cardId: 'initial:dongcha',
    sourceDigest: '4a8472fd2aadd181eaa929628b9142c543e76bbf5ee4acc577c5fb0f896c08e7',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'draw', amount: 2 }] }],
    fields: { effect: { kind: 'effect', reference: 'play:draw' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:draw' },
  },
  {
    legacyName: '春风',
    cardId: 'initial:chunfeng',
    sourceDigest: '270d87d31f9086d555245a6af313ac062ec2f55a872841d1a7bca7f8139ff0ec',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'heal-core', amount: 5 }] }],
    fields: { effect: { kind: 'effect', reference: 'play:heal-core' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:heal-core' },
  },
  {
    legacyName: '复苏',
    cardId: 'initial:fusu',
    sourceDigest: '9317fe8b0813a351558ca35e1d4e4276167e32a72ea3aa8bc59e657d5e06dec7',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'heal-core', amount: 8 }] }],
    fields: { effect: { kind: 'effect', reference: 'play:heal-core' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:heal-core' },
  },
  {
    legacyName: '回天',
    cardId: 'initial:huitian',
    sourceDigest: '5603baeed1253927efe8619709e90fc809074c39b712c3b912a039cddf51d545',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'heal-core', amount: 12 }] }],
    fields: { effect: { kind: 'effect', reference: 'play:heal-core' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:heal-core' },
  },
  {
    // The legacy target picker restricts stun to the opponent's board.
    legacyName: '弱水',
    cardId: 'initial:ruoshui',
    sourceDigest: '7d2665392b8b92e0a6a336f618a1054261680dc0a94b9a928f7a9ccd5bb9ef55',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'stun-unit', target: 'enemy' }] }],
    fields: { effect: { kind: 'effect', reference: 'play:stun-unit' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:stun-unit' },
  },
  {
    // The legacy target picker restricts immunity to the caster's board.
    legacyName: '庇护',
    cardId: 'initial:bihu',
    sourceDigest: 'd9705c40399539f2aecb4500179198708b9b7360327c57c4b8e4547992cc2276',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'immunize-unit', target: 'own' }] }],
    fields: { effect: { kind: 'effect', reference: 'play:immunize-unit' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:immunize-unit' },
  },
  {
    // Heal to the 50-point cap, then add shield even at full health.
    legacyName: '龟息',
    cardId: 'initial:guixi',
    sourceDigest: 'd93a3a985dca5c3e628bf729e46bf5fca3798f833a235849ad67140c41e11b1d',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'heal-core', amount: 6 }, { type: 'shield-core', amount: 3 }] }],
    fields: { effect: { kind: 'effect', reference: 'play:heal-core' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: ['play:0:heal-core', 'play:1:shield-core'] },
  },
  {
    // An empty hand still draws four after the discard-all step.
    legacyName: '重筮',
    cardId: 'initial:chongshi',
    sourceDigest: '678559a5fce1144650db70d727c75c670517c5e8d53a61ce1853fe654ef41e72',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'discard-all-hand' }, { type: 'draw', amount: 4 }] }],
    fields: { effect: { kind: 'effect', reference: 'play:discard-all-hand' }, once: { kind: 'core', reference: 'once' } },
    steps: { 'effect.0': 'play:0:discard-all-hand', 'effect.1': 'play:1:draw' },
  },
  {
    // Choose one discard card without passing. An empty discard still mills two.
    legacyName: '引流',
    cardId: 'initial:yinliu',
    sourceDigest: 'c84008519ef8fbc241f6aee818b64120fb9128c684526494eebeb03fe8238b81',
    approvedDefinitions: [{ trigger: 'skill', steps: [{ type: 'move-zone-cards', from: 'discard', to: 'ice', amount: 1, choose: true }, { type: 'move-zone-cards', from: 'deck', to: 'discard', amount: 2 }] }],
    fields: { skill: { kind: 'effect', reference: 'skill:move-zone-cards' } },
    steps: { 'skill.effect.0': 'skill:0:move-zone-cards', 'skill.effect.1': 'skill:1:move-zone-cards' },
  },
  {
    // The draw precedes the mandatory ice transfer. Legacy permits covered-response cards and excludes aces.
    legacyName: '承波',
    cardId: 'initial:chengbo',
    sourceDigest: 'b8b5859e9b71953ed1cc9a7c83262b8ccbf3f093a18810b858be1bbd524f89a3',
    approvedDefinitions: [{ trigger: 'skill', steps: [{ type: 'draw', amount: 1 }, { type: 'move-zone-cards', from: 'hand', to: 'ice', amount: 1, choose: true, nonAce: true }] }],
    fields: { skill: { kind: 'effect', reference: 'skill:draw' } },
    steps: { 'skill.effect.0': 'skill:0:draw', 'skill.effect.1': 'skill:1:move-zone-cards' },
  },
  {
    // Each surviving listener draws once. The destroyed instance can transfer to ice only once.
    legacyName: '蓄塘',
    cardId: 'initial:xutang',
    sourceDigest: '8c0a056ff9e6734c65f36a2c79f79ce67031b1b36a42e5a2280654403e97b196',
    approvedDefinitions: [{ trigger: 'skill', steps: [{ type: 'move-zone-cards', from: 'deck', to: 'ice', amount: 1 }, { type: 'draw', amount: 1 }] }, { trigger: 'own-unit-died', steps: [{ type: 'stow-dead-unit', draw: 1 }] }],
    fields: { skill: { kind: 'effect', reference: 'skill:move-zone-cards' }, onEvent: { kind: 'effect', reference: 'own-unit-died:stow-dead-unit' } },
    steps: { 'skill.effect.0': 'skill:0:move-zone-cards', 'skill.effect.1': 'skill:1:draw', 'onEvent.effect': 'own-unit-died:0:stow-dead-unit' },
  },
  {
    // Shuffle before drawing. The legacy skill shuffles even when ice is empty.
    legacyName: '回潮',
    cardId: 'initial:huichao',
    sourceDigest: 'a5d15a617d58a49c90793bb08fe750b1acee2ef85b686a13b14fc0f6194617ec',
    approvedDefinitions: [{ trigger: 'skill', steps: [{ type: 'move-zone-cards', from: 'ice', to: 'deck', amount: 'all', shuffle: true }, { type: 'draw', amount: 2 }] }],
    fields: { skill: { kind: 'effect', reference: 'skill:move-zone-cards' }, kw: { kind: 'core', reference: 'kw' }, evolveFrom: { kind: 'core', reference: 'evolveFrom' }, evoStage: { kind: 'core', reference: 'evoStage' } },
    steps: { 'skill.effect': ['skill:0:move-zone-cards', 'skill:1:draw'] },
  },
  {
    // This ace costs one AP and requires an opposing unit. Returned units bypass death effects.
    legacyName: '归根',
    cardId: 'initial:guigen',
    sourceDigest: 'd984b70028f40559fa7d5134e57a5ab26b75549cfed9cd476b6b9ca255fffbae',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'bounce-enemy-board' }] }],
    fields: { effect: { kind: 'effect', reference: 'play:bounce-enemy-board' } },
    steps: { effect: 'play:0:bounce-enemy-board' },
  },
  {
    // Returning a non-ace card is a mandatory condition. The subsequent named search may be declined.
    legacyName: '汇流',
    cardId: 'initial:baichuan-huiliu',
    sourceDigest: '54ef0762a41f65b3d518857b5049ebe1e6afbb913c650eef725a374fda10513d',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'move-zone-cards', from: 'hand', to: 'deck', amount: 1, choose: true, nonAce: true, shuffle: true, requiredForFollowingSteps: true }, { type: 'search-deck', canPass: true, amount: 1, noTier: true, names: ['输川', '引流', '承波', '蓄塘'] }] }],
    fields: { effect: { kind: 'effect', reference: 'play:move-zone-cards' } },
    steps: { 'effect.0': 'play:0:move-zone-cards', 'effect.1': 'play:1:search-deck' },
  },
  {
    // The optional search is limited to the four named bases.
    legacyName: '归源',
    cardId: 'initial:guiyuan',
    sourceDigest: '22f7706d936a296a22832368f872d5f0b15490d90d9055e5dd304fd872a1a7b8',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'search-deck', canPass: true, amount: 1, noTier: true, names: ['输川', '引流', '承波', '蓄塘'] }] }],
    fields: { effect: { kind: 'effect', reference: 'play:search-deck' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:search-deck' },
  },
  {
    // The holder may decline. Both legacy pages reflect to the originating seat’s core when one exists.
    legacyName: '涅槃余烬',
    cardId: 'initial:niepanyujin',
    sourceDigest: 'a8f6f072dcb3fbcd9245aae36affb84ee08b9ef4b985b4fe5397ddc6b25f5b0e',
    approvedDefinitions: [{ trigger: 'core-damaged', steps: [{ type: 'reflect-core-damage', amount: 3 }] }],
    fields: { trap: { kind: 'effect', reference: 'core-damaged:reflect-core-damage' } },
    steps: { 'trap.effect': 'core-damaged:0:reflect-core-damage' },
  },
  {
    // The face describes prevention. Both legacy paths consume a revealed response after damage with no prevention callback.
    legacyName: '化险',
    cardId: 'initial:huaxian',
    sourceDigest: '6689792a1652ef3a132805f447574ad4116915450b2cb8360a097ba332055957',
    approvedDefinitions: [{ trigger: 'core-damaged', steps: [{ type: 'prevent-core-damage', amount: 5 }] }],
    fields: { trap: { kind: 'effect', reference: 'core-damaged:prevent-core-damage' } },
    steps: { 'trap.effect': 'core-damaged:0:prevent-core-damage' },
  },
  {
    // Human attacks check both targets. Legacy AI checks core attacks only.
    legacyName: '焰迹',
    cardId: 'initial:yanji',
    sourceDigest: '452499fd441f95d38fe4170280018c332dc31afe510fb98f690ed224a1c034bc',
    approvedDefinitions: [{ trigger: 'own-attack-settled', steps: [{ type: 'damage-core-per-discarded-unit' }] }],
    fields: { trap: { kind: 'effect', reference: 'own-attack-settled:damage-core-per-discarded-unit' } },
    steps: { 'trap.effect': 'own-attack-settled:0:damage-core-per-discarded-unit' },
  },
  {
    // After a completed attack, the attacker takes three damage that its own shield may absorb.
    legacyName: '螣蛇',
    cardId: 'initial:tengshe',
    sourceDigest: '0d0ea4696d5d32c1699ddafe04e0513a7df9c8d2a8036422b33a8aae2e6f0117',
    approvedDefinitions: [{ trigger: 'after-attack', steps: [{ type: 'damage-unit', target: 'own', amount: 3 }] }],
    fields: { kw: { kind: 'core', reference: 'kw' }, shield: { kind: 'core', reference: 'shield' }, overheat: { kind: 'effect', reference: 'after-attack:damage-unit' } },
    steps: {},
  },
  {
    // Skill locks the source and registers +1 attack per friendly death for the turn.
    legacyName: '火鸦',
    cardId: 'initial:huoya',
    sourceDigest: '6cb732cdb58ef42f315e37b1a2434cf2e4a5697a9637c9f5aa943b99b31d7032',
    approvedDefinitions: [{ trigger: 'skill', steps: [{ type: 'register-death-attack-bonus', amount: 1 }] }],
    fields: { skill: { kind: 'effect', reference: 'skill:register-death-attack-bonus' } },
    steps: { 'skill.effect': 'skill:0:register-death-attack-bonus' },
  },
  {
    // Its attack against the opposing core receives +2.
    legacyName: '三足金乌',
    cardId: 'initial:sanzujinwu',
    sourceDigest: 'a88e22d6ed827171b0209d452804f09abfdf6e57a635c5b3332bdf5ae55da898',
    approvedDefinitions: [{ trigger: 'attack-core', steps: [{ type: 'bonus-core-attack', amount: 2 }] }],
    fields: { passive: { kind: 'effect', reference: 'attack-core:bonus-core-attack' }, kw: { kind: 'core', reference: 'kw' }, evolveFrom: { kind: 'core', reference: 'evolveFrom' }, evoStage: { kind: 'core', reference: 'evoStage' } },
    steps: { passive: 'attack-core:0:bonus-core-attack' },
  },
  {
    // Both legacy death handlers read the destroyed unit’s event. The highest-attack opposing unit is chosen automatically.
    legacyName: '烬鸢',
    cardId: 'initial:jinyuan',
    sourceDigest: '561a45eb21fbc9c8fe873cf08ac1adbb593a3cc87e7030942731b455ade97a03',
    approvedDefinitions: [{ trigger: 'death', steps: [{ type: 'damage-highest-enemy', amount: 2 }] }],
    fields: { onEvent: { kind: 'effect', reference: 'death:damage-highest-enemy' }, kw: { kind: 'core', reference: 'kw' }, evolveFrom: { kind: 'core', reference: 'evolveFrom' }, evoStage: { kind: 'core', reference: 'evoStage' } },
    steps: { 'onEvent.effect': 'death:0:damage-highest-enemy' },
  },
  {
    // Its entry shields every other owned unit, excluding the source.
    legacyName: '冰尉',
    cardId: 'initial:bingwei',
    sourceDigest: '9084c3eeb2526c313c4ef76e65b4c484034939d78dc1f4a0419586f91f0ed026',
    approvedDefinitions: [{ trigger: 'enter', steps: [{ type: 'shield-all-own', amount: 1, excludeSource: true }] }],
    fields: { enter: { kind: 'effect', reference: 'enter:shield-all-own' }, kw: { kind: 'core', reference: 'kw' }, evolveFrom: { kind: 'core', reference: 'evolveFrom' }, evoStage: { kind: 'core', reference: 'evoStage' } },
    steps: { 'enter.0': 'enter:0:shield-all-own' },
  },
  {
    // Mandatory entry result. An empty hand does not prevent deployment.
    legacyName: '共工',
    cardId: 'initial:gonggong',
    sourceDigest: '00137ae67355fe837342e2805f9ddcf64afdff77118c43ade38d2cd471b20a9e',
    approvedDefinitions: [{ trigger: 'enter', steps: [{ type: 'discard-hand', amount: 1 }] }],
    fields: { enter: { kind: 'effect', reference: 'enter:discard-hand' }, kw: { kind: 'core', reference: 'kw' }, shield: { kind: 'core', reference: 'shield' } },
    steps: { 'enter.0': 'enter:0:discard-hand' },
  },
  {
    // The skill draws without AP. Separate per-turn skill and same-name deployment limits apply.
    legacyName: '白泽',
    cardId: 'initial:baize',
    sourceDigest: 'c23d047c5a593cdb34a3b6630bf2a383d5e78266011677b4c0703a874c4c181f',
    approvedDefinitions: [{ trigger: 'skill', steps: [{ type: 'draw', amount: 1 }] }],
    fields: { skill: { kind: 'effect', reference: 'skill:draw' }, once: { kind: 'core', reference: 'once' } },
    steps: { 'skill.effect': 'skill:0:draw' },
  },
  {
    // The legacy human picker permits all owned units, including units outside 白虎.
    legacyName: '庚金',
    cardId: 'initial:gengjin',
    sourceDigest: '44c60f05caf5f449ae15002c964efd94290cfa8bb9da47d69a24b8c5b54323a7',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'pierce-unit', target: 'own' }] }],
    fields: { effect: { kind: 'effect', reference: 'play:pierce-unit' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:pierce-unit' },
  },
  {
    // The optional recovery can target any card in own discard.
    legacyName: '溯源',
    cardId: 'initial:suyuan',
    sourceDigest: 'cb7a9dbe4e896bbbc669f98bdda1c080f56dfaae20e1e9921a46f71de1ee03ec',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'recover-discard', canPass: true, amount: 1 }] }],
    fields: { effect: { kind: 'effect', reference: 'play:recover-discard' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:recover-discard' },
  },
  {
    // Stun and then damage one opposing unit.
    legacyName: '缚龙索',
    cardId: 'initial:fulongsuo',
    sourceDigest: '90e599fb57b85064f7bd44af8288dc9996953892d4498256f536c500c8b0c1b1',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'stun-unit', target: 'enemy' }, { type: 'damage-unit', target: 'enemy', amount: 2 }] }],
    fields: { effect: { kind: 'effect', reference: 'play:stun-unit' }, once: { kind: 'core', reference: 'once' } },
    steps: { 'effect.0': 'play:0:stun-unit', 'effect.1': 'play:1:damage-unit' },
  },
  {
    // Pay life, shield one owned unit, then offer the private look choice.
    legacyName: '血涟',
    cardId: 'initial:xuelian',
    sourceDigest: '2698134659a976bb8b89fe855ba4a52f5620922bfec6613ddda2006d1489c7c0',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'pay-life', amount: 3 }, { type: 'shield-unit', target: 'own', amount: 3 }, { type: 'look-pick', canPass: true, top: 8, kind: 'unit', attr: '玄武' }] }],
    fields: { effect: { kind: 'effect', reference: 'play:pay-life' } },
    steps: { 'effect.0': 'play:0:pay-life', 'effect.1': 'play:1:shield-unit', 'effect.2': 'play:2:look-pick' },
  },
  {
    // Both steps apply to the same owned unit.
    legacyName: '春雨',
    cardId: 'initial:chunyu',
    sourceDigest: 'b20000c4bf466b9dbb68279e384b5f657a348d53924e9957fbd910a0cf2e748a',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'buff-unit', target: 'own', attack: 1, health: 1 }, { type: 'shield-unit', target: 'own', amount: 1 }] }],
    fields: { effect: { kind: 'effect', reference: 'play:buff-unit' }, once: { kind: 'core', reference: 'once' } },
    steps: { 'effect.0': 'play:0:buff-unit', 'effect.1': 'play:1:shield-unit' },
  },
  {
    // Both legacy pages clear the attack bonus at turn end and retain the actual HP added.
    legacyName: '木甲',
    cardId: 'initial:mujia',
    sourceDigest: '51a5a6d522a0d3aa0909aa29963b6063bcea4ac65228f039e83ad14bd5ad9f4e',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'buff-unit', target: 'own', attack: 3, health: 3 }] }],
    fields: { effect: { kind: 'effect', reference: 'play:buff-unit' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:buff-unit' },
  },
  {
    // Both legacy pages clear the attack bonus at turn end and retain the actual HP added.
    legacyName: '青翠',
    cardId: 'initial:qingcui',
    sourceDigest: '7abcd98a459758bf135daeeb3739aab23efc83c409e374e2d9e3d4f6238b54c9',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'buff-unit', target: 'own', attack: 2, health: 2 }] }],
    fields: { effect: { kind: 'effect', reference: 'play:buff-unit' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:buff-unit' },
  },
  {
    // On activation, count complete groups of three ice cards. Both legacy pages retain actual HP when the displayed buff expires.
    legacyName: '筑堤',
    cardId: 'initial:zhudi',
    sourceDigest: '4f6a87ca8b933f1cb0ae677eb80a1aa23e2845a0526b5bd9f0d7d3483f980c2c',
    approvedDefinitions: [{ trigger: 'skill', steps: [{ type: 'ice-buff-source', per: 3, attack: 2, health: 2 }] }],
    fields: { skill: { kind: 'effect', reference: 'skill:ice-buff-source' }, kw: { kind: 'core', reference: 'kw' }, evolveFrom: { kind: 'core', reference: 'evolveFrom' }, evoStage: { kind: 'core', reference: 'evoStage' } },
    steps: { 'skill.effect': 'skill:0:ice-buff-source' },
  },
  {
    // One unit may be chosen from the top five with the private selection panel.
    legacyName: '焰羽',
    cardId: 'initial:yanyu',
    sourceDigest: '5f460227e3989b4c9a042983dd08f8055837bce463ccd18d8ed0c1e04595a156',
    approvedDefinitions: [{ trigger: 'enter', steps: [{ type: 'look-pick', canPass: true, top: 5, kind: 'unit' }] }],
    fields: { enter: { kind: 'effect', reference: 'enter:look-pick' } },
    steps: { 'enter.0': 'enter:0:look-pick' },
  },
  {
    // No kind filter applies to this optional look, so aces are eligible.
    legacyName: '星火',
    cardId: 'initial:xinghuo',
    sourceDigest: '6dc7853b59491ba2455c34c0ac1173a6ab5d2a6f65954c256b3f564211c95680',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'look-pick', canPass: true, top: 3 }] }],
    fields: { effect: { kind: 'effect', reference: 'play:look-pick' } },
    steps: { 'effect.0': 'play:0:look-pick' },
  },
  {
    // The optional look exposes the top eight privately and accepts only units.
    legacyName: '整备',
    cardId: 'initial:zhengbei',
    sourceDigest: 'ba2ee7c484bcb23da555153a50f7a43a98cc987c77e5b3fe767ed0dc1243d029',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'look-pick', canPass: true, top: 8, kind: 'unit' }] }],
    fields: { effect: { kind: 'effect', reference: 'play:look-pick' }, once: { kind: 'core', reference: 'once' } },
    steps: { 'effect.0': 'play:0:look-pick' },
  },
  {
    // Pay the full discard before settling the result.
    legacyName: '烽火令',
    cardId: 'initial:fenghuoling',
    sourceDigest: 'd2283ced99e798df37a4be553ccda9a7c29f4919768ac642233b99206aacae48',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'hand-cost', amount: 1, canPass: false, onSelect: [{ type: 'search-deck', canPass: true, amount: 1, kind: 'unit', attr: '朱雀' }] }] }],
    fields: { effect: { kind: 'effect', reference: 'play:hand-cost' } },
    steps: { 'effect.0': 'play:0:hand-cost', 'effect.1': 'play:0.0:search-deck' },
  },
  {
    // Pay the full discard before settling the result.
    legacyName: '寒渊',
    cardId: 'initial:hanyuan',
    sourceDigest: 'd434bb1581599796387e627803bfa06b29cc602c669a0955d50330b57b2d206f',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'hand-cost', amount: 2, canPass: false, onSelect: [{ type: 'search-deck', canPass: true, amount: 2, kind: 'unit', attr: '玄武' }] }] }],
    fields: { effect: { kind: 'effect', reference: 'play:hand-cost' } },
    steps: { 'effect.0': 'play:0:hand-cost', 'effect.1': 'play:0.0:search-deck' },
  },
  {
    // Pay the full discard before settling the result.
    legacyName: '渊引',
    cardId: 'initial:yuanyin',
    sourceDigest: '6dbd9fdf020d9967b74c2b99ff1cd540b0815a4a1e69c42ff29b89cfd5310199',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'hand-cost', amount: 2, canPass: false, onSelect: [{ type: 'search-deck', canPass: true, amount: 1, kind: 'unit', attr: '玄武' }] }] }],
    fields: { effect: { kind: 'effect', reference: 'play:hand-cost' } },
    steps: { 'effect.0': 'play:0:hand-cost', 'effect.1': 'play:0.0:search-deck' },
  },
  {
    // Pay the full discard before settling the result.
    legacyName: '虎符',
    cardId: 'initial:hufu',
    sourceDigest: 'a8c1a3c7f1923dc43b13c75b2a08b7fa8cb39bdd2ddc2da77996f8a8f2b5c5bb',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'hand-cost', amount: 1, canPass: false, onSelect: [{ type: 'look-pick', canPass: true, top: 8, kind: 'unit', attr: '白虎' }] }] }],
    fields: { effect: { kind: 'effect', reference: 'play:hand-cost' } },
    steps: { 'effect.0': 'play:0:hand-cost', 'effect.1': 'play:0.0:look-pick' },
  },
  {
    // Pay the full discard before settling the result.
    legacyName: '移栽',
    cardId: 'initial:yizai',
    sourceDigest: '4d2981a5bce114dbb8b676d0a47af8375bda75da6440870e227c77f45cf6684e',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'hand-cost', amount: 1, canPass: false, onSelect: [{ type: 'search-deck', canPass: true, amount: 1, kind: 'unit', attr: '青龙' }] }] }],
    fields: { effect: { kind: 'effect', reference: 'play:hand-cost' } },
    steps: { 'effect.0': 'play:0:hand-cost', 'effect.1': 'play:0.0:search-deck' },
  },
  {
    // Pay the full discard before settling the result.
    legacyName: '回流',
    cardId: 'initial:huiliu',
    sourceDigest: '70b148188fe267de4e34ca89bcb847473973a1ccd6f69222dd8764d5f7eeb60a',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'lock-own-attacks' }, { type: 'hand-cost', amount: 2, canPass: false, onSelect: [{ type: 'recover-discard', canPass: true, amount: 1 }] }] }],
    fields: { effect: { kind: 'effect', reference: 'play:hand-cost' }, once: { kind: 'core', reference: 'once' }, selfAttackLock: { kind: 'effect', reference: 'play:lock-own-attacks' } },
    steps: { 'effect.0': 'play:1:hand-cost', 'effect.1': 'play:1.0:recover-discard' },
  },
  {
    // Pay the full discard before settling the result.
    legacyName: '竭泽',
    cardId: 'initial:jueze',
    sourceDigest: 'f56b3f63d48d09815fe729939e5c160d5762ec4eb1de007471ef79d3d763e0c8',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'hand-cost', amount: 1, canPass: false, onSelect: [{ type: 'draw-by-deck-total', base: 30, divisor: 10, cap: 3 }] }] }],
    fields: { effect: { kind: 'effect', reference: 'play:hand-cost' }, once: { kind: 'core', reference: 'once' } },
    steps: { 'effect.0': 'play:0:hand-cost', 'effect.1': 'play:0.0:draw-by-deck-total' },
  },
  {
    // The player may decline the private search.
    legacyName: '征召',
    cardId: 'initial:zhengzhao',
    sourceDigest: '783d4f605ef1988901265b5136b61bb81fccaac5850ab96d73c61f0df7ab69fc',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'search-deck', canPass: true, amount: 1, kind: 'unit', attr: '朱雀' }] }],
    fields: { effect: { kind: 'effect', reference: 'play:search-deck' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:search-deck' },
  },
  {
    // The player may decline the private search.
    legacyName: '玄召',
    cardId: 'initial:xuanzhao',
    sourceDigest: '95618f77c04bc9bd1a0d96bdbd796549638c6b779fe3282b594050b0688b5698',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'search-deck', canPass: true, amount: 1, kind: 'unit', attr: '玄武' }] }],
    fields: { effect: { kind: 'effect', reference: 'play:search-deck' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:search-deck' },
  },
  {
    // The player may decline the private search.
    legacyName: '虎贲',
    cardId: 'initial:huben',
    sourceDigest: '520d0e0c8a272068b04798c78d4e605e46f04cd2b8a1cb0095eaee00fd3e898e',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'search-deck', canPass: true, amount: 1, kind: 'unit', attr: '白虎' }] }],
    fields: { effect: { kind: 'effect', reference: 'play:search-deck' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:search-deck' },
  },
  {
    // The player may decline the private search.
    legacyName: '雨露',
    cardId: 'initial:yulu',
    sourceDigest: 'c9ae83069a4607a948274e64ed86d1ac335a6f2efa8875aff6bd1b1c4f6882bd',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'search-deck', canPass: true, amount: 1, kind: 'unit', attr: '青龙' }] }],
    fields: { effect: { kind: 'effect', reference: 'play:search-deck' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:search-deck' },
  },
  {
    // The player may decline the private search.
    legacyName: '引路',
    cardId: 'initial:yinlu',
    sourceDigest: '67ff38d48b7034b628110b8092a40e97b5c88c320d2b5e646eabc3715597b186',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'search-deck', canPass: true, amount: 1, kind: 'spell' }] }],
    fields: { effect: { kind: 'effect', reference: 'play:search-deck' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:search-deck' },
  },
  {
    // The player may decline the private search.
    legacyName: '寻苗',
    cardId: 'initial:xunmiao',
    sourceDigest: '682b498a0069d51ad6bc17ab302fe0efc8c5e67b061b74de000eaf642c4a24a5',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'search-deck', canPass: true, amount: 1, evoStage: 1 }] }],
    fields: { effect: { kind: 'effect', reference: 'play:search-deck' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:search-deck' },
  },
  {
    // The player may decline the private search.
    legacyName: '寻果',
    cardId: 'initial:xunguo',
    sourceDigest: '0b868921266a0e7e6eb60e9680fe6c927016e84f9909a4600efb0429f5c5caea',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'search-deck', canPass: true, amount: 1, evoStageMin: 2 }] }],
    fields: { effect: { kind: 'effect', reference: 'play:search-deck' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:search-deck' },
  },
  {
    // The player may decline the private search.
    legacyName: '军令',
    cardId: 'initial:junling',
    sourceDigest: '220579aae875451e340927317d1ed6705a250ae334355ea8d28cd7d92d28dd7b',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'search-deck', canPass: true, amount: 1, attackMin: 4 }] }],
    fields: { effect: { kind: 'effect', reference: 'play:search-deck' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:search-deck' },
  },
  {
    // The player may decline the private search.
    legacyName: '铁壁',
    cardId: 'initial:tiebi',
    sourceDigest: '01a157849ec0a6de8048177d8591eee82aad431e6ce177b1400bdbf1b9a4b16f',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'search-deck', canPass: true, amount: 1, healthMin: 6 }] }],
    fields: { effect: { kind: 'effect', reference: 'play:search-deck' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:search-deck' },
  },
  {
    // The player may decline the private search.
    legacyName: '破甲',
    cardId: 'initial:pojia',
    sourceDigest: '68cfe555a113545622bcfbd723f99a5a6c6ae7e0c74eaae8f7ca0e94675249ce',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'search-deck', canPass: true, amount: 1, kind: 'unit', keyword: '穿透' }] }],
    fields: { effect: { kind: 'effect', reference: 'play:search-deck' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:search-deck' },
  },
  {
    // The player may decline the private search.
    legacyName: '遗烬',
    cardId: 'initial:yijin',
    sourceDigest: '1da31ec6f8154dd93dacdef99c95f2aa1d2e9f6e57b65aecc96e2904104d4094',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'search-deck', canPass: true, amount: 1, kind: 'unit', keyword: '遗蜕' }] }],
    fields: { effect: { kind: 'effect', reference: 'play:search-deck' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:search-deck' },
  },
  {
    // The player may decline the private search.
    legacyName: '壁垒',
    cardId: 'initial:bilei',
    sourceDigest: '4f19614132e670bfc122759441f06941b57c387732796cc15936ddf561eba067',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'search-deck', canPass: true, amount: 1, kind: 'unit', keyword: '守护' }] }],
    fields: { effect: { kind: 'effect', reference: 'play:search-deck' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:search-deck' },
  },
  {
    // On entry, the private search offers only 青苗 and may be declined.
    legacyName: '青帝侍',
    cardId: 'initial:qingdishi',
    sourceDigest: '051e087479b99bd55bdc34270637c22aefde2e0f11c08e9c689744650c9f8689',
    approvedDefinitions: [{ trigger: 'enter', steps: [{ type: 'search-deck', canPass: true, amount: 1, kind: 'unit', names: ['青苗'] }] }],
    fields: { enter: { kind: 'effect', reference: 'enter:search-deck' }, kw: { kind: 'core', reference: 'kw' }, evolveFrom: { kind: 'core', reference: 'evolveFrom' }, evoStage: { kind: 'core', reference: 'evoStage' } },
    steps: { 'enter.0': 'enter:0:search-deck' },
  },
  {
    // Either board is eligible. The legacy removal leaves already gained actual HP intact.
    legacyName: '净化',
    cardId: 'initial:jinghua',
    sourceDigest: '4370d11b704b6b5a66c721e3f4cd9ba7b9be161b1f169d9686721be0b82ff77a',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'dispel-unit', target: 'any' }] }],
    fields: { effect: { kind: 'effect', reference: 'play:dispel-unit' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:dispel-unit' },
  },
  {
    // Mill first. Evaluate the two draws in order, settling before storage or discarding if the card is unplayable.
    legacyName: '输川',
    cardId: 'initial:shuchuan',
    sourceDigest: '0b839143edd8d5ff17df61cf25757097b86bc969b5ca09ecc94cc29937426376',
    approvedDefinitions: [{ trigger: 'skill', steps: [{ type: 'move-zone-cards', from: 'deck', to: 'discard', amount: 3 }, { type: 'draw-and-play-into-ice', amount: 2 }] }],
    fields: { skill: { kind: 'effect', reference: 'skill:move-zone-cards' } },
    steps: { 'skill.effect': ['skill:0:move-zone-cards', 'skill:1:draw-and-play-into-ice'] },
  },
  {
    // Private optional placement ignores summon conditions, enables attacking, and skips entry effects.
    legacyName: '降临',
    cardId: 'initial:jianglin',
    sourceDigest: '16191f2797f4e2d33c58670b65d77bda8888d94cd820bef35ef2b134e0bdf41c',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'place-unit-from-zone', from: 'deck', amount: 1, canPass: true }] }],
    fields: { effect: { kind: 'effect', reference: 'play:place-unit-from-zone' } },
    steps: { effect: 'play:0:place-unit-from-zone' },
  },
  {
    // Public optional placement allows a short result, ignores summon conditions, and skips entry effects.
    legacyName: '回魂',
    cardId: 'initial:huihun',
    sourceDigest: 'f122897c83501c5d7d6fd09dfc4e6248fa466157c79dc2445d638a7f1385de28',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'place-unit-from-zone', from: 'discard', amount: 2, canPass: true }] }],
    fields: { effect: { kind: 'effect', reference: 'play:place-unit-from-zone' } },
    steps: { effect: 'play:0:place-unit-from-zone' },
  },
  {
    // Take control immediately and restore ownership at turn end for a surviving unit.
    legacyName: '夺魂',
    cardId: 'initial:duohun',
    sourceDigest: 'bbf7f905542cd94931034e885036b864ea588bd1b9ff42f1722fd90e9d861339',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'steal-unit', target: 'enemy' }] }],
    fields: { effect: { kind: 'effect', reference: 'play:steal-unit' } },
    steps: { effect: 'play:0:steal-unit' },
  },
  {
    // The human skill damages and locks the source. Divine activation requires three 朱雀 units.
    legacyName: '朱雀·陵光',
    cardId: 'initial:lingguang',
    sourceDigest: 'a6fd13407fd3e338872fa3781322358566472247446574ec93f0c9f1cfd301f6',
    approvedDefinitions: [{ trigger: 'enter', steps: [{ type: 'search-deck', canPass: true, amount: 1, kind: 'spell', attr: '朱雀' }] }, { trigger: 'skill', steps: [{ type: 'damage-unit', amount: 5, target: 'source' }] }],
    fields: { enter: { kind: 'effect', reference: 'enter:search-deck' }, kw: { kind: 'core', reference: 'kw' }, evolveFrom: { kind: 'core', reference: 'evolveFrom' }, divine: { kind: 'core', reference: 'divine' }, skill: { kind: 'effect', reference: 'skill:damage-unit' } },
    steps: { 'enter.0': 'enter:0:search-deck', 'skill.effect': 'skill:0:damage-unit' },
  },
  {
    // Its shield skill includes the source. Divine activation grants guard and attack to all friendly units.
    legacyName: '玄武·执明',
    cardId: 'initial:xuanwuzhiming',
    sourceDigest: '0c8990b4dc9e97a369d9a2faed1c2af639403b6fa5fcd799082c202765f74aeb',
    approvedDefinitions: [{ trigger: 'skill', steps: [{ type: 'shield-all-own', amount: 2, excludeSource: false }] }, { trigger: 'enter', steps: [{ type: 'search-deck', canPass: true, amount: 1, kind: 'spell', attr: '玄武' }] }],
    fields: { enter: { kind: 'effect', reference: 'enter:search-deck' }, kw: { kind: 'core', reference: 'kw' }, evolveFrom: { kind: 'core', reference: 'evolveFrom' }, evoStage: { kind: 'core', reference: 'evoStage' }, divine: { kind: 'core', reference: 'divine' }, skill: { kind: 'effect', reference: 'skill:shield-all-own' } },
    steps: { 'enter.0': 'enter:0:search-deck', 'skill.effect': 'skill:0:shield-all-own' },
  },
  {
    // The attack bonus requires a shielded target. The legacy divine applies its modifiers to existing 白虎 units at activation.
    legacyName: '白虎·监兵',
    cardId: 'initial:jianbing',
    sourceDigest: 'c2e9f95536c5753715344719923ba560f468bec4bf3de10d986bdc5055b69957',
    approvedDefinitions: [{ trigger: 'enter', steps: [{ type: 'search-deck', canPass: true, amount: 1, kind: 'spell', attr: '白虎' }] }, { trigger: 'attack-unit', steps: [{ type: 'bonus-vs-shield', amount: 3 }] }],
    fields: { enter: { kind: 'effect', reference: 'enter:search-deck' }, kw: { kind: 'core', reference: 'kw' }, evolveFrom: { kind: 'core', reference: 'evolveFrom' }, evoStage: { kind: 'core', reference: 'evoStage' }, divine: { kind: 'core', reference: 'divine' }, passive: { kind: 'effect', reference: 'attack-unit:bonus-vs-shield' } },
    steps: { 'enter.0': 'enter:0:search-deck', passive: 'attack-unit:0:bonus-vs-shield' },
  },
  {
    // The human skill buffs the source. Divine activation requires four units and grants entering units rush while active.
    legacyName: '青龙·孟章',
    cardId: 'initial:mengzhang',
    sourceDigest: '9c41089a6e954487fc30c98df97df66efa3bf0b1eca994a392ae632e5e5de5f8',
    approvedDefinitions: [{ trigger: 'enter', steps: [{ type: 'search-deck', canPass: true, amount: 1, kind: 'spell', attr: '青龙' }] }, { trigger: 'skill', steps: [{ type: 'buff-unit', target: 'source', attack: 2, health: 2 }] }],
    fields: { enter: { kind: 'effect', reference: 'enter:search-deck' }, kw: { kind: 'core', reference: 'kw' }, evolveFrom: { kind: 'core', reference: 'evolveFrom' }, evoStage: { kind: 'core', reference: 'evoStage' }, divine: { kind: 'core', reference: 'divine' }, skill: { kind: 'effect', reference: 'skill:buff-unit' } },
    steps: { 'enter.0': 'enter:0:search-deck', 'skill.effect': 'skill:0:buff-unit' },
  },
  {
    // Resolve the optional deck search before drawing for ice. 返照 shuffles the new deck.
    legacyName: '百川·东到海',
    cardId: 'initial:baichuan',
    sourceDigest: '943614be439374c9aa82940f8f1ba39381375fbd30811b421aee13d4ff3ee517',
    approvedDefinitions: [{ trigger: 'enter', steps: [{ type: 'search-deck', canPass: true, amount: 1, kind: 'spell', attr: '百川' }, { type: 'draw-per-ice', per: 3, cap: 3 }] }],
    fields: { enter: { kind: 'effect', reference: 'enter:search-deck' }, kw: { kind: 'core', reference: 'kw' }, evolveFrom: { kind: 'core', reference: 'evolveFrom' }, evoStage: { kind: 'core', reference: 'evoStage' }, divine: { kind: 'core', reference: 'divine' } },
    steps: { 'enter.0': 'enter:0:search-deck', 'enter.1': 'enter:1:draw-per-ice' },
  },
  {
    // Choose a 白虎 unit for +3 attack, then transfer the sacrificed source to discard without a death trigger.
    legacyName: '白额虎',
    cardId: 'initial:baiehu',
    sourceDigest: '9103fa99fddbe3f15baa9363f99c7e55d02f4dc451151095a7758ac655d5a00a',
    approvedDefinitions: [],
    fields: { kw: { kind: 'core', reference: 'kw' }, sacrifice: { kind: 'core', reference: 'sacrifice' } },
    steps: {},
  },
  {
    // Transfer the source to discard without a death trigger before the mandatory draw.
    legacyName: '牺木',
    cardId: 'initial:ximu',
    sourceDigest: 'bf0585d7a17310f27220bbd46e5f682a09b06db43bdcb2b60fab9970dcd6e278',
    approvedDefinitions: [],
    fields: { kw: { kind: 'core', reference: 'kw' }, sacrifice: { kind: 'core', reference: 'sacrifice' } },
    steps: {},
  },
  {
    // Its summon requires fifteen discarded cards. Both legacy pages adjust allied max health through entry and departure hooks.
    legacyName: '北冥鲲',
    cardId: 'initial:beimingkun',
    sourceDigest: '4d9e17705457572da2295a3bec89a88fa781df7c9040aec0966e883217fb1ca9',
    approvedDefinitions: [],
    fields: { kw: { kind: 'core', reference: 'kw' }, passive: { kind: 'core', reference: 'passive' }, summonCondition: { kind: 'core', reference: 'summonCondition' } },
    steps: {},
  },
  {
    // The lower-HP condition gates deployment. The aura modifies search and look counts and caps death draws.
    legacyName: '观水',
    cardId: 'initial:guanshui',
    sourceDigest: '1653cbbb5e51fe22c87d35c7bde63dbf46316da28bc094fb57f92cd2597a82bc',
    approvedDefinitions: [],
    fields: { kw: { kind: 'core', reference: 'kw' }, once: { kind: 'core', reference: 'once' }, summonCondition: { kind: 'core', reference: 'summonCondition' }, passive: { kind: 'core', reference: 'passive' } },
    steps: {},
  },
  {
    // The first matching source buffs all 白虎 allies after either target of a friendly attack.
    legacyName: '破军',
    cardId: 'initial:pojun',
    sourceDigest: '636fdc43dd9be3a050ffcf7a87325c7ec4f8c26ef13fe703e6c187b6f73123ce',
    approvedDefinitions: [],
    fields: { kw: { kind: 'core', reference: 'kw' }, evolveFrom: { kind: 'core', reference: 'evolveFrom' }, evoStage: { kind: 'core', reference: 'evoStage' }, atkGrowth: { kind: 'core', reference: 'atkGrowth' } },
    steps: {},
  },
  {
    // A core at 25 HP qualifies; 锋锐 applies after successful attacks.
    legacyName: '贪狼',
    cardId: 'initial:tanlang',
    sourceDigest: 'c886faa2d8f20324b67e93e4bbab970b0f9d030e01af25f8b193f27ddd49455d',
    approvedDefinitions: [],
    fields: { kw: { kind: 'core', reference: 'kw' }, summonCondition: { kind: 'core', reference: 'summonCondition' } },
    steps: {},
  },
  {
    // 突袭 enables attacks on deployment. 锋锐 supplies penetration and a post-attack bonus.
    legacyName: '锐虎',
    cardId: 'initial:ruihu',
    sourceDigest: '06d49def8d1170bbd330e1f17a7cd1225319293c0227dd518d8597955151f958',
    approvedDefinitions: [],
    fields: { kw: { kind: 'core', reference: 'kw' } },
    steps: {},
  },
  {
    // The aura adds one attack per other friendly unit.
    legacyName: '螭龙',
    cardId: 'initial:chilong',
    sourceDigest: 'c3312e0f52489d2a7b72685efedc5119c1a9b3d6006a17978107d9691fd33692',
    approvedDefinitions: [],
    fields: { kw: { kind: 'core', reference: 'kw' }, passive: { kind: 'core', reference: 'passive' } },
    steps: {},
  },
  {
    // 共鸣 counts each other friendly unit for one attack.
    legacyName: '应龙',
    cardId: 'initial:yinglong',
    sourceDigest: '57ab0c7bd87c6f2670cd3562245a736352ae1da9c12025428a2720f0b6713592',
    approvedDefinitions: [],
    fields: { kw: { kind: 'core', reference: 'kw' }, evolveFrom: { kind: 'core', reference: 'evolveFrom' }, evoStage: { kind: 'core', reference: 'evoStage' }, passive: { kind: 'core', reference: 'passive' } },
    steps: {},
  },
  {
    // The inherited +1/+1 aura is applied through the old board entry and departure hooks.
    legacyName: '木灵',
    cardId: 'initial:muling',
    sourceDigest: '21f5cbc417032a5bee45a329c826206fb6ab0f864c93b4071e50411134f6c708',
    approvedDefinitions: [],
    fields: { kw: { kind: 'core', reference: 'kw' }, evolveFrom: { kind: 'core', reference: 'evolveFrom' }, evoStage: { kind: 'core', reference: 'evoStage' }, passive: { kind: 'core', reference: 'passive' } },
    steps: {},
  },
  {
    // The inherited +2/+2 aura is applied through the old board entry and departure hooks.
    legacyName: '建木',
    cardId: 'initial:jianmu',
    sourceDigest: 'd4bca49d280f1e2606186ca2ee814ecf96a8994dd0e88d208b746124ba56feeb',
    approvedDefinitions: [],
    fields: { kw: { kind: 'core', reference: 'kw' }, evolveFrom: { kind: 'core', reference: 'evolveFrom' }, evoStage: { kind: 'core', reference: 'evoStage' }, passive: { kind: 'core', reference: 'passive' } },
    steps: {},
  },
  {
    // The summon requires a friendly 天狼. Its once-per-turn skill damages all opposing units.
    legacyName: '蓐收',
    cardId: 'initial:rushou',
    sourceDigest: 'cb33e6150f9f24c58162b87033b52e2f05efd92b4c9b4be066f27789f6d5ec6c',
    approvedDefinitions: [{ trigger: 'skill', steps: [{ type: 'damage-all-enemies', amount: 2, pierce: false }] }],
    fields: { skill: { kind: 'effect', reference: 'skill:damage-all-enemies' }, kw: { kind: 'core', reference: 'kw' }, summonCondition: { kind: 'core', reference: 'summonCondition' } },
    steps: { 'skill.effect': 'skill:0:damage-all-enemies' },
  },
  {
    // Both legacy pages lock only the source when the skill is used, despite the face describing a board-wide attack lock.
    legacyName: '祝融',
    cardId: 'initial:zhurong',
    sourceDigest: '4ed6e11177b74aa98f8cabaceb5095fedfb5cad44f3814bb814190bc3dd59adc',
    approvedDefinitions: [{ trigger: 'skill', steps: [{ type: 'damage-all-enemies', amount: 2, pierce: false }] }],
    fields: { skill: { kind: 'effect', reference: 'skill:damage-all-enemies' }, summonCondition: { kind: 'core', reference: 'summonCondition' } },
    steps: { 'skill.effect': 'skill:0:damage-all-enemies' },
  },
  {
    // The legacy field lock is set at deployment. The human skill buffs the source.
    legacyName: '句芒',
    cardId: 'initial:jumang',
    sourceDigest: '050121a5f983abd83e5e5f7fce65d1dd235fab3ac06f4635660bca45fa846718',
    approvedDefinitions: [{ trigger: 'skill', steps: [{ type: 'buff-unit', target: 'source', attack: 2, health: 2 }] }, { trigger: 'enter', steps: [{ type: 'lock-field', attr: '青龙' }] }],
    fields: { fieldLock: { kind: 'effect', reference: 'enter:lock-field' }, skill: { kind: 'effect', reference: 'skill:buff-unit' } },
    steps: { 'skill.effect': 'skill:0:buff-unit' },
  },
  {
    // Legacy trap resolution omits the effect queue context required by its declared kill-draw step.
    legacyName: '天火',
    cardId: 'initial:tianhuo',
    sourceDigest: 'f4efa407da192b25a0fe6024575fd8e0c5373f22d3e47a03921595518d9bbcbd',
    approvedDefinitions: [{ trigger: 'enemy-enter', steps: [{ type: 'damage-unit', target: 'enemy', amount: 3 }, { type: 'draw-if-killed', amount: 1, requiresEffectQueue: true }] }],
    fields: { trap: { kind: 'effect', reference: 'enemy-enter:damage-unit' } },
    steps: { 'trap.effect.0': 'enemy-enter:0:damage-unit', 'trap.effect.1': 'enemy-enter:1:draw-if-killed' },
  },
  {
    // Both legacy pages set a 白虎 shield-bypass flag after damage. Their attack handlers do not read it.
    legacyName: '歃血',
    cardId: 'initial:shaxue',
    sourceDigest: '5fdcd9b60ae7ecdc50901e8faa63d31469db06ab8bf36df0b659df3e70de81e5',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'pay-life', amount: 2 }, { type: 'damage-unit', target: 'enemy', amount: 4 }, { type: 'grant-attack-pierce', attr: '白虎' }] }],
    fields: { effect: { kind: 'effect', reference: 'play:pay-life' } },
    steps: { 'effect.0': 'play:0:pay-life', 'effect.1': 'play:1:damage-unit', 'effect.2': 'play:2:grant-attack-pierce' },
  },
  {
    // The declared effect needs a unit context, but neither legacy target picker supplies one for this play.
    legacyName: '止戈',
    cardId: 'initial:zhige',
    sourceDigest: '8fbe6202de87c6539c79c135412d2050721e8a8e2d05e18d7e54665eb406f02c',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'stun-unit', target: 'enemy', requiresTarget: false }] }],
    fields: { effect: { kind: 'effect', reference: 'play:stun-unit' } },
    steps: { effect: 'play:0:stun-unit' },
  },
  {
    // Register the turn’s draw-on-play flag. The ace itself reaches the draw hook after setting it.
    legacyName: '泉涌',
    cardId: 'initial:quanyong',
    sourceDigest: '35b4dd46582fb4749ceaf93358d729f79d51feb3b016860d55a8be5d97922a83',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'register-draw-on-play' }] }],
    fields: { effect: { kind: 'effect', reference: 'play:register-draw-on-play' } },
    steps: { effect: 'play:0:register-draw-on-play' },
  },
  {
    // Use half the highest opposing attack rounded down. Zero bonus draws one and still registers the kill draw.
    legacyName: '借势',
    cardId: 'initial:jieshi',
    sourceDigest: 'ff269e027f8220ef216b549d84903f2777043372de9e596e2ae5c19a414600af',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'borrow-might', draw: 1 }] }],
    fields: { effect: { kind: 'effect', reference: 'play:borrow-might' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:borrow-might' },
  },
  {
    // Use up to three charges, including an undeployed current turn. At zero charges draw one.
    legacyName: '蓄澜',
    cardId: 'initial:xulan',
    sourceDigest: '81faea07cb4590ae200366e379bb3010a0da775bc8497bb3a3213a717ba89d60',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'gathering-tide', per: 2, cap: 3 }] }],
    fields: { effect: { kind: 'effect', reference: 'play:gathering-tide' }, once: { kind: 'core', reference: 'once' } },
    steps: { effect: 'play:0:gathering-tide' },
  },
  {
    // Pay with one or more unit cards, then apply +2 attack per card to one own unit if present.
    legacyName: '焚粮',
    cardId: 'initial:fenliang',
    sourceDigest: 'fda49874e61619f0be09a8552740305454111914c84c2848328c270de9994a5a',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'discard-units-for-buff', min: 1, per: 2 }] }],
    fields: { effect: { kind: 'effect', reference: 'play:discard-units-for-buff' } },
    steps: { effect: 'play:0:discard-units-for-buff' },
  },
  {
    // Shuffle and take up to three; the choice is mandatory. Discard unselected cards, and return an unplayable selection to ice.
    legacyName: '探珠',
    cardId: 'initial:tanzhu',
    sourceDigest: '454027383ec0a31977af2514455cfb44bbd137cd2f90cca3ae08ed67e4a7f381',
    approvedDefinitions: [{ trigger: 'skill', steps: [{ type: 'ice-draw-pick', amount: 3 }] }],
    fields: { skill: { kind: 'effect', reference: 'skill:ice-draw-pick' }, kw: { kind: 'core', reference: 'kw' }, evolveFrom: { kind: 'core', reference: 'evolveFrom' }, evoStage: { kind: 'core', reference: 'evoStage' } },
    steps: { 'skill.effect': 'skill:0:ice-draw-pick' },
  },
  {
    // The player must select if either a pulse or response is present. Resolve it before moving it to discard.
    legacyName: '择卷',
    cardId: 'initial:zejuan',
    sourceDigest: 'ad7e06b3f5bffa05c8f4884c9e54bbdc15abb90366ce279c00487667c9e86188',
    approvedDefinitions: [{ trigger: 'skill', steps: [{ type: 'ice-play-pulse' }] }],
    fields: { skill: { kind: 'effect', reference: 'skill:ice-play-pulse' }, kw: { kind: 'core', reference: 'kw' }, evolveFrom: { kind: 'core', reference: 'evolveFrom' }, evoStage: { kind: 'core', reference: 'evoStage' } },
    steps: { 'skill.effect': 'skill:0:ice-play-pulse' },
  },
]
