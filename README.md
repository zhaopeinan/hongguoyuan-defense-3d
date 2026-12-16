# 红果园保卫战 · 秋日守卫

<p align="center">
  <img src="docs/images/hero-banner.jpg" alt="红果园保卫战 — 秋日校园塔防" width="100%">
</p>

<p align="center">
  <img src="https://github.com/zhaopeinan/hongguoyuan-defense-3d/actions/workflows/ci.yml/badge.svg" alt="CI">
  <img src="https://img.shields.io/badge/version-21.10.0-e8b64c?style=flat-square" alt="version">
  <img src="https://img.shields.io/badge/license-MIT-3da639?style=flat-square" alt="license">
  <img src="https://img.shields.io/badge/Three.js-r187-000000?style=flat-square" alt="three.js">
  <img src="https://img.shields.io/badge/platform-Web%20%7C%20Android-2f81f7?style=flat-square" alt="platform">
  <img src="https://img.shields.io/badge/build-none-8957e5?style=flat-square" alt="no build step">
  <img src="https://img.shields.io/badge/tests-336%20checks-3da639?style=flat-square" alt="tests">
  <img src="https://img.shields.io/badge/offline-core-3da639?style=flat-square" alt="offline core">
</p>

<p align="center">
  把北京交通大学校园做成一张可以平移、缩放、逐波防守的秋日战场。<br>
  网页端零构建的 Three.js 游戏；网页版可离线游玩，TapTap 商店 Android 版需登录并完成实名认证，随后同步成就。
</p>

<p align="center">
  <a href="https://zhaopeinan.github.io/hongguoyuan-defense-3d/"><b>▶ 在线试玩</b></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/zhaopeinan/hongguoyuan-defense-3d/releases">下载 Android APK</a>
  &nbsp;·&nbsp;
  <a href="#快速开始">本地运行</a>
  &nbsp;·&nbsp;
  <a href="privacy.html">隐私政策</a>
</p>

---

## 这是什么

**红果园保卫战**是一款同人性质的校园题材 3D 塔防游戏。你需要在思源楼前布置防线，抵挡十波从校门涌入的「期末周大军」：赶课身影、瞌睡幽灵、外卖车、论文堆、共享单车群、查重系统、航拍无人机、断网路由、校园广播、校园卡、雨伞精、快递堆、考试铃、晨跑风、选课系统、校车、共享充电宝……最后迎战终局 Boss「期末周」。

游戏本体没有后端：打开一个静态服务器就能玩，打包成 APK 后不登录也能完全离线游玩。登录 TapTap 后才会连接 TapTap 登录与成就服务，把本机成就同步到账号。

> 非北京交通大学官方产品。校园地标与角色均为风格化演绎，不含官方标识与真实人物。

## 亮点

- **秋日校园**：思源楼、明湖、图书馆、红果园、天佑会堂、银杏大道、逸夫楼、轨道实验室、校史馆、西操场等 28 张独立地图；秋 / 冬 / 春三季场景。
- **7 种防御塔 × 2 个 Lv.3 分支**：银杏塔减速、信号塔点射、天佑钟塔范围震击、图书馆光环、食堂范围减速、体育场击退、实验室连锁电击。
- **战役解锁节奏**：第 1 章开放 3 座基础塔，之后每 2 颗章节星解锁一座新塔；自由守卫 / 传说 / 无尽 / 挑战开放全部塔。
- **TapTap 成就（可选）**：25 个普通成就已映射到 TapTap Achievement；登录后自动补报本机进度，未登录时不联网、进度只存本机。
- **敌人逐章登场**：第 1 章只出现基础敌人，后续章节逐步加入迷雾怪、校园卡、快递堆、考试铃等，每波最多 2 种新敌人。
- **5 位可移动英雄**：点到点移动、自动攻击、阻挡、死亡与复活、局内升级、主动技能、Lv.6 终极技能、熟练度与二选一天赋。
- **30 个关卡**：5 章校园战役 + 25 个「校园传说」；每关独立地图、机制、3 星目标与 Boss 阶段。
- **难度收益**：轻松 / 标准 / 硬核 / 噩梦分别提供 80% / 100% / 125% / 160% 的校园贡献。
- **长线内容**：每日 / 每周挑战、25 个成就、校园图鉴、最佳记录、无尽晚自习、首领挑战、进阶再战。
- **完整表现层**：校园建模、程序化粒子与光束、5 条预渲染配乐、WebAudio 合成音效、拍照模式、震动反馈。
- **移动端优先**：全屏 WebGL、动态镜头、安全区适配、小地图、自动开波、1×/2×/3× 加速、画质档位与可访问性选项。

