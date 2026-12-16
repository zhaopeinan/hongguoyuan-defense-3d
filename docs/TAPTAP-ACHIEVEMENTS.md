# TapTap 成就映射（App 1166455）

> 生成时间：2026-12-16。25 个普通成就已发布；白金成就审核中。

| display_id | TapTap ID | 名称 | 步数 | 白金范围 | 状态 |
| --- | --- | --- | --- | --- | --- |
| `first_win` | 69233 | 第一次守住 | 1 | 否 | PUBLISHED |
| `ten_wins` | 69234 | 防线常客 | 10 | 否 | PUBLISHED |
| `hundred_kills` | 69235 | 落叶收集者 | 100 | 否 | PUBLISHED |
| `thousand_kills` | 69236 | 红果园守望者 | 1000 | 是 | PUBLISHED |
| `no_leak` | 69237 | 滴水不漏 | 1 | 否 | PUBLISHED |
| `no_leak5` | 69238 | 铁壁思源楼 | 5 | 否 | PUBLISHED |
| `all_heroes` | 69239 | 五虎上将 | 5 | 是 | PUBLISHED |
| `all_towers` | 69240 | 校园建设标兵 | 7 | 是 | PUBLISHED |
| `all_maps` | 69241 | 走遍校园 | 28 | 是 | PUBLISHED |
| `hero_six` | 69242 | 满级学长 | 1 | 否 | PUBLISHED |
| `boss_phase` | 69243 | 阶段终结者 | 3 | 否 | PUBLISHED |
| `drone_hunter` | 69244 | 空域管制 | 20 | 否 | PUBLISHED |
| `lab_master` | 69245 | 连锁反应 | 40 | 否 | PUBLISHED |
| `all_legends` | 69246 | 传说收集者 | 25 | 是 | PUBLISHED |
| `boss_rush` | 69247 | 加时赛冠军 | 1 | 是 | PUBLISHED |
| `medic_hunter` | 69248 | 补给拦截 | 10 | 否 | PUBLISHED |
| `daily_one` | 69249 | 今日事今日毕 | 1 | 否 | PUBLISHED |
| `daily_streak7` | 69250 | 七日连击 | 1 | 否 | PUBLISHED |
| `endless15` | 69251 | 晚自习之王 | 1 | 否 | PUBLISHED |
| `weekly_one` | 69252 | 一周守护者 | 1 | 否 | PUBLISHED |
| `jammer_hunter` | 69253 | 断网终结者 | 10 | 否 | PUBLISHED |
| `speaker_hunter` | 69254 | 静音广播 | 10 | 否 | PUBLISHED |
| `card_collector` | 69255 | 补卡达人 | 20 | 否 | PUBLISHED |
| `nightmare_win` | 69256 | 噩梦幸存者 | 1 | 是 | PUBLISHED |
| `all_stars` | 69257 | 校园全星 | 15 | 是 | PUBLISHED |

## 白金成就

- ID：69258
- 名称：红果园全成就
- 简介：解锁白金范围内的全部成就，成为红果园的传说。
- 状态：AUDITING

## 客户端上报约定

- **TapSDK 的 unlock / increment 必须传 `display_id`**（如 `first_win`），不是后台返回的数字 `achievement_id`（如 `69233`）。数字 ID 只用于 OpenAPI / 后台调试；传错会导致上报失败、TapTap 成就页一直 0/25。
- 分步成就由 `TapTapAchievement.increment` 上报；普通成就由 `TapTapAchievement.unlock` 上报。
- 未解锁进度保存在本地 outbox，登录并联网后按顺序补报。
- 2026-12-16 真机验证：启用 TapTap 登录服务后，本地 8/25 成就成功同步到 TapTap 成就页（32%）。

## 客户端接入（v21.7.0）

- TapSDK：`tap-core` / `tap-login` / `tap-achievement` 4.11.3，Gradle 构建；Client ID 与 Client Token 只从 `android/local.properties` 读取，不进入 Git。
- 游戏侧映射：`src/tap.js` 的 `TAP_ACHIEVEMENTS`。分步成就调用 `incrementAchievement`（实际 API 为 `TapTapAchievement.increment`），一次性成就调用 `unlockAchievement`（`TapTapAchievement.unlock`）。
- 一次性成就（按 TapTap 后台步数 1 配置）：`first_win`、`no_leak`、`hero_six`、`boss_rush`、`daily_one`、`daily_streak7`、`endless15`、`weekly_one`、`nightmare_win`；其余为分步成就。
- 登录/成就页：原生 `TapTapBridge` JavaScript 接口；WebView 页面通过 `getStatus()`、`login()`、`logout()`、`showAchievements()`、`report(tapId, unlock, steps)`、`flush()` 调用。
- 离线队列：原生 `SharedPreferences` outbox 在未登录、网络失败或应用重启后保留；登录并初始化成功后按顺序补报，网络错误最多重试 3 次，登录失效会保留队列等待重新登录。
- 游戏进度同步：JS 按 TapTap openId 记录已上报步数，重复同步不会重复加步；未登录时只写本机存档，登录后根据存档补报。
- 白金成就：客户端不手动解锁；TapTap 服务端在白金范围内全部成就达成后自动授予。
- 测试：`node scripts/test-tap-achievements.mjs` 覆盖 25 条映射、步数上限、一次性/分步模式、幂等同步、不同账号和多条上报；浏览器冒烟用模拟桥验证登录、隐私弹窗、上报和退出。
