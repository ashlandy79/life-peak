# LIFE PACK V1.0 阶段验收清单（Acceptance Checklist）

> **更新日期**：2026-12-17  
> **使用说明**：每完成一个 PR / 阶段后逐项勾选，并填入真实测试环境、截图或命令输出；**严禁用假数据或占位动画勾选通过**。

---

## 一、Phase 0：代码审计与规划（当前阶段）

- [x] 完成全仓库目录、依赖版本、锁文件一致性核验（`docs/V1_AUDIT_REPORT.md`）
- [x] 完成全部页面路由、渲染器、数据模型与管理台 API 盘点
- [x] 列出已实现 / 部分实现 / 未实现三列清单与 P0 高风险 Bug 清单
- [x] 明确识别并上呈 V1.0 方案与现有代码的 6 项核心冲突（C1–C6）
- [x] 输出拆分到小 PR 的最小改造执行计划（`docs/V1_PRODUCT_UPGRADE_PLAN.md`）
- [x] 生成保留原字段并补全 V1 编辑/安全字段的 50 张精选卡数据（`docs/V1_50_FEATURED_CARDS.csv`）
- [x] **【门禁】项目负责人确认冲突决策（C1–C6）并批准进入 Phase 1 编码**

---

## 一点五、Phase 1：移动端视觉与页面收敛（已完成，待真机/浏览器目视复核）

- [x] `PR-1.1` 统一 `theme/colors.ts`（暖纸白 Light 默认 + 柔和深墨蓝 Dark）、`theme/tokens.ts`（补全 elevation/motion/safeLayout）、`ThemeContext.tsx`（支持 `day | night | system` 跟随系统）
- [x] `PR-1.2` 完成 `settings.tsx`（完整设置与隐私页）、`memory/[instanceId].tsx`、`pack/[packId].tsx`、`task/complete/[instanceId].tsx`、`CardGridItem.tsx`、`AppIcon.tsx` 全量 `useTheme()` 迁移
- [x] `PR-1.3` 收敛首页三层信息层级（首屏唯一焦点今日卡包 + 当前奇遇轻卡 + 下沉拼图/最近收藏/手账轻摘要），升级为 4 个一级 Tab（`首页 / 任务 / 卡册 / 我的`）并将任务页扶正为 `(tabs)/tasks.tsx`（每日轻小事默认可折叠/关闭）
- [x] `mobile/` 全量 TypeScript 编译检查通过（`node node_modules/typescript/bin/tsc --noEmit` 退出码 `0`）

---

## 一点八、Phase 2：完整核心流与状态管理（Mock-First，已完成并通过自动化逻辑验真）

- [x] `PR-2.1` 数据模型彻底分离与幂等加固：
  - 新增独立 `types/memory.ts`、`services/MemoryRepository.ts` 与 `services/contracts.ts`，历史 `memoryText`/`memoryPhotoUri` 自动一次性幂等迁移
  - 完善 `UserCardInstance` 完整 4 态（`SEALED → ACTIVE → COMPLETED → COLLECTED`）、锁定 `cardVersion`、顺序分配 `personalSerialNumber`（「我的第 00X 张」）、首次收藏自动点亮下一块拼图碎片
  - 加固 `DrawService.commitDraw` 与 `PackRepository.recordDailyDraw` 幂等锁（并发/连点仅入库 1 条实例且仅扣 1 次次数）；新增零惩罚 `DrawService.swapPendingQuest`
- [x] `PR-2.2` 交互闭环、记忆铸卡与假状态清除：
  - 新增 `components/MemoryCastingStage.tsx`（三选一留字/放照片/先不记录 → 暖光铸卡仪式支持「跳过动画」与 `reduceMotion` → 卡背印记预览含个人编号 → 幂等收藏）
  - 重构 `utils/renderPolaroidTexture.ts`（支持照片拍立得 / 纯文字信笺 / 干净留白纸面三种真实卡背形态，移除硬编码 `/forest_bg.jpg`）
  - 重构 `app/card/[instanceId].tsx`（修复未收集卡片被伪造为 `COLLECTED` 的 P0 Bug；移除写死的假猫咪随笔文案；补全 4 态控制台、安全提示/平替展示、独立删除记忆与无惩罚换卡）
  - 升级 `app/pack/opening.tsx`（增加「点击直接拆开卡包」无障碍替代按钮与「跳过动画」路径，跳过同样幂等落盘）、`app/memory/[instanceId].tsx`、`app/(tabs)/index.tsx`、`app/(tabs)/tasks.tsx`、`app/(tabs)/profile.tsx`
- [x] `mobile/` TypeScript 全量检查通过（退出码 `0`）+ 6 组 28 项核心状态流自动化断言全通过（覆盖幂等抽卡、4 态重启恢复、无记录收藏、记忆独立增改删、版本号保护、无惩罚换卡）

