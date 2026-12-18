# LIFE PACK V1.0 代码与架构现状审计报告（Phase 0）

> **审计日期**：2026-12-17  
> **审计范围**：全仓库只读审计（`mobile/`、`managment/`、`docs/`、`pack-design/`），**本阶段未改动任何业务代码**。  
> **对照基准**：`LIFE_PACK_V1.0_产品升级与开发执行方案_反重力版.md`  
> **说明**：本报告所有结论均来自对真实源码、依赖锁文件、本地资产与 CSV 数据源的逐项核验，严格区分「文档声称」与「代码真实状态」。

---

## 1. 真实目录结构

```text
d:\myProject\抽卡项目\
├── mobile/                      # Expo + React Native 跨端 App（Web / iOS / Android）
│   ├── app.json                 # Expo 配置（scheme: lifepack, portrait, userInterfaceStyle: light）
│   ├── package.json / package-lock.json
│   ├── assets/                  # 本地静态图（双主题背景、旧动物分层图、卡包图、表情图、4 IP 模切贴纸）
│   ├── public/                  # Web 端静态回退图（back.png, forest_bg.jpg, link_subject.png, packs/）
│   └── src/
│       ├── app/                 # Expo Router 路由页（14 个 TSX 文件，含 (tabs)/ 3 个 Tab）
│       ├── components/          # UI 组件、宇宙特效、情绪罗盘、动效原语、贴纸与渲染器封装（~50 文件）
│       ├── config/              # API 地址、成就配置、奖杯、玩家信件
│       ├── core/                # WebGL 全息卡渲染器、Three.js 卡包渲染器（未接入页面）、参数与类型
│       ├── data/                # Mock 数据（20 张卡、16 条初始实例、2 套卡包、4 条每日任务）
│       ├── services/            # 13 个本地仓库与服务（AsyncStorage 持久化 + 可选远端拉取）
│       ├── theme/               # 双主题颜色与 Token（colors.ts / tokens.ts / ThemeContext.tsx）
│       ├── types/               # TS 类型定义（card / pack / task / user）
│       └── utils/               # 卡面 UI 合成、拍立得纹理合成、离线撕包 HTML、分享编解码
├── managment/                   # 官方资产制作台与本地 Express 后端
│   ├── package.json / package-lock.json
│   ├── server/                  # Express 5 API（39+ 接口）+ 本地 db.json 存储 + 批处理服务
│   ├── data/                    # db.json（9 张示例卡）、imports/（816 原始与优化 CSV）、exports/
│   ├── public/                  # cards/lp-0288（1 套新 IP 分层卡）、models/（blueberry.glb, diorama-desk.glb）、packs/
│   └── src/                     # Vite + React 管理端双工作区（卡片资产库 + 素材制作台）+ Three.js 3D 展台
├── docs/                        # 产品规划、视觉规范、角色参考图、设计稿
└── pack-design/                 # 卡包切图脚本与备份目录
```

---

## 2. 真实依赖版本与锁文件核验

> **关键发现**：公开 README 声称使用 `Expo SDK 52`，但当前仓库实际版本已处于较新大版本，且 **`package.json` 与 `package-lock.json` 完全一致**。按执行声明第 4 条，**不建议在 V1.0 收敛阶段擅自升级或降级核心依赖**。

### 2.1 `mobile/` 真实依赖核验

| 依赖包 | `package.json` 声明 | `package-lock.json` 锁定版本 | 兼容性与风险观察 |
| :--- | :---: | :---: | :--- |
| `expo` | `~58.0.11` | `58.0.11` | 高于 README 标注的 SDK 52，真机测试需使用对应版本 Expo Go / Dev Client |
| `react-native` | `0.88.0` | `0.88.0` | 新架构默认；`StyleSheet.absoluteFillObject` 类型已移除，须统一用 `StyleSheet.absoluteFill` |
| `react` | `19.3.0` | `19.3.0` | React 19 类型严格（如 `TextInput` ref 与第三方库类型兼容性需留意） |
| `expo-router` | `~58.0.20` | `58.0.20` | 与 Expo 58 匹配 |
| `react-native-reanimated` | `4.7.1` | `4.7.1` | 搭配 `react-native-worklets 0.13.0`；动画工作在 UI 线程，但原生端需真机验证 WebView 叠加性能 |
| `react-native-gesture-handler` | `~3.3.0` | `3.3.0` | 已在 `_layout.tsx` 顶层包裹 `GestureHandlerRootView` |
| `react-native-svg` | `15.16.0` | `15.16.0` | 稳定 |
| `three` | `^0.186.1` | `0.186.1` | 仅在 `mobile/src/core/threePackRenderer.ts` 中导入，但该渲染器**当前未被任何页面使用** |
| `react-native-webview` | `^14.0.1` | `14.0.1` | 用于原生端 `HoloPackTearStage.tsx` 加载撕包微舞台 HTML |
| `typescript` | `~6.0.3` | `6.0.3` | `node node_modules/typescript/bin/tsc --noEmit` 当前退出码 `0` |

