# 首个官方卡池发行版

首版发行 ID 为 `initial:1`，锁定规则版本 `1`。正常生产构建和 `npm run build:initial` 均生成带内容指纹的 `dist/assets/initial-release-*.json`。主体的 Service Worker 校验并缓存该资源，主体启动时校验后写入 SQLite。也可以运行 `node scripts/build-initial-release.ts` 查看同一资源的 JSON。

`release.cards` 对应旧版 2D、3D 中一致的 129 张卡牌声明及《临界卡池与构筑》牌面。资源的 `provenance.sources` 记录三份源文件的 SHA-256，`provenance.cards` 保存旧名、跨版本稳定卡牌 ID、两份声明与牌面的行号以及原始声明摘要。卡牌 ID 沿用 T045 核验的映射。[卡牌来源清查](legacy-effect-inventory.md)

| 预设 | 预设 ID | 旧版游戏页 2D / 3D |
| --- | --- | --- |
| 百川 · 无敌 | `initial:preset-baichuan` | 706 / 1094 |
| 朱雀快攻 · 燎原 | `initial:preset-liaoyuan` | 714 / 1102 |
| 玄武控制 · 玄冥 | `initial:preset-xuanming` | 716 / 1104 |
| 青龙生长 · 万物生 | `initial:preset-wanwusheng` | 720 / 1108 |

预设取自两份旧版游戏页相同的 `DECKS` 声明。资源的 `provenance.presets` 保留按稳定卡牌 ID 汇总的数量。旧版「白虎斩杀 · 杀破狼」在 2D 第 718 行、3D 第 1106 行，含两张 `initial:jianbing`（白虎·监兵）。统一构筑校验返回 `flagship-count`，资源只保留来源及该诊断。原牌表须由 T047 修复并通过统一校验后才能纳入后续发行版。
