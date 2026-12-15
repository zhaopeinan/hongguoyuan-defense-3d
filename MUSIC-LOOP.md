# 红果园保卫战 · 配乐迭代（/loop 状态）

## 需要配乐的地方

| 场景 | 文件 | 状态 |
|---|---|---|
| 标题 / 主菜单 | `assets/music/title_theme.mp3` | ✅ 已生成、已接入 |
| 战斗 / 普通波次 / 无尽 | `assets/music/battle_theme.mp3` | ✅ 已生成、已接入 |
| Boss 战 / Boss 阶段 | `assets/music/boss_theme.mp3` | ✅ 已生成、已接入 |
| 胜利结算 | `assets/music/victory_theme.mp3` | ✅ 已生成、已接入 |
| 失败结算 | `assets/music/defeat_theme.mp3` | ⏳ 生成中（session `ea2dc6e95514467095b9f6549e7bef0d`，12s，running） |
| 季节/地图变体 | 未来 | 可选：autumn/winter/spring 三套 |

## 已完成的生成

- **title**：30s · 84 BPM · D major · seed 20261214  
  session `4189d86e3ebb4dd7b4ff9d85d7eb2351`  
  prompt: warm nostalgic Chinese campus autumn；钢琴/古筝/弦垫/轻太鼓/校园钟声；seamless loop。
- **battle**：30s · 112 BPM · D minor · seed 20261215  
  session `7e94d67c6e7d4680a940fafb9743149e`  
  prompt: tense Chinese campus tower defense battle；太鼓/弦乐固定音型/古筝/合成贝斯/轻合唱；seamless loop。

## 集成点

- `src/audio.js`：新增预渲染音乐层（fetch + decodeAudioData + `musicBus`），保留程序化音乐作为 fallback。
- 模式：`title` / `battle` / `boss` / `victory` / `defeat`；`setMusicMode()` 交叉淡入淡出；缺轨时回退 title，再回退程序化。
- 游戏钩子：
  - `game.startRun()` / `continueGame()` → `battle`
  - `game.startWave()` → `wave.boss ? 'boss' : 'battle'`
  - Boss 阶段 → `boss`
  - 波次结束 → `battle`
  - `game.victory()` → `victory`；`game.defeat()` → `defeat`
  - `ui.showTitle()` → `title`
- 设置里的音乐音量/静音/暂停仍然作用于 `musicBus`/`master`；WebAudio 暂停即 Suspend。
- 调试：`window.__TD__.audioState()` 新增 `musicMode`、`musicReady`、`musicTracks`、`musicPlaying`、`musicTrack`；`window.__TD__.sfx` 可直接访问。

## 测试

```bash
npm run ci
# 先起本地服务器（端口不要用 8137，已被其他项目占用）
python3 -m http.server 8143 --bind 127.0.0.1
node scripts/test-music.mjs
```

Playwright 测试覆盖：标题音乐、开始游戏→battle、普通波次、Boss 波→boss、胜利→victory、回标题→title、静音/恢复、loop 标志。当前 defeat 文件未生成，测试会看到 1 个预期的 404，界面会回退 title 音乐；title/battle/boss/victory 已命中各自音轨。

## 下一轮

1. 轮询 boss session，完成下载→转 mp3→重跑测试。
2. 下载 defeat（session `ea2dc6e95514467095b9f6549e7bef0d`），补齐第 5 条。
3. 全部到齐后确认 0 个 404、`musicTracks` 包含 5 条、各模式 `musicTrack` 对应。
4. 视听感决定是否把 30s 测试版换成 60–90s 最终版；再补季节/地图变体。
5. 跑 APK 构建，确认 `assets/music/` 被打进 APK。

## 注意

- 项目可能有并发编辑（其它 loop/agent）。每次改 `src/audio.js` 前先检查 `musicFiles` 是否仍包含 5 条；若被覆盖成只剩 `title`，补全。
- `src/main.js` 在 `new Sfx()` 后调用 `sfx.loadMusicTracks({ title, battle, boss, victory, defeat })`，即使 audio.js 的 `musicFiles` 被并发覆盖，运行时仍会重新加载 5 条。
- 测试服务器端口用 **8143**；8137 被其它项目占用。
- 当前 Playwright 结果：title/battle/boss/victory 命中各自音轨；defeat 生成中；CI 通过。

## 本轮结果（2026-12-14 21:27）

- 5 条配乐全部生成并接入：title / battle / boss / victory / defeat。
- `npm run ci` 通过。
- Playwright：5 条全部加载（0 个 404）；battle/boss/victory/defeat 各自命中；victory/defeat 一次性、battle 循环；音量调节、静音恢复、暂停/恢复均通过。
- APK：`dist/HongguoyuanDefense-3.44.0.apk`（3.6 MB）已构建，`assets/game/assets/music/` 内含 5 条 mp3。当前 `adb devices` 无设备，未做真机安装。
- 下一轮：可选生成 60s 长版 title/battle/boss、季节变体，或做真机/长时试听；30s 版可继续作为稳定回退。
