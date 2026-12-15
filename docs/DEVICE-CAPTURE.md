# 真机录制素材（2026-12-15）

> 设备：HONOR WKL-AN80 · Android 17（SDK 37）· 1320×2868 · arm64-v8a
> 游戏：v15.5.0（versionCode 218，带 ABI 标记）
> 横屏实拍：2858×1320 级别（截图为 2868×1320）

## 截图

目录：`dist/store/device/screenshots/`（PNG 原图 + JPEG 商店版）

| 文件 | 内容 |
| --- | --- |
| 01-battle-boss | 第 10 波期末周，Boss 与敌群压境 |
| 02-ability-paper-rain | 校钟长鸣全场减速 + Boss「论文雨」 |
| 03-ultimate | 实验室学姐终极「全息实验」范围爆发 |
| 04-build-panel | 七种防御塔建造面板与 3D 缩略图 |
| 05-heroes | 英雄详情、技能、天赋与熟练度 |
| 06-campaign | 校园战役与地图路线 |
| 07-title | 标题页、英雄名单与校园场景 |
| 08-battle-orbit | 战斗环绕镜头，塔阵与敌群 |
| 09-horde | 第 6 波敌群、英雄阻挡与塔火 |

## 视频

| 文件 | 时长 | 说明 |
| --- | --- | --- |
| `dist/store/device/gameplay-phone-1920.mp4` | 32s | TapTap 实机录屏版，1920×884，H.264，无音频 |
| `dist/store/device/raw-boss-49s.mp4` | 49s | 第 10 波 Boss 战原始横屏录制 |
| `dist/store/device/raw-effects-43s.mp4` | 43s | 技能 / 终极 / 减速效果原始录制 |
| `dist/store/device/raw-session-61s.mp4` | 61s | 第 5–6 波战斗与镜头环游原始录制 |
| `dist/store/device/raw-session-77s.mp4` | 77s | 建塔、开波、英雄技能原始录制 |

原始文件保留在 `dist/store/device/`，可直接用于后续宣传片剪辑。

## 已上传到 TapTap 素材库

- 9 张真机截图：已通过 `taptap-cli upload` 上传，URL 与尺寸见 `dist/store/device/real-assets.json`
- 实机录屏：videoId `6257895`（`taptap-cli upload-video --scene gameplay_demo_video`）

商店资料版本当前处于审核中，截图/视频字段被锁定；审核通过后创建新版本时替换为这批真机素材。

## 录制方法

1. 安装带 ABI 标记的发布包，横屏启动。
2. 需要构造敌群/技能状态时，使用 `WebView.setWebContentsDebuggingEnabled(true)` 的采集包，通过 `adb forward tcp:9222 localabstract:webview_devtools_remote_<pid>` 连接 CDP，调用 `__TD__` 调试接口布置塔阵、跳波、设置英雄等级。
3. `adb shell screenrecord --bit-rate 18000000 /sdcard/xxx.mp4` 录制，`adb pull` 取回。
4. `ffmpeg` 转 H.264、去音频、裁掉准备阶段即可。
