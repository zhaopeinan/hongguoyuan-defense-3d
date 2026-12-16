# 《红果园保卫战》48 秒宣传片（全动态版）

## 成片

- `dist/红果园保卫战-宣传片-48s.mp4`
- `dist/store/promo/hongguoyuan-promo-48s.mp4`
- 海报帧：`dist/store/promo/poster.jpg`
- 关键帧联系表：`dist/store/promo/contact-sheet.jpg`

规格：1920×1080 · 30fps · H.264/AAC · 48.0 秒 · 37 MB · 整体响度 -14.5 LUFS。

## 结构

全片 12 个 4 秒实机战斗镜头，4 张地图（思源楼秋景、明湖、图书馆樱花、轨道实验室），每镜头都有独立推拉/横移/旋转与轻微震动：

| 时间 | 镜头 | 字幕 |
| --- | --- | --- |
| 0–4s | 思源楼敌群压境，镜头推近 | 红果园保卫战 / 下课铃后的怪物海 |
| 4–8s | 第 10 波，Boss 与论文雨 | 第 10 波 / 期末周 |
| 8–12s | 怪物海正面冲击 | 怪物海压境。 |
| 12–16s | 英雄技能爆发 | 全息实验。 |
| 16–20s | 敌群图鉴 | 13 种敌人（数字滚动） |
| 20–24s | 塔阵与敌群 | 七种防御塔 / 十四种分支 |
| 24–28s | 防线中央混战 | 守住思源楼。 |
| 28–32s | 校钟减速光环 | 校钟长鸣。 |
| 32–36s | 期末周 Boss 阶段 | 期末周。 |
| 36–40s | 英雄与敌群 | 五位守夜人。 |
| 40–44s | 高潮混战 | 红果园保卫战 |
| 44–48s | 敌群背景上的 CTA | TapTap 搜索 · 红果园保卫战 |

没有静态图片：标题、数据与 CTA 都叠在真实运动画面上。

## 制作方式

OpenMontage `cinematic` 管线 · C1「下课铃后的怪物海」：

- 运行时：Remotion · Atelier 手写 composition
- 项目：`openmontage-src/projects/hongguoyuan-promo/`
- 主文件：`Composition.tsx`、`art-direction.md`
- 素材：H5 21.0.1 实机录制（4 张地图、28 + 18 敌人群、Boss、减速光环、技能特效）
- 音乐：`boss_theme.mp3` 两段无缝拼接
- 成本：$0

重新渲染：

```bash
cd /Users/peinan/DevProjects/DevTemp/SkillTest/openmontage-src
.venv/bin/python - <<'PY'
import json
from tools.video.video_compose import VideoCompose
ed=json.load(open('projects/hongguoyuan-promo/artifacts/edit_decisions.json'))
VideoCompose().execute({'operation':'render','edit_decisions':ed,'output_path':'projects/hongguoyuan-promo/renders/final-v4.mp4'})
PY
```

## TapTap

- 新版 48 秒稳定版宣传片：videoId `6260934`
- 已写入商店资料并提交审核（审核单 `1501081`，审核中）
- 真机截图 9 张与 32 秒实机录屏 videoId `6257895` 已在线（V-20261215-2）
- 旧版静态偏多与抖动版本已替换，不再使用（旧 videoId `6258634` / `6260843`）
