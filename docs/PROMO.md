# 《红果园保卫战》50 秒宣传片

## 成片

- `dist/红果园保卫战-宣传片-50s.mp4`
- `dist/store/promo/hongguoyuan-promo-50s.mp4`
- 海报帧：`dist/store/promo/poster.jpg`
- 关键帧联系表：`dist/store/promo/contact-sheet.jpg`

规格：1920×1080 · 30fps · H.264/AAC · 50.0 秒 · 29 MB · 整体响度 -14.9 LUFS。

## 分镜

| 时间 | 画面 | 字幕 / 信息 |
| --- | --- | --- |
| 0–2.2s | 真机标题页，慢推近 | RED ORCHARD DEFENSE / 真实手机实机录制 |
| 2.2–3.4s | 深蓝底，银杏金钟环扩散 | 校园没有安静。 |
| 3.4–12s | 第 10 波 Boss 战，期末周与怪物海 | 期末周 · 最终决战；守住思源楼。 |
| 12–22s | 实验室学姐 / 红果园学长 / 校队运动员肖像 + 真实战斗背景 | 全息实验 / 银杏盾 / 冲刺；五位守夜人 |
| 22–32s | 真机建造面板（七塔）+ 怪物海数据 | 七种防御塔 · 十四种分支；13 种敌人 / 11 张地图 / 9 段传说 |
| 32–42s | 校钟长鸣、全息实验、Boss 高潮 | 全息实验。守住思源楼。 |
| 42–46s | key art + 标题卡 | 红果园保卫战 / 低多边形 · 3D 校园塔防 |
| 46–50s | CTA | TapTap 搜索 · 红果园保卫战；立即试玩 |

## 制作方式

使用 OpenMontage `cinematic` 管线、C1 概念「下课铃后的怪物海」：

- 运行时：Remotion，Atelier 手写 composition
- 项目：`openmontage-src/projects/hongguoyuan-promo/`
- 主文件：`Composition.tsx`、`art-direction.md`
- 产物：`artifacts/{research_brief,source_media_review,proposal_packet,script,scene_plan,asset_manifest,edit_decisions,render_report,final_review,publish_log}.json`
- 素材：4 段真机横屏录制、9 张真机截图、key art、5 首游戏原声
- 音乐：`title_theme.mp3` 3 秒引子 + `boss_theme.mp3` 两段拼接，ffmpeg 交叉淡化与限幅
- 成本：$0（无生成模型调用）

重新渲染：

```bash
cd /Users/peinan/DevProjects/DevTemp/SkillTest/openmontage-src
.venv/bin/python - <<'PY'
import json
from tools.video.video_compose import VideoCompose
ed=json.load(open('projects/hongguoyuan-promo/artifacts/edit_decisions.json'))
VideoCompose().execute({'operation':'render','edit_decisions':ed,'output_path':'projects/hongguoyuan-promo/renders/final-v2.mp4'})
PY
```

## TapTap

- 宣传片已上传到 TapTap 素材库（trailer），videoId `6258634`
- 真机截图 9 张 + 32 秒实机录屏（videoId `6257895`）+ 50 秒宣传片已写入新版本 `V-20261215-2` 的商店资料，审核中（审核单 `1499373`）
- 审核通过后，商店页会替换为真机截图与宣传片

## 素材来源

真机：HONOR WKL-AN80 · Android 17 · 2868×1320 横屏
原始素材：`dist/store/device/`（4 段原始录制 + 9 张截图 + 上传清单）