---

## 一点九、Phase 3：动效重构与三档渲染降级（已完成并通过自动化验真）

- [x] `PR-3.1` 三档渲染决策与 WebGL 上下文保护：
  - 新增 `services/RenderTierService.ts` 与 `hooks/useMotionAndRender.ts`，实现 `auto / high / medium / low` 硬件能力探测、运行期 `webglcontextlost` 降级联动及系统 `prefers-reduced-motion` / 原生 `AccessibilityInfo` 实时响应
  - 升级 `core/tcgHoloRenderer.ts` 与 `components/TcgHoloCard.tsx`：Medium 档降低画布分辨率并省略宽范围双重模糊 FBO 以显著减负；Low 档与 `webglcontextlost` / 无 WebGL 环境零白屏切换至可翻面高清 `StaticCardView`（同时修复 `StaticCardView` 对合成原画与三层图的准确渲染）；移除残留 `/forest_bg.jpg`、`/link_subject.png`、`/back.png` 写死路径
- [x] `PR-3.2` 轻量 2.5D 撕包降级与全局 `Reduced Motion` 覆盖：
  - 升级 `components/HoloPackTearStage.tsx` 与 `utils/mobilePackStageHtml.ts`：Low 档或 WebView/iframe 异常时切换至零 iframe/零 WebGL 的 `LightweightPackTearStage`（支持手势划撕与单点拆包）；Medium 档压缩 DPR 与粒子数；`reduceMotion` 关闭强闪光、屏幕震动与爆裂粒子
  - 全局补齐 `CosmicParticles`、`PrismBeam`、`GroundEnergyRing`、`FlyingStarToAlbum`、`HolographicPackCard`、`pack/opening.tsx`、`card/[instanceId].tsx`、`settings.tsx` 的实时 `Reduced Motion` 与画质分档响应
- [x] `mobile/` TypeScript 全量检查通过（退出码 `0`）+ Phase 3（13/13 PASS）与 Phase 2 回归（28/28 PASS）自动化测试全部通过

---

## 一点九五、Phase 4：50 张精选卡接入、已生真图绑定与管理台 Manifest 契约（已完成并通过双端构建与自动化验真）

- [x] `PR-4.1` 50 张精选卡与 6 张已生真图落地移动端：
  - 将 `d:\lifepeak-docs\卡片图` 中与 V1 50 重叠的 6 张已完成分层真图（`LP-0108 / LP-0109 / LP-0112 / LP-0119 / LP-0238 / LP-0240`，含 L2 三层中景图 `LP-0238`）同步至 `mobile/assets/cards/v1_generated/`
  - 生成结构化 50 张精选卡模块 `mobile/src/data/featured50Cards.ts`（4 大官方 IP `蘑乐/云梦/蓝莓/水滴` 各 10 张 + 10 张无角色卡，100% 携带 `safetyNotes` 与免费/独处/室内 `alternatives`，全部磁盘图片路径通过实测校验）与 V1.0 §6.3 总清单 `docs/V1_50_MANIFEST.json`
  - 升级 `CardRepository`（主库优先加载 V1 50 并兼容历史收藏卡；新增 `getDrawableCards()` 排除 `deprecated` 下架卡同时保留历史可读性）、`DrawService`、`cardDimensions.ts` 与 `album.tsx`（升级 4 大官方 IP + 无角色 + 6 大生活类别筛选，下架卡仅对已收藏用户可见）
- [x] `PR-4.2` 管理台内容安全编辑与 V1.0 §6.3 Manifest 导出：
  - 新增 `managment/src/utils/v1Manifest.ts`，在 `CardLibraryView.tsx` 新增「导出 V1 Manifest」批量导出按钮，并升级单卡导出（`App.tsx`）与 `ExportModal.tsx` 对齐 V1.0 §6.3 `canvas (3:4)` / `layers` / `content` 契约
  - 在 `CardStudioView.tsx` 任务编辑页新增 `editorialStatus`（草稿/审核中/已发布/已下架）、`assetVersion`、`safetyNotes`、`alternatives` 与室内外/预算/社交强度编辑项
  - 升级 `managment/server/app.ts` `/api/cards/batch-import` 与前端导入器全面原生支持 `docs/V1_50_FEATURED_CARDS.csv` 字段及 `midground` 中景图层匹配
- [x] 双端编译构建全部通过：`mobile` `tsc --noEmit`（退出码 `0`）、`managment` `tsc --noEmit` + `vite build`（退出码 `0`），Phase 4（19/19 PASS）+ Phase 3（13/13 PASS）+ Phase 2（28/28 PASS）全量自动化验真通过