### 2.2 `managment/` 真实依赖核验

| 依赖包 | `package.json` 声明 | `package-lock.json` 锁定版本 | 备注 |
| :--- | :---: | :---: | :--- |
| `vite` | `^8.3.0` | `8.3.4` | 与锁文件一致 |
| `react` | `^19.3.0` | `19.3.0` | 与锁文件一致 |
| `express` | `^5.3.0` | `5.3.0` | Express 5 本地开发服务，使用 `db.json` 持久化 |
| `three` | `^0.186.1` | `0.186.1` | 支撑卡包撕裂与 3D 展台（`figureDioramaRenderer.ts`） |
| `gsap` | `^3.15.0` | `3.15.0` | 管理端动效编排 |
| `tailwindcss` | `^4.3.3` | `4.3.3` | Tailwind v4 |
| `typescript` | `~6.0.2` | `6.0.3` | 正常 |

### 2.3 自动化测试覆盖现状
- 全仓库（排除 `node_modules`）检索 `*.test.*` / `*.spec.*`：**0 个自动化测试文件**。目前仅靠 TypeScript 编译检查（`tsc --noEmit`）和人工预览。

---

## 3. 当前页面路由清单（`mobile/src/app/`）

| 路由路径 | 文件位置 | 角色定位 | 主题支持 (`useTheme`) | 真实状态评估 |
| :--- | :--- | :--- | :---: | :--- |
| `/` | `(tabs)/index.tsx` | 首页 Tab（标题「今日」） | 支持 | 已运行，但顶部与内容模块高度堆叠（详见第 7 节冲突） |
| `/album` | `(tabs)/album.tsx` | 卡册 Tab | 支持 | 已运行（漫游时光 + 网格图鉴 + 滑动精选头图 + 占比条 + 展开筛选） |
| `/profile` | `(tabs)/profile.tsx` | 我的 Tab | 支持 | 已运行（个人信息 + 五周贴纸月历 + 成就馆 + 偏好设置开关） |
| `/tasks` | `tasks.tsx` | 独立 Stack 任务页（**非 Tab**） | **不支持**（写死暗星空图） | 仅读取 `TaskRepository` 4 条静态小事，与抽出的卡片任务割裂 |
| `/pack/opening` | `pack/opening.tsx` | 拆包与揭晓舞台（含命运 3 选 1） | 部分支持 | 已运行；但缺少抽卡幂等键、跳过动效入口与低端设备降级 |
| `/pack/[packId]` | `pack/[packId].tsx` | 卡包详情页 | 部分支持 | `StyleSheet` 仍残留静态 `colors.paper`；首页未直接跳转至此 |
| `/draw/reveal` | `draw/reveal.tsx` | 独立揭晓页 | 支持 | 实际拆包主流程在 `pack/opening.tsx` 内完成揭晓，此页为遗留/备用路由 |
| `/card/[instanceId]` | `card/[instanceId].tsx` | 卡片 2.5D 鉴赏、解封与卡背拍立得 | 支持 | **存在 3 项高风险缺陷**（假默认记忆文案、未收集卡伪造 COLLECTED、硬编码 `/forest_bg.jpg`） |
| `/memory/[instanceId]` | `memory/[instanceId].tsx` | 独立记忆编辑页 | **不支持**（静态 `colors`） | **照片上传区仅为静态占位 `<View>`**，点击无响应 |
| `/task/[taskId]` | `task/[taskId].tsx` | 每日小事详情页 | 支持 | 与 `TaskRepository` 绑定，不处理卡片实例任务 |
| `/task/complete/[instanceId]` | `task/complete/[instanceId].tsx` | 任务完成过渡页 | 支持 | 仅在点击每日小事详情完成后进入；与卡片解封流未统一 |
| `/share/[shareId]` | `share/[shareId].tsx` | 好友分享/赠卡解码拆包页 | 部分支持 | 离线 URL 编解码可用 |
| `/settings` | `settings.tsx` | 系统设置页 | **不支持**（静态 `colors`） | **空壳占位页**（仅 1 行版本文案；真实设置在 `profile.tsx`） |

