# TapTap 上架准备（v14.3.0）

## 0. 当前发布状态（2026-12-15）

- 开发者：TAPlay工作室（ID 583780）
- 游戏：《红果园保卫战》（App ID 1166455）
- 已上线：V-20261215（13.2.1）与 V-20261215-1（14.3.1，ABI 修复，包体 1100907）
- 真机素材更新：V-20261215-2 已上线（9 张真机截图 + 实机录屏 6257895）
- 新版全动态稳定宣传片：videoId 6260934，审核单 1501081 审核中
- 资质：隐私合规、AI 接入声明、8+ 适龄分级均已通过；防沉迷在 APK 包体侧设为「未接入，使用 TapPlay」并授权 TapPlay
- 分发：Android 已设为「正式上线」，审核通过后立即上线；iOS 保持「敬请期待」
- 仓库最新版本 v14.3.0 已包含与上架包相同的去校名文案和全部后续可视化改动；审核通过后可上传 14.3.0 作为首次更新
- 2026-12-16：21.8.0 已审核通过并上线，商店按钮已从 TapPlay sandbox 变为正常 APK 下载（`type: default`，native_code arm64-v8a/armeabi-v7a）。21.8.1 文案清理版已上传（包体 1101401）、绑定主包并提交审核（audit 1503345，reviewing）。
- 2026-12-16：v21.8.0（versionCode 283，包体 1101292）已上传、绑定主包并提交审核（audit 1501348，reviewing）；包体防沉迷改为「已接入」、TapPlay 授权关闭。防沉迷资质审核单 524266 审核中，若 App 审核因资质未生效被驳回，等资质通过后用同一草稿重新提审。隐私政策已更新并部署：<https://zhaopeinan.github.io/hongguoyuan-defense-3d/privacy.html>。
- 2026-12-16：v21.7.1 接入 TapSDK 4.11.3 登录与成就同步（25 个普通成就 + 白金），APK `dist/HongguoyuanDefense-21.7.1.apk`，versionCode 282；真机已验证登录成功、本地 8/25 成就同步到 TapTap（32%）。隐私政策 <https://zhaopeinan.github.io/hongguoyuan-defense-3d/privacy.html>。
- 商店「暂不支持当前设备」已确认不是 APK：TapTap 主玩入口是 TapPlay sandbox（包体防沉迷状态为「未接入防沉迷，使用 TapPlay」），该机型不支持 TapPlay；需要选择合规认证直下 / H5 / 站外分发。

> 依据 TapTap 官方文档整理：
> - 开发者服务入口：<https://developer.taptap.cn/docs/skill.md>
> - 上架流程：<https://developer.taptap.cn/docs/store/release/publish/create-game/>
> - 物料要求：<https://developer.taptap.cn/docs/store/release/publish/material/>
> - CLI 文档：<https://developer.taptap.cn/v3/cli/>
> - 包体管理与自测：<https://developer.taptap.cn/v3/cli/skills/taptap-package-management.md>
> - 资料编辑与版本发布：<https://developer.taptap.cn/v3/cli/skills/taptap-app-edit.md>

## 1. 可发布的构建

| 产物 | 路径 | 说明 |
| --- | --- | --- |
| H5 包 | `dist/HongguoyuanDefense-H5-13.2.1.zip` | 3.5 MB，zip 根目录含 `index.html`，29 个文件；已用干净目录解压后跑通冒烟测试 |
| Android APK | `dist/HongguoyuanDefense-13.2.1.apk` | 3.6 MB，versionCode 196，minSdk 24，targetSdk 36，自签名，离线 WebView |
| 图标 | `dist/store/icon-512.png` | 512×512，无 alpha，深蓝底银杏叶 |
| 商店截图 | `dist/store/screenshots/01-09.jpg` | 1920×1080，9 张，单张 147–495 KB |
| 宣传图 16:9 | `dist/store/promo-16x9.png` | 1920×1080，2.1 MB，含游戏名，无其他文字 |
| 实机视频 | `dist/store/gameplay-1280x720.mp4` | 18 秒，H.264，1280×720，4.3 MB |

重新生成：

```bash
./scripts/build-h5.sh                 # H5 zip
node scripts/test-h5-package.mjs      # 解压后启动 / 建塔 / 开波冒烟
node scripts/capture-store-shots.mjs  # 9 张截图
node scripts/make-promo.mjs           # 16:9 宣传图
node scripts/capture-store-video.mjs  # 实机视频（ffmpeg 转 H.264）
./android/build_apk.sh                # APK
```

## 2. 形态选择

当前决定：**先发布 Android APK**（离线全屏版本）。H5 包保留作为网页试玩与后续轻量上架备选。

| 形态 | 适合 | 前置条件 |
| --- | --- | --- |
| Android APK（当前） | 离线安装、全屏体验最好 | 需要认证开发者，资料、包体与合规认证更完整 |
| H5（备选） | 浏览器直接游玩，包体轻，支持自测二维码 | 非关卡 H5 游戏仍需按非关卡规则准备资质材料 |