## 画面

| 校园战役 | 英雄档案 |
| --- | --- |
| ![校园战役](docs/images/screenshot-campaign.png) | ![英雄档案](docs/images/screenshot-heroes.png) |

| 校园档案 | 战斗 |
| --- | --- |
| ![校园档案](docs/images/screenshot-archive.png) | ![战斗](docs/images/screenshot-battle.png) |

<p align="center">
  <img src="docs/images/screenshot-title.png" alt="标题界面" width="100%">
</p>

## 新手教学

首次安装后会直接进入 **2 波教学关**：建塔 → 开波 → 升级 → 守住，顶部 6 步引导会高亮当前目标，教学不计入战绩与成就。老玩家可从「校园战役 → 新手教学 · 1 分钟」随时重看。

<p align="center">
  <img src="docs/images/screenshot-tutorial.png" alt="新手教学欢迎说明" width="100%">
</p>

## 快速开始

### 浏览器

```bash
git clone https://github.com/zhaopeinan/hongguoyuan-defense-3d.git
cd hongguoyuan-defense-3d
python3 -m http.server 8123
```

打开 <http://127.0.0.1:8123/>。需要支持 WebGL2 的浏览器；Three.js r187 已放在 `vendor/`，无需 `npm install`，也不需要联网。

### Android APK

