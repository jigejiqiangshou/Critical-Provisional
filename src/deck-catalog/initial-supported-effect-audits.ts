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
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'move-zone-cards', from: 'hand', to: 'deck', amount: 1, choose: true, nonAce: true, shuffle: true, requiredForFollowingSteps: true }, { type: 'search-deck', canPass: true, amount: 1, names: ['输川', '引流', '承波', '蓄塘'] }] }],
    fields: { effect: { kind: 'effect', reference: 'play:move-zone-cards' } },
    steps: { 'effect.0': 'play:0:move-zone-cards', 'effect.1': 'play:1:search-deck' },
  },
  {
    // The optional search is limited to the four named bases.
    legacyName: '归源',
    cardId: 'initial:guiyuan',
    sourceDigest: '22f7706d936a296a22832368f872d5f0b15490d90d9055e5dd304fd872a1a7b8',
    approvedDefinitions: [{ trigger: 'play', steps: [{ type: 'search-deck', canPass: true, amount: 1, names: ['输川', '引流', '承波', '蓄塘'] }] }],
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
    // Both legacy paths check after either attack target. Zero discarded units keep the response covered.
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
]