---

## 一点九八、Phase 5：真实浏览器 `390×844` 端到端走查与收官修复（已完成）

- [x] 拉起本地 Expo Web 服务并在真实浏览器 `390×844` 移动端竖屏完成全部 `S01–S12` 实测走查（0 未捕获 JS/Console 错误）
- [x] 发现并现场修复 4 项移动端竖屏视觉与排布缺陷，且已热重载复验全部 PASS：
  1. `HolographicPackCard.tsx`：依据视口高度自适应收紧卡包展台尺寸，首屏主按钮位于 `y=528`，距底部悬浮 Tab 栏（`y=775`）留白充足，零滚动零遮挡
  2. `pack/opening.tsx`：移除 `holoHintRow` 绝对定位并优化视口高度适配，揭晓提示文案与主按钮完全分离无重叠
  3. `HoloPackTearStage.tsx`：Low 档轻量 2.5D 撕包舞台将点击胶囊移至卡包底部，避免与顶部提示栏堆叠
  4. `lifeSealUiRenderer.ts`：为卡面任务标题/主文案/副文案新增像素宽度自动折行与省略保护（`wrapCanvasLines`），实测 `LP-0141` 长中文任务零右缘裁切
- [x] 完成最终双端 TypeScript 检查与全量 60 项核心逻辑/渲染/资产自动化断言回归通过

---

## 二、P0 核心交付验收项（V1.0 上线必达）

- [x] **首页主入口清晰**：390×844 首屏零滚动即可明确唯一主动作（主按钮位于 `y=528`，高于底栏 223px 无遮挡），无多个同质抽卡主按钮争抢焦点（*Web `390×844` 浏览器实测 PASS*）
- [x] **双主题一致覆盖**：Light（暖纸白默认）与 Dark（柔和深墨蓝炭灰）以及「跟随系统」覆盖所有 Tab 与二级页（含任务页、记忆页、设置页、弹窗），文字对比度与卡片边界清晰（*Web `390×844` 浏览器双主题实测 PASS*）
- [x] **完整主流程闭环**：`Home → Pack Opening → Reveal → Accept / 暂存 / 换一个 → Active Task → Complete → Optional Memory → 铸卡收藏 → Album → Card Detail` 全链路代码与逻辑贯通
- [x] **记录严格可选**：完成任务后选择「先不记录」依然正常完成记忆铸卡动画并正式入册；卡背呈干净纸面，无缺失提示或惩罚（*已由自动化测试与卡背渲染代码验证*）
- [x] **状态持久化与重启恢复**：在任意状态（`SEALED` / `ACTIVE` / `COMPLETED` / `COLLECTED`）关闭并重启 App 后，实例状态、个人编号与独立记忆数据完整恢复（*已通过 `reloadFromStorage()` 冷启动持久化测试验证*）
- [x] **幂等与防重复保护**：
  - [x] 撕包手势与「点击拆开」按钮同时触发不会生成两条 `DrawRecord`（`hasTornRef` + `idempotencyKey` + 并发锁已通过 4 次并发重复提交测试）
  - [x] 收藏动作重复调用不会在卡册生成重复实例（`collectInstance` 幂等，编号与拼图不重复发放）
  - [x] 记忆多次编辑更新同一条 `MemoryRecord` 而非重复新建（`MemoryRepository.upsertMemory` 单记录更新已验真）
  - [x] 返回上一页不会重复触发抽卡写入
- [x] **模型解耦与版本保护**：
  - [x] 官方卡片定义更新（`assetVersion` 递增）不覆盖用户历史已收藏实例的 `cardVersion`（*自动化测试已验真*）
  - [x] 删除个人记忆不影响官方 `CardDefinition` 与其他实例（*自动化测试已验真*）
  - [x] 下架卡片（`RETIRED` / `deprecated`）不影响已收藏用户继续查看（`getDrawableCards()` 屏蔽新抽取，`getCardById()` 与卡册继续向已收藏用户开放，*自动化测试已验真*）
- [x] **50 张精选卡接入与筛选**：50 张卡全部通过结构化数据/Manifest 读取（`featured50Cards.ts` + `docs/V1_50_MANIFEST.json`），支持按 6 大生活类别、4 位官方 IP / 无角色、状态筛选
- [x] **安全、预算与社交边界生效**：50 张精选卡 100% 携带明确 `safetyNotes` 与免费/独处/室内 `alternatives`，详情页与任务页均已呈现并支持零惩罚「换一个」
- [x] **动效降级与可跳过性**：
  - [x] 撕包提供「点击拆开」替代入口与「跳过动画」路径（跳过仍正常落盘）
  - [x] 记忆铸卡（柔和暖光仪式，总长 ~1.8s）支持「跳过动画」与 `reduceMotion`
  - [x] 三档渲染（High / Medium / Low）可用，Low 档位不加载重 WebGL、不白屏（`RenderTierService` + `TcgHoloCard` + `LightweightPackTearStage` 已实现并通过逻辑验真）
  - [x] `Reduced Motion` 关闭自动旋转、粒子、持续漂浮与强闪光（全局 Hook + 系统级无障碍监听已接通）
  - [x] WebGL 上下文丢失 (`webglcontextlost`) 可自动降级恢复不白屏（`tcgHoloRenderer` 拦截并触发 `TcgHoloCard` 高清静态卡无缝接管）