---

## 4. 核心组件、渲染器关系与重复实现盘点

```text
[卡包撕裂]
  ├── mobile/src/components/HoloPackTearStage.tsx  <-- 实际被 pack/opening.tsx & share/[shareId].tsx 使用
  │     └── mobile/src/utils/mobilePackStageHtml.ts (802L, 纯本地自包含 HTML/CSS3D/Canvas，无外链 CDN)
  └── mobile/src/components/ThreePackStage.tsx     <-- 【冗余未引用】全仓库无任何页面 import
        └── mobile/src/core/threePackRenderer.ts (752L, Three.js 贝塞尔网格，仅 Web DOM)

[卡片全息渲染]
  ├── mobile/src/components/TcgHoloCard.tsx
  │     ├── Platform.OS === 'web' -> mobile/src/core/tcgHoloRenderer.ts (1843L, WebGL2/WebGL, 含 Bloom)
  │     │     ⚠️ 与 managment/src/core/tcgHoloRenderer.ts (1744L) 已分叉：
  │     │        mobile 版【不支持 midground 中景层】，managment 版【已支持 midground】！
  │     └── Platform.OS !== 'web' -> mobile/src/components/PearlBlueFoilCard.tsx (596L, 纯 RN+SVG)
  │           ⚠️ 不支持 180° 翻转卡背、不支持拍立得背面纹理、硬编码 3 条假标签（出门4星/社交2星/荒谬5星）！
  └── mobile/src/components/StaticCardView.tsx     <-- 首页展柜轻量静态卡

[3D 手办展台与粒子变形]
  └── 仅在 managment/ 存在：ParticleMorphCanvas.tsx + FigureDioramaViewport.tsx + figureDioramaRenderer.ts (1439L)
```

### WebGL / Three.js 稳定性审计结果

| 渲染器文件 | 行数 | `dispose()` 清理 | `webglcontextlost` 处理 | `midground` 层支持 | Bloom 开销控制 | `reduceMotion` 支持 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `mobile/src/core/tcgHoloRenderer.ts` | 1843 | 有 | **无** | **无** | 固定开启（无低端降级） | **无** |
| `mobile/src/core/threePackRenderer.ts` | 752 | 有 | **无** | N/A | 无 | **无** |
| `managment/src/core/tcgHoloRenderer.ts` | 1744 | 有 | **无** | 有 | 有 | **无** |
| `managment/src/core/threePackRenderer.ts` | 960 | 有 | **无** | N/A | 无 | **无** |
| `managment/src/core/figureDioramaRenderer.ts` | 1439 | 有 | **无** | N/A | 无 | **无** |

---

## 5. 当前数据模型与资产契约审计

### 5.1 移动端数据模型现状（`mobile/src/types/` & `services/`）
- **`CardDefinition`**（`types/card.ts`）：包含 `id, cardCode, title, taskTitle, taskDescription, fallbackPlan, previewImage, backgroundImage, subjectImage, structureImage, hasLayeredArt, tier, rarityTag, contextMatch`。
  - **缺失**：`assetVersion`、`manifestUrl`、`editorialStatus`、`midgroundImage`、`budgetLevel`、`indoorOutdoor`、`socialIntensity`、`energyLevel`、`safetyNotes`、`alternatives[]`、`contentFreshness`。
