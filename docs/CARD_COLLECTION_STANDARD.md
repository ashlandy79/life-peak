# LIFE PACK 卡片文案与素材标准采集规范 (v1.0)

本规范同时服务于：
1. **网上收集/原创文案与生活事件**（小红书、豆瓣、即刻、微博等）；
2. **现成 AI 工具批量出图**（Midjourney / Nano Banana / Flux / 即梦 等）；
3. **自动拆层 + 一键批量导入 `managment` 制作台**（见 `docs/card_collection_template.csv` 与 `managment/scripts/batch_split_and_import.mjs`）。

---

## 一、六大主分类收集方向（对齐卡面左上角徽章）

| `category` 代码 | 中文标签 | 建议收集的生活事件方向 |
| :--- | :--- | :--- |
| `food` | 食物 | 味蕾微冒险、便利店丑饮料盲盒、深夜碳水赦免、童年零食、奇葩混搭 |
| `travel` | 出行 | 无目的散步、公交多坐一站、抬头看云/建筑、城市微观察、转角随机拐弯 |
| `social` | 社交 | 社恐友好的微善意、夸路人/宠物、给久未联系的人发表情包、匿名留纸条 |
| `night` | 夜间 | 深夜独处、关灯听歌、失眠安抚、窗外灯火观察、睡前清空大脑 |
| `self` | 自我 | 合法摆烂、整理一个小抽屉、给未来的自己写一句话、微涂鸦、感官唤醒 |
| `emotion` | 情绪 | 坏情绪回收、荒诞宣泄、微小自我庆祝、委屈补偿、5 分钟强制暂停 |

---

## 二、稀有度分级建议

| `tier` 代码 | 视觉框与光效 | 适用内容定位 |
| :--- | :--- | :--- |
| `common` | 银灰框 · 微弱阳光 | 高频、零门槛、5~10 分钟随手可做的日常微奇遇 |
| `advanced` | 流金框 · 暖金丁达尔 | 稍具仪式感、需要小小出发或微小投入的质感体验 |
| `rare` | 珍珠蓝框 · 全息虹彩 | 强情绪击中、高记忆点、极易触发分享欲的高光奇遇 |

---

## 三、单卡标准采集文本模板（Markdown）

```markdown
=== 卡片档案 ===
[cardCode] LP-0101
[category] food | travel | social | night | self | emotion
[tier] common | advanced | rare
[title] （2~6字，有画面感，如：丑饮料判官）
[taskMainText] （12~24字，支持用 \n 换一行，印在卡片正面）
[taskSubText] （8~20字，网感补刀 / 反鸡汤 / 情绪接住）
[fallbackPlan] （15字内，实在懒得动时的极简平替方案）
[steps] （用 | 分隔的 2~3 步具体动作）
[quote] （卡背金句，解封后印在背面）
[recordPrompt] （解封弹窗里的专属灵魂一问）
[tags] （最多3个，格式：标签名:星级，逗号分隔，如：出门:2,食物:5,荒谬:4）

--- 场景与画像匹配 ---
[pressureFit] low(低电量安抚) | numb(麻木破局) | high(精力整活)（逗号分隔）
[mobility] still(躺平不动) | nearby(下楼转转15min) | explore(出门撒野30min+)
[weather] sunny,rainy,cloudy,snowy,windy,any
[timeSlots] morning,afternoon,evening,late_night,any
[moodTags] happy,tired,anxious,bored,curious,calm,any
[mbtiAffinity] I,E,P,J 或具体型号（如 INFP,ENFP）
[estimatedMinutes] 10
[requiresPurchase] false
[requiresStrangerInteraction] false
[resonanceHook] （抽中时针对当前处境弹出的“被看穿”共鸣短评）

--- AI 批量生图规范（3:4 竖版，1080x1440） ---
[subjectDesc] （中上 25%~68% 安全区、轮廓清晰的主体物/角色）
[backgroundDesc] （完整场景底板，底部 30% 柔和微暗便于承载文字）
[lightingPalette] （色调与光影氛围）
[sourceImage] （可选，本地原图相对路径或文件名，如 raw/LP-0101.png）
```

---

## 四、AI 生图通用 Prompt 组合公式（保证批量画风统一 + 易于自动拆层）

在使用现成 AI 生图工具（Midjourney / Nano Banana / Flux / 即梦等）批量出图时，直接把表里的三列拼进以下模板：

```text
[画面主体]: {subjectDesc}, centered in upper-middle frame (25%-68% vertical zone), crisp silhouette, clean edges separated from background, no text, no watermark.
[背景环境]: {backgroundDesc}, soft depth-of-field bokeh, subtly darker clean lower third for typography safe area.
[光影画风]: {lightingPalette}, designer collectible vinyl art toy / editorial illustration aesthetic, rich tactile lighting, high detail, 3:4 vertical portrait aspect ratio --ar 3:4
```

> **拆层友好守则**：
> 1. 严禁在图里生成文字、边框、UI 图标（这些全部由 `managment` 自动渲染）。
> 2. 主体不要紧贴画布四边，四周留出至少 `10%` 呼吸空间，方便 2.5D 悬浮破框。
> 3. 尽量避免大面积半透明浓烟缠绕主体边缘，能让自动拆层边缘极其干净。

---

## 五、批量拆层与导入 `managment` 使用流程

1. 复制并填写 [card_collection_template.csv](./card_collection_template.csv)（可直接用 Excel / WPS / Numbers 打开编辑）。
2. 把 AI 批量生成的原图放到同一目录（如 `batch_01/raw/`），按卡号命名：`LP-0101.png`、`LP-0102.png`……
3. 运行自动拆层 + 批量导入工具（详见 `managment/scripts/batch_split_and_import.mjs`）：
   - **模式 A（一键本地自动拆层并导入）**：自动将每张原图缩放至 `1080×1440`，分离 `background.png`（自动填补主体空洞）+ `subject.png`（透明前景）+ `structure.png`（HDR 轮廓发光线），并通过接口或直写导入 `managment`。
   - **模式 B（已在外部拆好 `bg.png` + `subject.png` / 用 `sz-split-image` 精拆）**：直接把目录扔给导入工具，零手工录入直接进卡片资产库。
   - **模式 C（管理后台网页端直接拖拽 CSV/JSON 批量导入）**：打开 `managment` →「卡片资产库」→ 点击右上角「批量导入」，上传填好的 CSV 或 JSON 即可一键建卡。
