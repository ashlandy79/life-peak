# LIFE PACK V1.0 最小改造执行计划（Step 2）

> **编制日期**：2026-12-17  
> **前置依据**：[V1_AUDIT_REPORT.md](file:///d:/myProject/抽卡项目/docs/V1_AUDIT_REPORT.md) & `LIFE_PACK_V1.0_产品升级与开发执行方案_反重力版.md`  
> **执行守则**：不推翻重写 `mobile/` 或 `managment/`，不擅自升级核心依赖；每个 PR/提交保持单一职责、可独立运行与回滚。**所有结构性改动需等待项目负责人确认前置冲突决策（C1–C6）后再启动实施。**

---

## 0. 执行前必须拍板的 6 项核心决策（对应审计报告 §7.2）

在进入 PR-1 编码前，请项目负责人确认以下 6 项冲突裁定：

| 冲突编号 | 决策问题 | 推荐默认方案 |
| :---: | :--- | :--- |
| **C1** | 默认视觉主题是否切回「暖纸白 Light 默认 + 柔和炭灰 Dark（含系统跟随）」？ | 推荐 **采用 V1.0（Light 默认）** |
| **C2** | 首页顶部如何处理现有「可折叠情绪头图 + 三格统计 + 7天条」与 V1.0「今日卡包唯一焦点」？ | 推荐 **选项 A**：严格收敛首页首屏为「品牌日期 → 轻文案 → 今日卡包 + 拆开看看 → 当前奇遇/轻小事 → 拼图与最近收藏」，将心情罗盘保留为可点开的轻入口，将贴纸月历保留在「我的」 |
| **C3** | 底部导航是否切换为 **4 个一级 Tab（首页 / 任务 / 卡册 / 我的）**？ | 推荐 **采用 4 Tab**（将 `tasks.tsx` 扶正为 `(tabs)/tasks.tsx`），明确页面职责不重复 |
| **C4** | 如何统一「每日小事」与「抽卡任务」两套系统？ | 推荐 **任务页以抽出的卡片奇遇为主，每日轻小事最多 3–4 条且默认可折叠/关闭**；拼图碎片主要由完成/收藏卡片奇遇获得 |
| **C5** | 现有成就馆 XP / 命运 3 选 1 如何处置？ | 推荐 **保留底层代码但降权**：移出首页冗余横幅，在「我的」作为非阻断个人成长展示 |
| **C6** | 50 张精选卡仅有 1 张 L3 且暂无正式分层图，如何衔接？ | 推荐 **先以结构化 50 卡数据 + manifest 协议跑通全流程**，已完成的 `LP-0288` 作为 L3 样板联调，后续按批次无损替换正式原画 |

---

## 1. 阶段拆解与小 PR 执行清单

### Phase 1（Step 3）：视觉基础收敛与双主题统一（不动核心抽卡状态机）

#### PR-1.1：统一 Theme Token、暖纸白 Light / 柔和 Dark 与系统跟随
- **涉及文件**：
  - `mobile/src/theme/colors.ts`
  - `mobile/src/theme/tokens.ts`
  - `mobile/src/theme/ThemeContext.tsx`
  - `mobile/src/types/user.ts`、`mobile/src/services/SettingsRepository.ts`
- **预期行为**：
  - 按 V1.0 §3.2 校准 Light（暖纸白 `#F6F3EC`、纸卡 `#FFFDF9`、深墨棕 `#1F1B18`、低饱和虹彩）与 Dark（深墨蓝炭灰 `#121622`、暖灰卡面 `#1B2130`、暖米白 `#F2EFE9`，去除纯黑高饱和霓虹感）。
  - 补全 `tokens.ts` 的 `elevation / motion / safeArea` Token；`ThemeContext` 支持 `system | day | night`，默认 `day`（按 C1 确认）。
- **风险**：部分子页存在硬编码色值导致对比度异常。
- **验收方法**：Light / Dark / 跟随系统三态切换，主要页面文字与背景对比度检查 ≥ 4.5:1，`tsc --noEmit` 退出码 0。

#### PR-1.2：补全遗留页面的主题接入与空壳页治理
- **涉及文件**：
  - `mobile/src/app/settings.tsx`（接入真实设置项：主题模式、减少动态效果、渲染画质档位、震动、音效、隐私说明、数据导出/清理）
  - `mobile/src/app/memory/[instanceId].tsx`（切换 `useTheme()`）
  - `mobile/src/app/pack/[packId].tsx`、`mobile/src/components/AppIcon.tsx`、`mobile/src/components/CardGridItem.tsx`
- **预期行为**：消灭所有硬编码 `colors` 静态导入与空壳占位页；所有可点击控件保证触控区 ≥ 44×44pt。
- **风险**：低（纯 UI 与配置接入）。
- **验收方法**：逐页切换 Light/Dark 截图核查无白字白底/黑字黑底问题。

#### PR-1.3：首页信息层级收敛与 4 Tab 导航职责重构
- **涉及文件**：
  - `mobile/src/app/(tabs)/_layout.tsx`、`mobile/src/components/BottomTabBar.tsx`
  - `mobile/src/app/(tabs)/index.tsx`
  - `mobile/src/app/(tabs)/tasks.tsx`（由原 `mobile/src/app/tasks.tsx` 迁入并接入 `useTheme()`，保留 `/tasks` 兼容重定向）
- **预期行为**：
  - 首页 390×844 首屏唯一一级焦点为「今日卡包 + 拆开看看」（已有未处理卡时主入口变为「继续这次奇遇」，不再出现第二个抽卡主按钮）；第二层展示当前卡片任务（含「接受 / 稍后 / 换一个」轻操作）；第三层展示轻量拼图与最近收藏。
  - 4 个一级 Tab 职责清晰：**首页**（今日开包与当前焦点）、**任务**（当前奇遇详情 + 可选折叠轻小事）、**卡册**（收藏与回看）、**我的**（五周手账月历、成长展示、设置入口）。
- **风险**：需要与 C2/C3 决策保持一致，避免丢失用户喜爱的流体心情罗盘入口（可在首页轻入口或「我的」保留触发）。
- **验收方法**：390×844 与 360×780 视口下 5 秒内可清晰识别主操作，无重复主按钮与 Tab 遮挡。

---

### Phase 2（Step 4）：数据契约解耦与完整核心闭环验证（Mock 优先）

#### PR-2.1：数据模型拆分（`CardDefinition` / `UserCardInstance` / `MemoryRecord`）与 Repository 接口抽象
- **涉及文件**：
  - `mobile/src/types/card.ts`、`mobile/src/types/memory.ts`（新建）
  - `mobile/src/services/MemoryRepository.ts`（新建：独立 `AsyncStorage` 持久化，支持创建/编辑/删除/导出，不影响官方卡片定义）
  - `mobile/src/services/CollectionRepository.ts`、`mobile/src/services/DrawService.ts`、`mobile/src/services/PackRepository.ts`
  - `mobile/src/services/contracts.ts`（新建：统一定义对齐 V1.0 第八章的 Repository Interface）
- **预期行为**：
  - `UserCardInstance` 严格固化 `cardVersion`、`status: SEALED | ACTIVE | COMPLETED | COLLECTED`、`drawnAt / acceptedAt / completedAt / collectedAt`、`personalSerialNumber`（个人编号，如「我的第 001 张」）。
  - `MemoryRecord` 独立存储，`memoryStatus` 独立派生为 `NONE | TEXT | PHOTO | TEXT_AND_PHOTO`。
  - **幂等保护**：`DrawService.commitDraw(packId, instance, idempotencyKey)` 与 `CollectionRepository.addInstance` / `collectInstance` 均按 `idempotencyKey` / `instanceId` 去重，重复点击、页面返回不会重复写库或重复扣次数。
  - 新增「换一个合适任务」安全替换能力（不扣分、不判失败）与「暂存/稍后再做」状态保留。
- **风险**：已有本地 `AsyncStorage` 旧数据结构迁移需向后兼容（读旧字段 `instance.memoryText` 时自动平滑迁移到 `MemoryRepository`）。
- **验收方法**：编写并运行纯 Node/TS 状态机与幂等验证脚本（覆盖重复抽卡、无记忆收藏、删除记忆不影响卡片、重启恢复 100% 通过）。

#### PR-2.2：修复卡片详情假状态 & 打通「拆包 → 接受 → 完成 → 可选记忆 → 铸卡收藏 → 卡册」全闭环
- **涉及文件**：
  - `mobile/src/app/card/[instanceId].tsx`
  - `mobile/src/app/memory/[instanceId].tsx`
  - `mobile/src/app/pack/opening.tsx`
  - `mobile/src/components/UnsealRecordModal.tsx`
  - `mobile/src/components/MemoryCastingStage.tsx`（新建：500–900ms 暖光/纸屑汇入 + 翻背展示，支持跳过与 Reduced Motion）
- **预期行为**：
  - **清除所有虚假状态**：未收集卡从卡册进入时以只读预览态展示（不伪造 `COLLECTED`），无记忆时卡背保持干净留白（绝不显示写死的假猫文案或缺失羞辱提示）。
  - 完成任务点击「我完成啦」→ 轻确认 → 提供「留一句话 / 放一张照片 / 先不记录」三选一 → **照片选择失败或直接跳过均不影响进入铸卡与正式收藏**。
  - 卡背清晰标注个人编号（「我的第 001 张」），绝不暗示全球唯一。
  - 支持随时返回编辑或删除单条个人记忆。
- **风险**：原生端相册选图若未安装 `expo-image-picker`，需先确认是否引入（遵循执行声明第 4 条，先用 Web `<input type="file">` + 原生容错降级占位提示，单独请示是否安装 `expo-image-picker`）。
- **验收方法**：跑通全部 12 项关键验收场景（见 `V1_ACCEPTANCE_CHECKLIST.md`）。

---

### Phase 3（Step 5）：动效稳定性、三档渲染分级与资源释放

#### PR-3.1：清理冗余渲染器 & 修复 Web/Native 资源路径硬编码
- **涉及文件**：
  - 清理或归档未被引用的 `mobile/src/components/ThreePackStage.tsx`（避免两套卡包实现并存误导维护）
  - `mobile/src/components/TcgHoloCard.tsx`、`mobile/src/components/PearlBlueFoilCard.tsx`、`mobile/src/components/StaticCardView.tsx`、`mobile/src/utils/renderPolaroidTexture.ts`
- **预期行为**：
  - 消除全部硬编码 `'/forest_bg.jpg'` / `'/link_subject.png'` / `'/back.png'`，统一使用本地 `require(...)` 或经 `manifest` 解析的安全资源 URL，附加载占位与失败重试。
  - 清除 `PearlBlueFoilCard` 中写死的 3 条假标签（`出门4星/社交2星/荒谬5星`），并为其补齐 180° 翻转查看卡背记忆的能力（让原生端与低端降级态也能完整查看卡背）。
- **风险**：Native 端翻转动画需兼顾 Reanimated 4 兼容性。
- **验收方法**：Web 与 Native 降级模式均无裂图，均可正常翻转查看卡背。

#### PR-3.2：WebGL 稳定性加固 + 三档渲染分级（High / Medium / Low）+ Reduced Motion + 跳过路径
- **涉及文件**：
  - `mobile/src/core/tcgHoloRenderer.ts`（同步 `managment` 版 `midground` 支持、新增 `webglcontextlost` / `webglcontextrestored` 监听与自动降级回调、新增 `renderQuality: 'high' | 'medium' | 'low'` 与 `reduceMotion` 参数，Medium/Low 限制 DPR、关闭或降低 Bloom 采样）
  - `mobile/src/app/pack/opening.tsx`、`mobile/src/components/HoloPackTearStage.tsx`（增加「点击拆开」常驻替代按钮、「跳过动画」按钮且跳过仍保证幂等写入、Low/Reduced Motion 直接走轻量 2.5D 过渡）
  - `mobile/src/services/SettingsRepository.ts`（持久化画质档位 `auto | high | medium | low`）
- **预期行为**：WebGL 上下文丢失时优雅回退至高清静态 2.5D 卡面不白屏；所有核心动效均有正常 / Reduced Motion / Low / 跳过 4 种安全路径；页面卸载完整释放纹理与 GL 缓冲区。
- **风险**：修改 1843 行着色器文件时严禁破坏现有已验证的折射/扫光/封印视觉参数。
- **验收方法**：DevTools 手动触发 `WEBGL_lose_context` 验证无白屏；切换 Low / Reduced Motion 完整走通开包→铸卡→翻背。

---

### Phase 4（Step 6）：接入 50 张 V1 精选卡与标准 Manifest 资产契约

#### PR-4.1：标准 Manifest 协议与 50 张精选卡数据加载
- **涉及文件**：
  - `docs/V1_50_FEATURED_CARDS.csv`（随本阶段交付，保留 26 原字段 + 补充 V1 编辑/安全/替代字段）
  - `mobile/src/data/featured50Cards.ts`（由脚本从 `docs/V1_50_FEATURED_CARDS.csv` 自动生成结构化数据，不手写漂移）
  - `mobile/src/services/AssetManifestLoader.ts`（新建：按 V1.0 §6.3 manifest 契约加载 `thumbnail → preview → layers`，按需懒加载大图与 3D，原画与 `render.json` 分离缓存，支持版本隔离不覆盖历史用户实例）
  - `mobile/src/services/CardRepository.ts`、`mobile/src/app/(tabs)/album.tsx`
- **预期行为**：
  - 卡册支持 50 张精选卡完整读取，并按生活类别、角色（4 IP + 无角色）、状态、收藏时间筛选；每张带安全/预算/社交边界的卡自动展示安全提示与零成本/独处替代方案。
  - 资产按需加载，附占位与失败重试；下架或升级卡片版本不影响历史已收藏实例查看原版。
- **风险**：50 张卡的正式分层原画尚未全部生产完毕，初期需用清晰标注的风格化默认底图/占位策略承接，待原画产出后按 `manifest` 无代码改动热替换。
- **验收方法**：50 张卡全部可检视、筛选、抽中并完整走通闭环，安全提示与替代方案准确显示。

#### PR-4.2：管理台标准 Manifest 导出与 V1 50 卡筛选/发布治理
- **涉及文件**：
  - `managment/src/core/lifepackTypes.ts`、`managment/server/app.ts`
  - `managment/src/components/ExportModal.tsx`（增加标准 V1.0 §6.3 `manifest.json` 导出格式）
  - `managment/src/components/views/CardLibraryView.tsx`（支持 `featuredV1` 筛选、`editorialStatus: DRAFT | REVIEW | APPROVED | PUBLISHED | RETIRED` 审核发布/下架操作、`taskText / safetyNotes / alternatives` 编辑）
- **预期行为**：50 张首发卡可在管理台导入、筛选、预览、审核发布与安全下架；导出 ZIP 包含规范 `manifest.json` 与同画布坐标图层。
- **风险**：兼容现有 `db.json` 9 张卡片记录（新字段均设安全默认值）。
- **验收方法**：管理台 `tsc && vite build` 通过，导入 `docs/V1_50_FEATURED_CARDS.csv` 并导出单卡 Manifest 验证字段完整。

---

### Phase 5（Step 7 & 8）：埋点隐私、真机性能测试与 V1.0 交付报告

#### PR-5.1：最小指标埋点抽象与隐私管理补全
- **涉及文件**：
  - `mobile/src/services/AnalyticsService.ts`（新建：本地结构化事件记录 + 未来后端上报适配，覆盖 V1.0 §7.6 全部 10 项核心指标，严禁采集私人记忆明文与不必要定位）
  - `mobile/src/app/settings.tsx`（补齐照片权限用途说明、个人记忆 JSON 导出、单条/全量记忆删除与隐私承诺说明）
- **预期行为**：隐私声明清晰透明；所有核心漏斗事件可在本地调试面板查验，不上传私人照片/文字。
- **验收方法**：触发开包/接受/完成/跳过/收藏/翻背/动画跳过，均生成对应事件记录且不含用户隐私正文。

#### Step 7–8：多设备验证与交付报告
- 按审计报告 §9.2 设备测试矩阵完成 iPhone、中端 Android、低端/模拟降级、Reduced Motion 及 Web 390×844 / 360×780 实测，输出最终 `docs/V1_DELIVERY_REPORT.md`。

---

## 2. 依赖兼容性升级建议（单列，不擅自执行）

当前锁文件完全一致且编译通过，建议保持现状直至 V1.0 闭环稳定。仅标注以下 2 项待评估项供负责人决策：
1. **原生相册选图**：当前 `mobile/package.json` **未安装 `expo-image-picker`**。若要在 iOS/Android 真机实现真实的卡背现场拍照/选图功能，需在 Phase 2 批准安装与 Expo 58 匹配的 `expo-image-picker`；在此之前 Web 端可用原生文件选择器，原生端提供优雅降级提示。
2. **README 版本同步**：`README.md` 仍写 `Expo SDK 52`，建议在 PR-1.1 同步修正文档为真实版本（Expo 58 / RN 0.88 / React 19），避免后续协作者环境配置踩坑。