- **`UserCardInstance`**（`types/card.ts`）：已具备 `SEALED | ACTIVE | COMPLETED | COLLECTED` 四态，但：
  - **问题 1（数据耦合）**：`memoryText`, `memoryPhotoUri`, `memoryVideoUri` 直接平铺在 `UserCardInstance` 上，未拆分为独立的 `MemoryRecord`（`memoryStatus: NONE | TEXT | PHOTO | TEXT_AND_PHOTO`）。
  - **问题 2（版本与幂等缺失）**：缺少 `cardVersion` 与抽卡 `idempotencyKey`；缺少 `collectedAt` 独立字段（解封直接跳过 `COMPLETED` 变为 `COLLECTED`）。
- **本地存储键（`AsyncStorage`）**：
  - `lifepack_user_card_instances_v1`（`CollectionRepository`）
  - `lifepack_daily_draw_state_v1` & `lifepack_special_packs_v1`（`PackRepository`）
  - `lifepack_daily_tasks_v1` & `lifepack_puzzle_state_v1`（`TaskRepository`）
  - `lifepack_draw_context_v1` & `lifepack_recent_drawn_ids_v1`（`ContextDrawEngine`）
  - `lifepack_daily_journal_v1`（`DailyJournalService`，种子预填 15 天演示手账）
  - `lifepack_settings_v1`、`lifepack_achievements_v1`、`lifepack_api_base_url_v1`

### 5.2 管理台 API 与资产契约现状（`managment/server/`）
- 本地 Express 5 暴露 39+ REST 接口，存储基于单文件 `managment/data/db.json`（当前含 **9 张卡片、1 个卡包、4 个边框模板、13 条资产记录、3 套 3D 模板**）——**明确不可直接用于多用户生产环境**。
- `mobile/src/services/CardRepository.ts` 启动时尝试 `GET http://localhost:3001/api/cards`（Android 为 `10.0.2.2:3001`，3 秒超时后降级到本地 20 张 `MOCK_CARDS`）。
- **资产格式契约差异**：管理台 `ExportModal.tsx` 导出为 JSON + PNG + HTML/ZIP，但尚无 V1.0 第 6.3 节定义的标准 `manifest.json`（含 `cardCode / version / aspectRatio / canvas / layers / preview / thumbnail / renderConfig`）与移动端 Manifest 加载器。
- **816 CSV 与 50 张 V1 精选卡数据核验**：
  - 仓库 `managment/data/imports/` 完整存有 `LIFE_PACK_flow_image_prompts_816_视觉导演Prompt全面优化版.csv`（26 字段、816 条）与 `LIFE_PACK_all-cards_7-columns_2026-12-10.csv`（7 字段：编号/标题/任务/补刀/类别/稀有度/主角，816 条）。
  - V1.0 方案第五章列出的 **50 张精选卡全部在两份 CSV 中 100% 命中**（蓝莓 10 / 云梦 10 / 蘑乐 10 / 水滴 10 / 无角色 10）。
  - **重要发现 1（层级分布）**：这 50 张卡在原始 816 CSV 中的层级分布为 **L1: 33 张、L2: 16 张、L3: 1 张（仅 `LP-0348 缝缝补补夜`）**。
  - **重要发现 2（正式原画就绪度）**：50 张精选卡目前在本地仓库中 **0 张具备已生成的正式分层原画**（当前 `mobile/assets/cards/ip_v1/` 为旧版动物角色测试卡 `LP-0101/0105/0106/0120`，`managment/public/cards/` 仅有 `lp-0288` 蓝莓单卡）。

---

## 6. 已实现 / 部分实现 / 未实现三列清单

