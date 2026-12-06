import type { OfficialBoardPassive } from '../match/official-passives'

interface InitialPassiveOrigin {
  readonly cardId: string
  readonly legacyName: string
  /** Card definition lines in quote/临界·模块化·2D版.html and quote/临界·模块化·3D版.html. */
  readonly line2d: number
  readonly line3d: number
}

type InitialPassiveDefinition = InitialPassiveOrigin & (
  | { readonly field: 'passive' | 'atkGrowth'; readonly passive: OfficialBoardPassive; readonly keyword?: never }
  | { readonly field: 'kw'; readonly keyword: '锋锐'; readonly passive?: never }
)

export const initialPassiveDefinitions: readonly InitialPassiveDefinition[] = [
  {
    cardId: 'initial:beimingkun', legacyName: '北冥鲲', line2d: 587, line3d: 975, field: 'passive',
    passive: { type: 'team-health', amount: 1 },
  },
  {
    cardId: 'initial:guanshui', legacyName: '观水', line2d: 600, line3d: 988, field: 'passive',
    passive: { type: 'life-difference', per: 10, cap: 3, deathDrawBase: 1 },
  },
  {
    cardId: 'initial:pojun', legacyName: '破军', line2d: 614, line3d: 1002, field: 'atkGrowth',
    passive: { type: 'attack-growth', attr: '白虎', amount: 1 },
  },
  { cardId: 'initial:pojun', legacyName: '破军', line2d: 614, line3d: 1002, field: 'kw', keyword: '锋锐' },
  { cardId: 'initial:rushou', legacyName: '蓐收', line2d: 615, line3d: 1003, field: 'kw', keyword: '锋锐' },
  { cardId: 'initial:jianbing', legacyName: '白虎·监兵', line2d: 618, line3d: 1006, field: 'kw', keyword: '锋锐' },
  { cardId: 'initial:tanlang', legacyName: '贪狼', line2d: 619, line3d: 1007, field: 'kw', keyword: '锋锐' },
  { cardId: 'initial:ruihu', legacyName: '锐虎', line2d: 621, line3d: 1009, field: 'kw', keyword: '锋锐' },
  {
    cardId: 'initial:chilong', legacyName: '螭龙', line2d: 626, line3d: 1014, field: 'passive',
    passive: { type: 'allied-count-attack', amount: 1 },
  },
  {
    cardId: 'initial:yinglong', legacyName: '应龙', line2d: 629, line3d: 1017, field: 'passive',
    passive: { type: 'allied-count-attack', amount: 1 },
  },
  {
    cardId: 'initial:muling', legacyName: '木灵', line2d: 630, line3d: 1018, field: 'passive',
    passive: { type: 'team-stats', attack: 1, health: 1 },
  },
  {
    cardId: 'initial:jianmu', legacyName: '建木', line2d: 631, line3d: 1019, field: 'passive',
    passive: { type: 'team-stats', attack: 2, health: 2 },
  },
]