- [x] **无焦虑/无惩罚合规检查**：无连续签到惩罚、无排行榜压力、无失败扣分、无强制照片证据、无付费阻断基础闭环；收藏编号明确为个人编号（「我的第 001 张」）

---

## 三、V1.0 12 项关键验收场景逐条核验表

| 编号 | 验收场景 | 预期结果 | 测试环境 | 结果 |
| :---: | :--- | :--- | :---: | :---: |
| **S01** | 新用户首次进入首页 | 5 秒内理解主操作（今日卡包/当前奇遇 + 唯一主按钮零遮挡），无杂乱统计堆叠 | Web `390×844`（待真机复核） | [x] |
| **S02** | 拆开卡包（手势/点击/跳过/连点） | 仅创建 1 条抽卡记录与 1 个 `UserCardInstance`，幂等无重复 | Web `390×844` + 自动化测试 | [x] |
| **S03** | 接受任务后刷新/重启 App | 重启后首页、任务页与详情页仍准确显示为 `ACTIVE` 状态 | Web `390×844` `reload()` + 冷启动测试 | [x] |
| **S04** | 完成任务并选择「先不记录」 | 正常触发柔和铸卡光效并进入 `COLLECTED`（分配「我的第 016 张」），卡背干净留白 | Web `390×844` + 自动化测试 | [x] |
| **S05** | 上传/选择照片失败或取消授权 | 不阻塞完成与收藏，提示温和且允许纯文字或无记录入册 | 代码容错 + 原生降级路径核验 | [x] |
| **S06** | 低端设备 / Low 档渲染模式 | 卡包降级为 2.5D 轻动画、卡片降级为高清静态卡，零 WebGL 不白屏 | Web `390×844` Low 档实测 + 自动化测试 | [x] |
| **S07** | 切换 Dark Mode | 背景柔和暗灰蓝、卡片边缘与正文对比度清晰、无刺眼霓虹 | Web `390×844` 实测 | [x] |
| **S08** | 开启「减少动态效果」 | 关闭粒子/漂浮/强闪光/飞行动画，状态变化仍一目了然 | Web `390×844` + 自动化测试 | [x] |
| **S09** | 官方更新某卡 `assetVersion` | 已收藏历史实例仍锁定并可读取原版本资产 | 本地自动化测试 (`verify_phase2.js`) | [x] |
| **S10** | 删除某卡个人记忆 | 仅清除 `MemoryRecord`，卡片仍在卡册、官方定义不受影响 | 本地自动化测试 (`verify_phase2.js`) | [x] |
| **S11** | 用户不想社交（抽到社交卡） | 卡片展示清晰独处替代方案，或可一键「换一个」无任何惩罚 | Web `390×844` `/tasks` 换卡实测 + 自动化测试 | [x] |
| **S12** | 无法外出 / 天气不适 | 展示室内安全替代方案或允许暂存/更换，不判任务失败 | Web `390×844` + 50 卡全覆盖校验 | [x] |

---

## 四、管理台与资产契约验收

- [x] `docs/V1_50_FEATURED_CARDS.csv` 已在管理台前端解析器与后端 `/api/cards/batch-import` 完成原生字段与三层图层适配
- [x] 管理台支持编辑 `taskText`、`safetyNotes`、`alternatives`、`assetVersion` 与 `editorialStatus`（草稿/审核/发布/下架）
- [x] 管理台导出包含符合 V1.0 §6.3 结构的 `manifest.json`（同画布 3:4 坐标图层），并已生成 `docs/V1_50_MANIFEST.json`
- [x] 管理台 `tsc --noEmit` 与 `vite build` 退出码 `0`

---

## 五、P1 / P2 范围守门（确认不在 V1.0 过度蔓延）

- **P1（上线后第一轮）**：月度记忆册原型、奇遇明信片分享升级、轻量场景推荐、用户反馈收集、卡片内容 A/B、性能监控面板。
- **P2（明确暂缓）**：重型社交社区、排行榜/竞争、复杂 XP 等级阻断、大规模 3D 手办展台、AI 无限生卡、实体盲盒量产、卡片交易市场。