| 模块 / 能力 | 已实现（可运行） | 部分实现（有缺口/缺陷） | 未实现（待建设） |
| :--- | :--- | :--- | :--- |
| **拆包与揭晓舞台** | `HoloPackTearStage` 物理拉撕 + `pack/opening.tsx` 翻卡与命运 3 选 1 | 缺少显式「跳过动画」按钮、无低端设备 2.5D 降级开关、无抽卡幂等键 | 后端幂等 `POST /draws` 接口 |
| **卡片状态闭环** | `SEALED` → `COLLECTED`（长按解封）及本地持久化 | `ACTIVE` 与 `COMPLETED` 仅在遗留页面出现；拆包后缺少「接受 / 暂存 / 换一个」轻操作 | 完整四态 `SEALED → ACTIVE → COMPLETED → COLLECTED` 统一状态机 |
| **记忆记录与铸卡** | `UnsealRecordModal` 快捷语 + `PolaroidEditModal` + `renderPolaroidTexture` 纹理合成 | `memory/[instanceId].tsx` 照片区为空壳且无暗色适配；`card/[instanceId].tsx` 含假默认记忆文本与 Web 硬编码路径 | 独立 `MemoryRecord` 模型、真实本地相册选图与失败容错、500–900ms 暖光汇入「记忆铸卡」仪式、无记录干净留白卡背、个人收藏序号（如「我的第 001 张」） |
| **2.5D 全息卡面渲染** | Web 端 `tcgHoloRenderer.ts`（折射/扫光/封印磨砂/翻面） | Native 端 `PearlBlueFoilCard` 不支持翻面与卡背且有写死标签；Mobile WebGL 缺 `midground` 层 | 三档渲染分级（High / Medium / Low）、`webglcontextlost` 恢复、Reduced Motion 全链路降级 |
| **双主题系统** | `ThemeContext` + `colors.ts` + `tokens.ts`（首页/卡册/我的已覆盖） | 默认主题为 `night`（与 V1 冲突）；`tasks.tsx` / `memory/` / `settings.tsx` / `AppIcon` 未接入 `useTheme()` | 系统主题跟随 (`useColorScheme`)、严格对齐 V1 暖纸白 Light 与柔和炭灰 Dark 视觉色板 |
| **卡册与回看** | 网格 3~5 列图鉴、漫游卡堆、筛选、滑动精选头图、占比条 | 未收集卡点击进入详情页会被伪造为 `COLLECTED`；未区分个人编号 | 按 V1.0 六大生活类别筛选、独立「收藏夹/喜欢」筛选、不展示未完成羞辱文案 |
| **任务与拼图** | 每日 4 项任务打卡 + 5 切片拼图 + 弹窗画框 | 每日小事与抽出的卡片任务是完全割裂的两套系统 | 将任务中心统一承载「当前卡片奇遇 + 可关闭的轻量今日小事」；拼图碎片与卡片收藏/完成打通 |
| **50 张 V1 精选卡** | 原始 816 CSV 语义与 Prompt 完整存在 | `docs/V1_50_FEATURED_CARDS.csv` 将随本审计生成 | 50 张卡接入移动端筛选与展示、manifest 读取契约、管理台发布/下架开关、正式原画分批替换 |
| **数据埋点与隐私** | `SettingsRepository` 开关 + 重置本地演示数据 | `settings.tsx` 为空壳页 | 个人记忆导出/单条删除、照片权限说明、V1 最小事件埋点抽象层 |

---

## 7. 高风险 Bug 与代码冲突清单

### 7.1 必须修复的高风险 Bug（P0）