从 [Releases](https://github.com/zhaopeinan/hongguoyuan-defense-3d/releases) 下载最新 APK，或本地构建：

```bash
# 可选：把 TapTap Client ID / Token 写入 android/local.properties（已在 gitignore）
./android/build_apk.sh
adb install -r dist/HongguoyuanDefense-21.10.0.apk
```

- 包名 `com.hongguoyuan.defense3d`，`minSdk 24`，`targetSdk 36`，横屏全屏。
- Android WebView + 自定义 `https://appassets.local` 资源服务；网页版不登录时完全离线。
- 构建：Gradle 9.6 + AGP 9.5.3 + TapSDK 4.11.3；Android SDK build-tools 36.0.0、platforms/android-37.0、JDK 17+（Android Studio JBR 即可）。
- TapTap 凭据从 `android/local.properties` 读取，不进入 Git；缺失时 App 仍可离线构建与游玩，登录按钮会提示未配置。
- APK 使用本地自签名密钥；签名 MD5 需与 TapTap 开发者中心一致（当前 `0fac8c491d3cdb2284806b461efcff13`）。如要换签名，需要同步更新后台与 Token。

## 操作

- **视角**：单指拖动平移；双指捏合或鼠标滚轮缩放；双击空地、HUD 右上角 ↺ 或键盘 `R` 复位。小地图按钮可展开地图并点击跳转。
- **建造/升级**：点击塔位选择塔，按住塔卡可预览射程；双击已建塔直接升级。波次中打开建造/升级面板会自动暂停，关闭后继续。
- **建造**：点击发光的圆形塔位，选择防御塔；点击已建塔可升级，Lv.3 时二选一分支，或按 70% 返还出售。
- **英雄**：点击左下角英雄卡，再点地面移动；英雄自动攻击、阻挡，倒下后会复活。
- **技能**：校钟长鸣、英雄主动技能与 Lv.6 终极技能均有冷却环；暂停面板可查看本关 3 星目标。
- **存档**：每波开始前自动保存；关闭游戏后可在标题页「继续守卫」。

## 技术架构

```
index.html            页面骨架、HUD、标题与弹窗
css/style.css         全部界面样式与响应式布局
src/main.js           渲染器、相机自适应、输入、启动
src/game.js           波次、经济、建造/升级/出售、胜负
src/world.js          3D 校园、路径、塔位、静态几何合批
src/towers.js         七种塔、等级、分支与开火逻辑
src/enemies.js        二十三种敌人模型、血条、治疗、减速抗性、干扰、加速、闪避、分裂、震停、加速成长、减伤光环、震停抗性、护盾、动画
src/heroes.js         英雄移动、攻击、技能、天赋与熟练度
src/effects.js        粒子、光束、冲击波、投射物
src/ui.js             DOM HUD、建造/升级面板、档案与结算
src/tap.js            TapTap 成就映射、幂等同步与本地进度状态
src/tuning.js         全部数值、路径、塔位、波次
src/audio.js          预渲染音乐 + WebAudio 合成音效
vendor/three.*        Three.js r187（本地）
android/              WebView 壳、Gradle + TapSDK、图标、签名与构建脚本
privacy.html          可独立部署的隐私政策页
scripts/              内容校验、进度测试、UI 审计、浏览器冒烟测试
```

设计取舍：

- **网页零构建**：原生 ES Modules + 本地 Three.js，克隆即可运行；Android WebView 直接加载同一份资源。Android 壳用 Gradle 构建并接入 TapSDK，网页端不需要构建。
- **程序化资产**：模型、纹理与音效主体程序化生成；静态网格按材质合批，塔与敌人模型合并，阴影只保留给建筑、树木与塔位，显著降低移动端 draw call。
- **自适应镜头**：根据窗口宽高比计算相机距离，横屏始终看到完整校园；竖屏浏览器提示横屏（APK 强制横屏）。
- **不固定 16:9**：画布铺满屏幕，UI 读取 `env(safe-area-inset-*)`，适配刘海 / 挖孔与 20:9 宽屏。
- **联网可选**：TapTap 商店 Android 版在进入游戏前需要 TapTap 登录与实名认证（防沉迷）；网页版保持离线可玩。

## 测试与质量

```bash
npm run ci              # 语法、内容校验、进度测试、UI id 审计、资源审计、TapTap 映射测试
npm run ci -- --full    # 追加浏览器冒烟测试（3 种分辨率，336 项检查）
```

- 内容校验覆盖 7 塔 / 14 分支、23 敌人、5 英雄、5 章、28 地图、25 传说、25 成就。
- UI id 审计确保 217 个 DOM 绑定与 `index.html` 一致。
- TapTap 单元测试覆盖 25 条成就映射、一次性 / 分步上报、幂等同步与多账号状态；浏览器冒烟用模拟桥验证登录、隐私弹窗、上报与退出。
- 浏览器冒烟测试覆盖标题、战役、档案四栏、成就筛选、英雄详情与天赋、传说列表、记录页、建塔与波次结算。
- Android 构建使用 `apksigner` 验签，`aapt2` 校验版本号、SDK 与权限。

## 调试

URL 加 `?debug=1` 后暴露 `window.__TD__`：

```js
__TD__.state()            // 当前局面快照
__TD__.start()            // 开始游戏（跳过标题）
__TD__.addCoins(5000)
__TD__.build(padIndex, 'ginkgo' | 'signal' | 'bell')
__TD__.startWave()
__TD__.advance(20)        // 快速推进 20 秒模拟
```

可用 Playwright / Chrome 直接驱动，适合回归与自动化截图。

## 路线图

- 档案馆与英雄体验仍在持续迭代：详情信息、筛选、记录页与移动端布局。
- 后续方向：更多校园传说、英雄 Build 深度、发布准备（英文文案、商店素材、设备矩阵）。
- 更长周期的计划见 [ROADMAP.md](ROADMAP.md) 与 [ROADMAP-V3.md](ROADMAP-V3.md)，关卡考据见 [LEVELS.md](LEVELS.md)。

## 贡献

欢迎 Issue 与 Pull Request。提交前请：

1. 运行 `npm run ci -- --full`，确保内容校验与冒烟测试通过。
2. 保持「零构建」约束，不引入打包器与在线运行时依赖。
3. 新增内容优先走 `src/tuning.js` 与程序化资产，避免外部版权素材。

## 声明与致谢

- 本项目是同人作品，与北京交通大学无隶属关系，不使用官方校徽与官方素材。
- 游戏内模型、纹理、音乐与英雄立绘由程序化生成或 AI 辅助创作；Three.js 遵循其 MIT 许可。
- 灵感来自 Kingdom Rush、Bloons TD 6、Plants vs. Zombies 2、Arknights 等塔防与策略游戏，未复制其素材或品牌。

## English

**Hongguoyuan Defense 3D** is a low-poly campus tower defense game themed around Beijing Jiaotong University. Defend the Siyuan Building across 10 waves of students, delivery bikes, thesis piles and the final boss "Finals Week". Built with vanilla Three.js r187, no build step, fully offline, and packaged as an Android WebView APK. Campaign, free play, 28 maps, 25 legend stages, endless mode, daily/weekly challenges, 5 heroes, 7 towers with branching upgrades.

## License

[MIT](LICENSE) © 2026 PNZHao
