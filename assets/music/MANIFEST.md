# 红果园保卫战 · 配乐清单

由 `magicart-music-gen`（自建音乐服务，48 kHz stereo）生成；游戏运行时使用同名 `.mp3`，`.wav` 为源文件，APK 构建时自动排除 WAV。

| 用途 | 文件 | 时长 | BPM | Key | Seed | 会话 | 循环 |
|---|---|---|---|---|---|---|---|
| 标题 / 主菜单 | `title_theme.mp3` | 30s | 84 | D major | 20261214 | `4189d86e3ebb4dd7b4ff9d85d7eb2351` | 是 |
| 战斗 / 普通波次 / 无尽 | `battle_theme.mp3` | 30s | 112 | D minor | 20261215 | `7e94d67c6e7d4680a940fafb9743149e` | 是 |
| Boss 战 / Boss 阶段 | `boss_theme.mp3` | 30s | 132 | D minor | 20261216 | `8bb7357151d0401cbca4a82470634346` | 是 |
| 胜利结算 | `victory_theme.mp3` | 12s | 100 | D major | 20261217 | `10fec68c749e491683d2f117fde97bb2` | 否（一次性） |
| 失败结算 | `defeat_theme.mp3` | 12s | 70 | D minor | 20261218 | `ea2dc6e95514467095b9f6549e7bef0d` | 否（一次性） |

## 提示词

- **title**：Warm nostalgic Chinese campus autumn theme for a low-poly tower defense game. Solo piano, guzheng, soft string pad, gentle taiko, distant campus bells; hopeful, bittersweet, cinematic; 84 BPM; D major; seamless loop; instrumental; no vocals.
- **battle**：Tense Chinese campus tower defense battle loop. Pulsing taiko and tom drums, string ostinato, guzheng plucks, synth bass, light choir; urgent, heroic; 112 BPM; D minor; seamless loop; instrumental; no vocals.
- **boss**：Epic boss battle theme for a Chinese campus tower defense game. Heavy taiko, brass stabs, distorted synth bass, guzheng and erhu motifs, choir; 132 BPM; D minor; intense, relentless; seamless loop; instrumental; no vocals.
- **victory**：Short triumphant campus victory cue. Bright strings, piano, guzheng, taiko, campus bells; 12 seconds; D major; uplifting; instrumental; no vocals.
- **defeat**：Somber campus defeat cue. Low strings, solo piano, distant campus bell; 12 seconds; D minor; melancholy; instrumental; no vocals.

## 运行时

- `src/audio.js`：`Sfx` 预渲染音乐层，`musicBus` 统一控制音乐音量/静音/暂停。
- `src/main.js`：`sfx.loadMusicTracks({...})` 明确加载 5 条，避免并发编辑把 `musicFiles` 覆盖成只剩 title。
- 触发：标题→title；开局/普通波次/无尽→battle；Boss 波/阶段→boss；胜利→victory；失败→defeat；回标题→title。
- 缺轨回退：当前曲目缺失时回退 title，再回退程序化 WebAudio。
- APK：`dist/HongguoyuanDefense-3.44.0.apk` 已包含 5 条 mp3（`assets/game/assets/music/`）。