1. **[P0 · 逻辑造假] 未收集卡片在详情页被伪装成已收集** — [card/[instanceId].tsx](file:///d:/myProject/抽卡项目/mobile/src/app/card/%5BinstanceId%5D.tsx#L87-L99)  
   当从卡册点开未收集卡时，代码在内存中伪造了 `status: 'COLLECTED'` 的 `UserCardInstance`，且默认填入写死的假手账文本（`L57`: `"在星空下散步，偶遇了一只亲人的猫咪..."`），违反执行声明第 10 条（禁止虚构数据/假状态）。
2. **[P0 · 数据幂等] 抽卡与次数扣减缺乏幂等保护** — [DrawService.ts](file:///d:/myProject/抽卡项目/mobile/src/services/DrawService.ts#L63-L67)、[PackRepository.ts](file:///d:/myProject/抽卡项目/mobile/src/services/PackRepository.ts#L138-L165)  
   `commitDraw` 没有基于 `idempotencyKey` 或 `instanceId` 去重，连点或返回重试存在重复入库与重复扣次风险。
3. **[P0 · 原生崩溃/裂图] 硬编码 Web 根路径** — [TcgHoloCard.tsx](file:///d:/myProject/抽卡项目/mobile/src/components/TcgHoloCard.tsx#L214-L227)、[card/[instanceId].tsx](file:///d:/myProject/抽卡项目/mobile/src/app/card/%5BinstanceId%5D.tsx#L208-L253)、[PearlBlueFoilCard.tsx](file:///d:/myProject/抽卡项目/mobile/src/components/PearlBlueFoilCard.tsx)  
   多处使用 `'/forest_bg.jpg'`、`'/link_subject.png'`、`'/back.png'`，在 iOS / Android 真机上无法解析。
4. **[P0 · WebGL 稳定性] 全仓库 WebGL 渲染器无 `webglcontextlost` 恢复与设备降级** — `mobile/src/core/tcgHoloRenderer.ts`  
   移动端浏览器切后台或低端机显存不足时易直接白屏/黑屏；且 `PearlBlueFoilCard` 原生降级版不支持翻看卡背记忆。
5. **[P0 · 主题断裂与占位死交互]** — [memory/[instanceId].tsx](file:///d:/myProject/抽卡项目/mobile/src/app/memory/%5BinstanceId%5D.tsx)（静态照片框无点击能力 + 无暗色主题）、[tasks.tsx](file:///d:/myProject/抽卡项目/mobile/src/app/tasks.tsx)（写死星空暗底）、[settings.tsx](file:///d:/myProject/抽卡项目/mobile/src/app/settings.tsx)（空壳页）。

### 7.2 V1.0 方案与现有代码的 6 项核心设计冲突（⚠️ 必须由项目负责人确认后再改动！）

| 编号 | 冲突维度 | 当前仓库真实实现 | V1.0 执行方案要求 | 建议决策选项 |
| :---: | :--- | :--- | :--- | :--- |
| **C1** | **默认视觉主题** | `ThemeContext.tsx` 默认 **`night`（暗展柜 `#08090D`）**；`app.json` 为 `light` | **Light 暖纸白为默认主题**；Dark 改为柔和深墨蓝/炭灰，避免纯黑霓虹感 | **建议采用 V1.0（Light 默认 + 柔和化 Dark）**，并增加「跟随系统」选项 |
| **C2** | **首页顶部结构（最大冲突）** | 首页顶部当前是近期按视频升级的：**可折叠三行情绪头图 + 吸顶三格统计卡 + 7 天贴纸条 + 流体心情罗盘不压暗面板**，位于卡包展柜上方 | 首页**第一层唯一焦点必须是「今日卡包 + 拆开看看」**；**不在首页顶部堆叠天气、MBTI、星座、连续天数、统计面板** | **需负责人拍板**：选项 A「严格按 V1.0 收敛首页，将情绪罗盘/7天足迹下沉至次级区或个人页月历」；选项 B「保留紧凑可折叠情绪头图，但去掉统计/天气堆叠，首屏直接看见今日卡包」 |
| **C3** | **底部一级 Tab 数量** | 3 个 Tab（`今日 / 卡册 / 我的`）+ 右端独立圆形主按钮（回首页顶开罗盘面板），`tasks.tsx` 在 Tab 外 | **4 个一级 Tab**：`首页 Home / 任务 Tasks / 卡册 Album / 我的 Profile` | **需负责人拍板**：采用 4 Tab（将 `tasks` 迁入 `(tabs)/tasks.tsx`），并决定是否保留右侧快捷圆钮 |
| **C4** | **任务系统与拼图来源** | 存在两套独立任务：`TaskRepository`（4 条固定日常小事 → 给拼图碎片）与 `CollectionRepository`（抽出的卡片奇遇） | **禁止两套互不相关的大型任务系统**；拼图碎片来自卡片任务完成/收藏，每日小事最多 3–4 条且默认可关闭 | **建议采用 V1.0**：统一任务页以「当前卡片奇遇」为主，每日轻小事作为可折叠/可关闭补充，两者均可轻点亮拼图 |
| **C5** | **XP/等级与命运 3 选 1** | 成就馆已完整实现 XP、等级、边框装扮、命运 3 选 1 盲盒奖励 | 将复杂 XP/等级列为 P2 暂缓（若保留仅作个人展示、不阻断内容），不引入重度游戏化 | **建议最小改动保留代码但降权展示**：隐藏首页的「命运 3 选 1」第二横幅，将成就馆保留在「我的」次级入口，绝不阻断任何内容 |
| **C6** | **50 张精选卡的 L3 数量与原画缺口** | 50 张在 816 CSV 中为 **33 L1 + 16 L2 + 1 L3 (`LP-0348`)**，且当前 50 张均无正式生成的分层原画 | 要求先接入 50 张精选卡数据与 manifest，再分批替换正式资产，并建议少量 L3 门面卡 | 先用现有本地高清占位/已完成的 `LP-0288` 联调 manifest 加载管线，并确认是否把已做好 3D 模型的 `LP-0288` 纳入或补选 3~5 张 L3 门面卡 |

---

## 8. 不建议重写的稳定资产模块（保留复用）

以下模块经过前期反复打磨且结构清晰，V1.0 升级中应**保留底层、仅做必要加固或外层收敛**：
1. `mobile/src/utils/mobilePackStageHtml.ts` + `HoloPackTearStage.tsx`：跨端自包含物理撕包微舞台（零外部 CDN 依赖，Web/Native 共用）。
2. `mobile/src/core/tcgHoloRenderer.ts` 与 `managment/src/core/tcgHoloRenderer.ts`：已验证可用的 WebGL 2.5D 全息卡面着色器引擎（只需同步 `midground` 支持 + 补充 `webglcontextlost` 与渲染分级参数）。
3. `mobile/src/components/mood/ArcMoodDial.tsx` + `MinimalMoodFace.tsx` + `ScrimlessSheet.tsx`：独具品牌辨识度的流体情绪罗盘与不压暗面板（按确认后的信息架构调整入口位置即可，不推倒重写）。
4. `mobile/src/services/MicroSoundService.ts`：零资源开销的 Web Audio 合成反馈音效。
5. `managment/` 双工作区（`CardLibraryView`、`AssetWorkbenchView`、`CardShowcaseOverlay`、`ParticleMorphCanvas`、`FigureDioramaViewport`）：管理端核心生产与预览链路稳定，仅需补充标准 `manifest.json` 导出与 V1 50 卡筛选/发布状态管理。

---

## 9. 可运行命令与设备测试矩阵

### 9.1 当前验证过的本地运行命令（Windows PowerShell）

```powershell
# 1. 移动端 TypeScript 类型校验（已验证通过，exit 0）
Set-Location d:\myProject\抽卡项目\mobile; node node_modules/typescript/bin/tsc --noEmit

# 2. 移动端 Web 预览启动（Expo Web）
Set-Location d:\myProject\抽卡项目\mobile; node node_modules/expo/bin/cli start --web

# 3. 管理端 TypeScript + Vite 构建校验
Set-Location d:\myProject\抽卡项目\managment; node node_modules/typescript/bin/tsc --noEmit; node node_modules/vite/bin/vite.js build

# 4. 管理端前后端联调启动
Set-Location d:\myProject\抽卡项目\managment; node node_modules/tsx/dist/cli.mjs server/index.ts
```

> 注：当前主机 PowerShell 执行策略禁止直接运行 `npm`/`npx` 脚本，请统一使用 `node node_modules/...` 或在已放开执行策略的终端中运行。

### 9.2 推荐阶段设备测试矩阵（供 Phase 5 / Step 7 使用）

| 测试层级 | 目标环境 | 重点验证项 |
| :--- | :--- | :--- |
| **Web 响应式（390×844 / 360×780 / 桌面）** | Chrome DevTools 移动模拟 + 桌面浏览器 | 首页 5 秒首屏理解、WebGL 卡片渲染与翻面、刷新后 AsyncStorage 状态恢复 |
| **iOS 真机** | iPhone（较新机型，Expo Go / Dev Client） | Safe Area、WebView 撕包跟手与触感震动、Native 卡片翻面与相册选图权限 |
| **中端 Android 真机** | Android 12+ 中端机 | 60fps 滚动流畅度、WebView 透明背景、返回键不重复写库 |
| **低端 / 降级模拟** | 低端 Android 或手动开启「低性能 / 减少动态效果」 | Low 渲染档不白屏、动效可跳过且数据照常落盘、无持续粒子闪烁 |
| **双主题 + 系统无障碍** | Light / Dark / 跟随系统 + 系统减少动态效果 | 暖纸白与柔和暗底文字对比度 ≥ 4.5:1、触控区 ≥ 44×44pt |