H5 与 APK 包体互斥，不能创建在同一个游戏下；如果以后要同时提供两种形态，需要分别创建游戏。

## 3. 商店文案

### 游戏名称

红果园保卫战

### 类型

策略（`strategy`，塔防）

### 简介

> 守住思源楼！七种防御塔、五位校园英雄与二十三种敌人，在秋日校园里打一场塔防。十波来敌、五章战役、二十八张地图与二十五段校园传说；TapTap 商店 Android 版需登录并完成实名认证；网页版可离线游玩，登录后同步 25 个成就。

### 开发者的话

> 这是我做的一款校园题材同人塔防。思源楼、明湖、银杏大道和“期末周”，都被做进了关卡。希望你在布置防线时，也能想起自己的校园时光。本作与任何学校无隶属关系，无广告、无内购，存档只保存在本机；TapTap 商店 Android 版需登录并完成实名认证（防沉迷），用于登录、合规与成就同步。

### 更新日志（v13.2.1）

```text
1. 标题页、加载页与校门标牌去除具体校名，保留校园地标。
2. 全面审查敌人、技能与成就文案，移除可能冒犯学生与后勤人员的称呼。
3. 档案成就页新增“全部 / 未解锁 / 已解锁”筛选，并显示对应数量。
4. 大屏设备打开英雄面板时按内容自适应高度；APK 不再带入仓库元数据。
```

### 标签建议

校园、塔防、秋日、单人、离线、策略

## 4. 隐私与合规说明

- 网页版与未接入 TapTap 的本地构建不登录时完全离线运行，不发起网络请求，不收集、不上传任何个人信息。
- TapTap 商店 Android 版在进入游戏前通过 TapTap 登录与合规认证 SDK 完成实名认证/防沉迷；认证信息由 TapTap 处理，本作不保存真实姓名或身份证号。
- 无广告、无内购、无第三方统计 SDK；TapTap 登录与成就同步仅在玩家主动点击登录后启用。
- 登录后仅处理 TapTap openId、登录凭证、昵称/头像和成就进度，用于登录与成就同步，不用于广告或画像。
- 存档写入浏览器 / WebView 的 `localStorage` 与 Android SharedPreferences，仅保存在本机；清除应用数据即删除。
- 隐私政策：<https://zhaopeinan.github.io/hongguoyuan-defense-3d/privacy.html>
- 游戏内音乐与图片均由项目生成或使用自有素材；Three.js 以本地文件形式随包分发（MIT）。
- 本作是校园题材同人作品，与任何学校无隶属关系；标题、加载页与校门标牌已去除具体校名。
- 适龄分级建议：8+（无暴力写实、无付费、无社交）。

## 5. 发布步骤（需要开发者账号）

0. 登录 CLI（浏览器授权，必须由账号持有人完成）：

   ```bash
   taptap-cli auth login
   taptap-cli overview
   ```

1. 确认厂商与角色：

   ```bash
   taptap-cli developer +list
   ```

2. 创建游戏草稿（先预览，确认后复用同一幂等键执行）：

   ```bash
   taptap-cli app create-app --dev-id <developerId> \
     --data '{"title":"红果园保卫战","category":"strategy","developer_role":"developer","package_type":"apk","package_name":"com.hongguoyuan.defense3d","age_rating":8}' \
     --idempotency-key hgy-taptap-1320 --dry-run
   ```

3. 上传包体：

   ```bash
   taptap-cli upload-apk dist/HongguoyuanDefense-13.2.1.apk --dev-id <developerId> --app-id <appId> --dry-run
   # 确认后追加 --yes
   ```

   APK 上传不支持自测二维码；安装到测试机或使用开发者中心包体管理页自测。H5 备选形态则使用 `upload-h5-package` 与 `test-qr-code`。

4. 读取资料草稿、补齐截图 / 图标 / 文案 / 隐私说明，再跑发布准备度检查：

   ```bash
   taptap-cli app +readiness --dev-id <developerId> --app-id <appId> --explain
   taptap-cli app +ecosystem-status --dev-id <developerId> --app-id <appId>
   ```

5. 自测：APK 不支持 CLI 自测二维码，直接 `adb install` 到测试机，或在开发者中心包体管理页自测。已在本机连接的 Android 设备上验证安装与启动；H5 备选形态才使用 `test-qr-code`。

6. 提审与上线是分开的动作，必须由账号持有人明确确认后再执行：

   ```bash
   taptap-cli app submit-app-review --dev-id <developerId> --app-id <appId>
   ```

## 6. 质量门禁

- `npm run ci`：语法、内容、进度、UI id、音频与图片资产全部通过。
- `npm run smoke`：3 个横屏视口 151 项检查通过。
- `node scripts/test-h5-package.mjs`：H5 zip 解压到空目录后启动、建塔、开波、击杀均通过。
- APK：`apksigner verify` 通过；包内无 `.git`、`.claude`、WAV 母带或素材源文件。
- 商店截图与视频均来自真实运行画面；视频前 5 秒即进入战斗。
