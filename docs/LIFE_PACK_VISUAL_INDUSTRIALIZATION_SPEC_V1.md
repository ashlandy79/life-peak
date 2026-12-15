# 《LIFE PACK 原画视觉工业化规范 V1.0》

> **适用范围**：指导 LIFE PACK 816 张全量卡片（L1 普通 409 / L2 高级 270 / L3 稀有 137）的视觉桥接、AI 视觉导演结构化输出、创意去重、标杆验收与本地工程化拆层生产。
> **工程复用基线**：严格复用现有 `mobile/`（Expo SDK 52 / RN）、`managment/`（Vite + React 19 + Express + `db.json`）、`tcgHoloRenderer.ts`（WebGL 2.5D 全息引擎）、`figureDioramaRenderer.ts`（Three.js 3D 展台）及 `sz-split-image`（Python 本地无损拆层管线），**不引入不必要的重型基础设施**。
> **版本**：V1.0（可执行工程定稿） · **日期**：2026-12-11

---

# 一、四大 IP 跨 L1 / L2 / L3 统一视觉桥接规范

## 1.1 跨画风全局不变铁律（确保三档属于“同一个品牌宇宙”）

无论画面处于 **L1 手绘绘本（2D）**、**L2 电影厚涂（2.5D）** 还是 **L3 潮玩盲盒（3D）**，以下 5 项全局几何与设计语法 **100% 锁定不变**：

1. **头身与剪影比例**：严格锁定 **3.5 头身圆润体块**（头部含帽占全身视觉高度约 `46%–52%`，手部一律采用圆润简化娃娃手型，禁止拉长成 5~7 头身二次元比例或写实五指）。
2. **第一轮廓优先级（Silhouette First）**：缩至手机卡册 `96×128px` 缩略图时，仅凭剪影即可 0.3 秒区分四只——**蘑乐=波点圆顶蘑菇盖、云梦=蓬松云朵+顶月+双麻花辫、蓝莓=深蓝果霜扁圆帽+齐刘海、水滴=半透明伞状水母帽+垂水滴**。
3. **随身透明包与标志小件**：四只各有一枚“内置微缩世界”的透明随身件（糖果包 / 星珠云朵包 / 蓝莓链条圆包 / 苔藓纸船玻璃瓶），属于世界观核心符号，在 L1 绘本中简化为水彩通透留白表现、在 L2 厚涂中加折射光晕、在 L3 3D 中做物理透明亚克力/玻璃。
4. **品牌统一“呼吸色板”与边缘克制**：三档共享相同的角色主色 HEX 锚点与**柔和哑光肤色（禁止油腻高光与尖锐黑粗描边）**；通过 **统一卡片模板边框体系（`frame-silver` / `frame-gold` / `frame-pearl-blue`）+ 统一手写/衬线排版** 完成品牌视觉收口。
5. **面部神态性格锁**：禁止把四只画成同一张“千篇一律盲盒微笑脸”——四只的眼睑开合度与嘴角弧度为不可变性格标签。

## 1.2 四大 IP 不可变锚点 × 允许艺术变化对照表

| IP 角色 | 不可变身份锚点（L1/L2/L3 全档刚性锁死） | 允许随画风/剧情变化的表达空间 | 三档画风具体转译规则（L1 → L2 → L3） |
| :--- | :--- | :--- | :--- |
| **蘑乐 Molo**<br>`ESFP`<br>`#38BDF8` `#FDE68A` | • **帽**：超大天蓝白波点整顶蘑菇盖 + 顶部小菌柄 + 果冻感帽檐<br>• **发**：燕麦棕蓬松微卷短发<br>• **面**：半睁眼困倦又满足的微醺笑、粉腮红<br>• **衣/包**：天蓝针织 + 奶油黄背带裤 + 斜挎**透明糖果包**（可见彩糖）+ 星星耳环 | • 允许根据情境加临时外搭（如围裙、熊猫马甲、围巾），但不可遮挡蘑菇盖与斜挎糖果包<br>• 表情可在“困倦满足 / 偷笑 / 惊奇张嘴”间微调，禁止变成精明清醒大笑 | • **L1 绘本**：暖彩铅柔边 + 水粉叠色，波点帽带手绘纸纹，糖果包以半透留白水彩画彩糖<br>• **L2 电影厚涂**：暖调空气光透射果冻帽檐，毛衣出现细腻编织光影，糖果包折射彩光<br>• **L3 3D 盲盒**：哑光搪胶 + 半透明果冻边 + 立体坑条针织/灯芯绒 + 实体亚克力糖果包 |
| **云梦 Yunmeng**<br>`INFP`<br>`#C4B5FD` `#FFFFFF` `#FDE68A` | • **帽**：超大蓬松白云帽 + 顶部金色弯月 + 帽檐垂坠小星星 + 虹彩果冻边<br>• **发**：银白淡紫长发**双麻花辫**（绝不可改单辫或短发）<br>• **面**：紫色大眼、温柔梦感浅笑<br>• **衣/包**：奶油针织 + 淡紫层叠星光纱裙 + 斜挎**透明云朵包**（内有发光星星） | • 允许随梦境/夜晚切换灯光色偏（月光银/暖灯金/晚霞粉），但云帽必须保持纯白蓬松感（不可变灰雨云）<br>• 允许闭眼听歌、轻微惊讶或落泪微笑 | • **L1 绘本**：棉花糖质感轻盈干画法水粉云帽，淡紫水彩晕染双辫，星点作淡金手绘点缀<br>• **L2 电影厚涂**：丁达尔柔光穿透云帽边缘形成虹彩光晕，星光纱裙呈现半透明空气层<br>• **L3 3D 盲盒**：体积化植绒/云体建模 + 虹彩透明果冻边 + 金属弯月 + 内部自发光星星包 |
| **蓝莓 Lanmei**<br>`INTJ`<br>`#1E3A8A` `#312E81` `#F5F0E6` | • **帽**：超大深蓝蓝莓帽 + 顶部**星形果脐** + 亮面帽檐（绝不可变浅蓝或茄子形）<br>• **发**：深棕**齐刘海短发**<br>• **面**：眉眼微下压的**冷脸/克制神态**、小嘴微抿（绝不可傻甜笑）<br>• **衣/包**：深藏青露肩粗针织 + 米白工装短裤 + **金属链条透明圆包**（内装蓝莓/珍珠） | • 允许切换手持道具与冷幽默反差姿态（抱臂、斜睨、举徽章、审视）<br>• 允许微挑眉或极其克制的 5% 嘴角上扬，守住高冷边界感 | • **L1 绘本**：深靛蓝粉彩肌理模拟果霜，笔触利落克制，链条圆包用细金线条勾勒<br>• **L2 电影厚涂**：冷暖戏剧光凸显蓝莓果霜哑光与帽檐亮面反差，金属链条拉出锐利高光<br>• **L3 3D 盲盒**：果霜哑光 + 烤漆亮面双材质蓝莓帽 + 独立星形果脐 + 实体金属链条球形包 |
| **水滴 Shuidi**<br>`ISFP`<br>`#94A3B8` `#BAE6FD` `#86EFAC` | • **帽**：超大**半透明水母帽**（伞盖通透 + 帽檐垂晶莹水滴，绝不可变不透明实心帽）<br>• **发**：银灰蓝顺直短波波头<br>• **面**：半睁眼安静清冷微忧郁、嘴角平直<br>• **衣/包**：浅蓝粗针织叠穿半透明果冻马甲 + 透明雨靴 + 斜挎**苔藓纸船玻璃瓶** | • 允许在雨天/霓虹/红毯等环境下改变水母帽的折射环境色（如染上红毯金光或街灯霓虹）<br>• 情绪可在“发呆 / 专注收藏 / 轻微松弛”间过渡，禁止夸张爆笑 | • **L1 绘本**：透明水彩叠涂表现水母伞盖透光感，玻璃瓶内以清脆嫩绿点画苔藓与小白纸船<br>• **L2 电影厚涂**：强逆光穿过水母帽产生清冷焦散光斑（Caustics），水滴挂珠带微距高光<br>• **L3 3D 盲盒**：高折射透明果冻材质水母帽与马甲 + 物理透明玻璃瓶独立微缩苔藓纸船组 |

## 1.3 防止跨画风走样的「角色对照基准母图」制作规范

为避免每张卡临场发挥导致变形，在正式生产前必须产出 **4 组 × 3 档 = 12 张官方角色对照母图** 存入 `managment/public/refs/bridge/`：
- **命名规范**：`bridge_<characterId>_L1.png` / `bridge_<characterId>_L2.png` / `bridge_<characterId>_L3.png`（例如 `bridge_lanmei_L1.png`）。
- **固定测试规格**：12 张对照图全部使用**同一个中性站姿（正面微 3/4 站立 + 轻持各自透明包）+ 同一纯中性暖灰背景 `#EAE6DF`**，确保评审时排成 `4行 × 3列` 网格后，能一眼锁定：
  1. 横向对比（同一 IP 的 L1/L2/L3）：头身比误差 `≤ 5%`、帽宽/肩宽比一致、眼神与神态性格一致；
  2. 纵向对比（同一等级的 4 位 IP）：笔触颗粒度、光影饱和度、边缘清晰度完全处于同一工艺标准。
- **工程挂载规则**：后续生 L1 卡时挂载 `bridge_<id>_L1.png`；生 L2 卡挂载 `bridge_<id>_L2.png`；生 L3 卡挂载现有的 `3D 三视图`（即 `bridge_<id>_L3.png` 对应母版）——**彻底解决“拿 3D 三视图强行生 2D 绘本导致塑料感残留”的顽疾**。

---

# 二、AI 视觉导演 JSON Schema（与现有 `lifepackTypes.ts` 无缝对接）

本 Schema 直接作为 `CardDefinition.productionSpec.directorPlan` 扩展字段写入 `managment/data/db.json`（与现有 `CardProductionSpec` 兼容，零破坏性改造）。

## 2.1 字段权限矩阵（程序锁定 vs 大模型生成 vs 人工审核）

| 控制权级别 | 字段清单 | 原因与工程执行方式 |
| :--- | :--- | :--- |
| **程序强锁定 (`LOCKED`)**<br>大模型只读，严禁改写 | `cardCode`, `tierLevel`, `artStyleTier`, `layerCount`, `characterId`, `secondaryCharacterIds`, `promptVersion`, `creativeFingerprint.forbiddenRecentTags` | 保证卡号、等级配额、拆层数量与角色绑定 100% 符合 `db.json` 与业务规则，防止 LLM 幻觉篡改 |
| **大模型导演生成 (`AI_GEN`)**<br>由强推理模型按 Schema 严格输出 JSON | `cardType`, `coreEmotion`, `visualMetaphor`, `heroProp`, `composition`, `lightingFamily`, `splitLayerHint`, `shaderHighlightTarget`, `negativeConstraints`, `creativeFingerprint` | 将平淡任务文案升维为具象视觉隐喻、差异化镜头、光影方案与可拆层指令 |
| **人工审核门禁 (`HUMAN_GATE`)**<br>首批 12 张全审；批量期 15 秒快审 | `reviewStatus`, `visualMetaphor`（创意过关性）, `characterIdentityPass`, `layerSplitCleanPass` | 防止批量化滑回“安全平庸”或出现角色走样与抠图穿帮 |

## 2.2 严格 JSON Schema 定义（JSON Schema Draft 2020-12）

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://lifepack.studio/schemas/visual-director-plan.v1.json",
  "title": "LifePackVisualDirectorPlan",
  "type": "object",
  "additionalProperties": false,
  "required": [
    "cardCode",
    "cardType",
    "tierLevel",
    "artStyleTier",
    "characterId",
    "coreEmotion",
    "visualMetaphor",
    "heroProp",
    "composition",
    "lightingFamily",
    "layerCount",
    "splitLayerHint",
    "shaderHighlightTarget",
    "negativeConstraints",
    "creativeFingerprint",
    "promptVersion"
  ],
  "properties": {
    "cardCode": {
      "type": "string",
      "pattern": "^LP-\\d{4}$",
      "description": "[LOCKED] 卡片唯一编号"
    },
    "cardType": {
      "type": "string",
      "enum": ["character_story", "relic_still_life", "scene_poster", "dual_character"],
      "description": "[AI_GEN / 受分级约束] L3仅允许 character_story 或 dual_character"
    },
    "tierLevel": {
      "type": "string",
      "enum": ["L1", "L2", "L3"],
      "description": "[LOCKED] L1=common, L2=advanced, L3=rare"
    },
    "artStyleTier": {
      "type": "string",
      "enum": ["L1_storybook_2d", "L2_cinematic_25d", "L3_blindbox_3d"],
      "description": "[LOCKED] 与 tierLevel 一一绑定"
    },
    "characterId": {
      "type": ["string", "null"],
      "enum": ["molo", "yunmeng", "lanmei", "shuidi", null],
      "description": "[LOCKED] 无角色静物/风景卡时为 null（业务归属IP仍保留在 CardDefinition.characterIds）"
    },
    "secondaryCharacterIds": {
      "type": "array",
      "items": { "type": "string", "enum": ["molo", "yunmeng", "lanmei", "shuidi"] },
      "maxItems": 1,
      "default": [],
      "description": "[LOCKED] 仅 dual_character 卡片非空"
    },
    "coreEmotion": {
      "type": "object",
      "required": ["primary", "secondary", "emotionalShift"],
      "properties": {
        "primary": {
          "type": "string",
          "enum": ["healing", "absurd_humor", "solitude", "rebellion", "nostalgia", "celebration", "courage", "cozy_relief"]
        },
        "secondary": { "type": "string", "maxLength": 24 },
        "emotionalShift": {
          "type": "string",
          "maxLength": 60,
          "description": "情绪转折，如：从外界信息过载 -> 进入深海静音结界的松弛"
        }
      }
    },
    "visualMetaphor": {
      "type": "object",
      "required": ["concept", "surrealTwist", "scaleContrast", "taskReadabilityAnchor"],
      "properties": {
        "concept": { "type": "string", "minLength": 10, "maxLength": 90, "description": "一句话核心视觉隐喻" },
        "surrealTwist": { "type": "string", "minLength": 6, "maxLength": 80, "description": "超越字面直译的超现实/诗意/荒诞巧思" },
        "scaleContrast": {
          "type": "string",
          "enum": ["normal_miniature", "giant_prop_tiny_character", "macro_object_hero", "vast_world_tiny_figure"],
          "description": "比例反差类型"
        },
        "taskReadabilityAnchor": { "type": "string", "maxLength": 50, "description": "保留任务可辨识度的关键视觉符号" }
      }
    },
    "heroProp": {
      "type": "object",
      "required": ["name", "material", "interaction", "containsTextRisk"],
      "properties": {
        "name": { "type": "string", "minLength": 2, "maxLength": 30 },
        "material": {
          "type": "array",
          "items": { "type": "string", "enum": ["matte_vinyl", "translucent_jelly", "glass", "brushed_metal", "knitwear", "paper_matte", "glowing_liquid", "wood_warm", "ceramic"] },
          "minItems": 1,
          "maxItems": 3
        },
        "interaction": { "type": "string", "maxLength": 60 },
        "containsTextRisk": { "type": "boolean", "description": "为 true 时自动追加留白/抽象符号防乱码约束" }
      }
    },
    "composition": {
      "type": "object",
      "required": ["archetype", "cameraAngle", "focalZone", "textSafeZone", "subjectEdgeMargin"],
      "properties": {
        "archetype": {
          "type": "string",
          "enum": [
            "giant_prop_contrast",
            "fisheye_low_angle",
            "top_down_diorama",
            "frame_within_frame",
            "mirror_reflection",
            "weightless_float",
            "spotlight_stage",
            "backlit_silhouette",
            "macro_still_life",
            "over_shoulder_pov",
            "s_curve_depth",
            "dual_diagonal_tension"
          ]
        },
        "cameraAngle": { "type": "string", "maxLength": 40 },
        "focalZone": { "type": "string", "enum": ["upper_center", "upper_left", "upper_right", "center_hero"] },
        "textSafeZone": {
          "type": "string",
          "enum": ["bottom_dark_gradient", "bottom_soft_vignette", "top_clean_sky", "floating_pill_overlay"],
          "description": "取代僵化的强制底部30%纯黑，按构图自动匹配UI文字蒙层策略"
        },
        "subjectEdgeMargin": {
          "type": "string",
          "enum": ["full_clear_inside_frame", "top_breakout_ready", "bottom_grounded"],
          "description": "2.5D视差防裁切安全约束"
        }
      }
    },
    "lightingFamily": {
      "type": "string",
      "enum": ["luxury_dramatic", "soft_dreamy", "neon_contrast", "surreal_atmospheric"],
      "description": "四大情绪光影体系（禁止全池单一暗底聚光）"
    },
    "layerCount": {
      "type": "integer",
      "enum": [2, 3],
      "description": "[LOCKED] L1=2, L2/L3=3"
    },
    "splitLayerHint": {
      "type": "object",
      "required": ["chromaKeyColor", "subjectMaskScope", "midgroundElements", "backgroundInpaintScope", "shadowRemovalRequired"],
      "properties": {
        "chromaKeyColor": { "type": "string", "enum": ["green", "magenta"], "description": "按角色/主体边缘色自动锁定防冲突幕色" },
        "subjectMaskScope": { "type": "string", "maxLength": 80 },
        "midgroundElements": {
          "type": ["string", "null"],
          "maxLength": 80,
          "description": "L1 必须为 null；L2/L3 必填（仅选 1~2 个可独立悬浮的前/中景局部元素）"
        },
        "backgroundInpaintScope": { "type": "string", "maxLength": 80 },
        "shadowRemovalRequired": { "type": "boolean", "const": true, "description": "必须抹除 L0 背景中主体接触影，避免 WebGL 视差时出现脱脚鬼影" }
      }
    },
    "shaderHighlightTarget": {
      "type": "object",
      "required": ["targetParts", "preferredOpticalMask", "maxBlowoutLuminanceRatio"],
      "properties": {
        "targetParts": { "type": "array", "items": { "type": "string" }, "minItems": 1, "maxItems": 3 },
        "preferredOpticalMask": { "type": "string", "enum": ["subtle-sunlight", "warm-tyndall", "holo-rainbow", "prism-glass"] },
        "maxBlowoutLuminanceRatio": { "type": "number", "minimum": 0.02, "maximum": 0.12, "default": 0.08, "description": "原图 Luminance>0.94 死白像素占比上限，防 RGBM HDR Bloom 过曝" }
      }
    },
    "negativeConstraints": {
      "type": "array",
      "items": { "type": "string" },
      "maxItems": 6,
      "description": "仅用于内部审核与支持负向框的模型；拼入 Google Flow 正向框时自动转译为正向约束以规避大象效应"
    },
    "creativeFingerprint": {
      "type": "object",
      "required": ["sceneDomain", "compositionArchetype", "metaphorTag", "heroPropTag", "actionVerbTag", "emotionLightingPair", "thumbnailLayoutCode"],
      "properties": {
        "sceneDomain": { "type": "string", "description": "归一化场景域，如 convenience_store_cooler / bedroom_window / dining_hotpot" },
        "compositionArchetype": { "type": "string" },
        "metaphorTag": { "type": "string", "description": "归一化隐喻标签，如 spotlight_rebel / deep_sea_barrier / giant_ticket" },
        "heroPropTag": { "type": "string", "description": "归一化核心道具标签，如 ugly_bottle / translucent_headphones / giant_voucher" },
        "actionVerbTag": { "type": "string", "description": "归一化核心动作，如 holding_chopsticks / hugging_giant_prop / staring_out_window / none_still_life" },
        "emotionLightingPair": { "type": "string", "description": "如 solitude+surreal_atmospheric" },
        "thumbnailLayoutCode": {
          "type": "string",
          "enum": ["CENTER_TALL", "CENTER_ROUND", "DIAGONAL_SPLIT", "FRAME_TUNNEL", "LOW_HORIZON_VAST", "DUAL_LEFT_RIGHT", "TOP_DOWN_GRID"],
          "description": "缩略图宏观几何骨架码，防卡册九宫格视觉雷同"
        }
      }
    },
    "promptVersion": {
      "type": "string",
      "pattern": "^v\\d+\\.\\d+$",
      "description": "[LOCKED] 如 v2.0"
    }
  },
  "allOf": [
    {
      "if": { "properties": { "tierLevel": { "const": "L1" } } },
      "then": {
        "properties": {
          "artStyleTier": { "const": "L1_storybook_2d" },
          "layerCount": { "const": 2 },
          "splitLayerHint": { "properties": { "midgroundElements": { "type": "null" } } }
        }
      }
    },
    {
      "if": { "properties": { "tierLevel": { "const": "L2" } } },
      "then": {
        "properties": {
          "artStyleTier": { "const": "L2_cinematic_25d" },
          "layerCount": { "const": 3 },
          "splitLayerHint": { "properties": { "midgroundElements": { "type": "string", "minLength": 4 } } }
        }
      }
    },
    {
      "if": { "properties": { "tierLevel": { "const": "L3" } } },
      "then": {
        "properties": {
          "artStyleTier": { "const": "L3_blindbox_3d" },
          "cardType": { "enum": ["character_story", "dual_character"] },
          "characterId": { "type": "string" },
          "layerCount": { "const": 3 },
          "splitLayerHint": { "properties": { "midgroundElements": { "type": "string", "minLength": 4 } } }
        }
      }
    }
  ]
}
```

---

# 三、Creative Registry 创意去重系统设计（816 张规模防同质化）

直接落地为本地轻量文件 `managment/data/creative_registry.json` + 校验脚本 `managment/scripts/checkCreativeDuplicate.mjs`（零外部数据库成本）。

## 3.1 六维重复检测体系（结构化规则 + 语义向量 + 缩略图感知哈希）

| 重复维度 | 数据来源 | 检测算法 | 拦截层级 |
| :--- | :--- | :--- | :--- |
| **1. 场景重复** | `creativeFingerprint.sceneDomain` | 精确标签计数 + 同分类/同卡包滑动窗口频次统计 | 事前注入禁用列表 + 事后软告警 |
| **2. 构图重复** | `composition.archetype` | 全局/分 IP/分分类分布熵监测（防止某一构图扎堆） | 事前按最低频优先推荐构图原型 |
| **3. 关键道具重复** | `creativeFingerprint.heroPropTag` | 标准化同义词表（如 `热茶杯/咖啡杯/马克杯 -> hot_mug`）查重 | 同卡包/同分类硬禁止完全相同道具 |
| **4. 角色动作重复** | `characterId + actionVerbTag` | 同一 IP 内动作动词频次表（防蓝莓 30 张全在“抱臂”或云梦全在“坐书桌”） | 事前强制排除该 IP 高频动作 Top-3 |
| **5. 情绪视觉隐喻重复** | `visualMetaphor.concept + surrealTwist` | **文本 Embedding 余弦相似度**（调用轻量多语言向量模型或本地 TF-IDF + LLM 语义判重） | 高相似（触发语义撞车）自动打回重写 |
| **6. 缩略图视觉结构雷同** | 事前：`thumbnailLayoutCode + lightingFamily`<br>事后：成图 `source.png` | **事前**：禁止连续相邻展示位出现相同 `(LayoutCode, lightingFamily)`<br>**事后**：对已生成 `source.png` 缩放至 `32×42` 计算 **pHash（感知哈希）+ HSV 主色直方图距离**，实测卡册肉眼撞脸！ | 事后成图入库前自动标红提示 |

## 3.2 混合检出工作流（事前引导 > 事后返工）

1. **生成前（Pre-Flight Injection）**：脚本读取 `creative_registry.json`，按当前卡片的 `category` 与 `characterId`，自动计算当前饱和度最高的 **Top-3 场景、Top-3 构图原型、Top-5 道具与动作**，写入 `forbiddenRecentTags`，直接注入 AI 视觉导演的 System Prompt。
2. **方案后（Pre-Image Semantic Check）**：在**花额度生图之前**，先用 `creativeFingerprint` 跑一遍结构化冲突检查 + `visualMetaphor` 文本相似度检查。冲突则只需重写 200 字文本 JSON（成本接近 0），绝不把重复方案送去生图！
3. **成图后（Post-Image Visual Check）**：整图 `source.png` 生成后，自动计算 `64-bit pHash` 与 16-bin 色相直方图，写入 `creative_registry.json`，并与同卡包已有成图比对，拦截“文字写法不同但画出来构图色块一模一样”的隐性撞脸。

## 3.3 阈值校准方法论（拒绝拍脑袋定死 12% 或连续 5 张！）

所有去重阈值采用 **「初始宽松试跑 → 样本分布统计 → 分位校准」三步法**：

1. **阶段 1（前 12 张标杆卡 — 仅记录，零硬拦截）**：全部人工精雕，记录 12 张两两之间的文本余弦相似度矩阵（`Sim_text`）与成图 pHash 汉明距离矩阵（`Dist_pHash`），得到**“公认不雷同标杆”的基准分布**。
2. **阶段 2（扩至 60 张首发卡池 — 人工标注 10 对“肉眼觉得有点像”的卡片）**：
   - 将人工标记为“疑似雷同”的卡片对与“明显不同”的卡片对画散点图，取 ROC 最佳区分点作为正式阈值（例如：若“疑似雷同对”的 `Sim_text` 中位数为 `0.78`、非雷同对 95 分位为 `0.64`，则把拦截线校准为 `0.72`，预警线为 `0.65`）。
   - 对 12 种构图原型，根据 60 张的真实分布计算 **卡方均匀度（Chi-square）与单原型占比上限**（初始观察上限设为 `均值 × 1.8`，即 `1/12 × 1.8 ≈ 15%`，而非写死的 12%）。
3. **阶段 3（每新增 100 张动态滚动校准）**：支持按“主题卡包（Season）”独立隔离查重权重——同一主题包（如《冬夜重启包》）内查重最严，跨季度卡包允许合理复用经典构图原型。

---

# 四、两组独立验证测试方案（12 张真实旗舰卡 + 12 组角色桥接样张）

## 4.1 测试组 A：12 张真实旗舰任务卡（全部取自现有 816 卡池）

覆盖：**L1 / L2 / L3 各 4 张**、**4 大 IP 全覆盖**、**4 张无角色信物/空镜卡**、**1 张双人互动卡**、**4 大情绪光影各 3 张**、**12 种不同构图原型零重复**。

| # | 卡号 & 标题 | 档位 & 画面类型 | 角色 | 光影体系 | 构图原型 & 核心视觉隐喻（破除平淡） | 拆层要点 (`L1 midground`) |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 01 | **LP-0101 丑饮料判官** | L1 · 无角色信物 | 无 | 霓虹撞色光 | **`spotlight_stage`**：便利店冷蓝冰柜里几十瓶纯白规整饮料排成军阵，唯独中央造型荒诞的丑饮料被一束暖金圣光照亮，头顶浮着极简手绘歪皇冠 | 2层（仅 `subject + bg`） |
| 02 | **LP-0103 肥嘟嘟点单** | L1 · IP绘本卡 | 蘑乐 | 柔和梦境光 | **`giant_prop_contrast`**：小小蘑乐站在比自己高三倍的巨型暖色手绘菜单前，踮脚用筷子指着最高处一道冒金星的神秘菜 | 2层（仅 `subject + bg`） |
| 03 | **LP-0114 窗边数灯火** | L1 · 无角色空镜 | 无 | 超现实氛围光 | **`frame_within_frame`**：温柔水彩窗框推开深夜，对面居民楼一格格暖黄灯火化作漂浮升空的微小萤火纸灯笼 | 2层（仅 `subject + bg`） |
| 04 | **LP-0115 闭眼放空站** | L1 · IP绘本卡 | 水滴 | 柔和梦境光 | **`weightless_float`**：水滴闭眼失重漂浮在一朵巨大蓬松的棉花云枕上，身旁散落几颗缓慢融化的水彩气泡（大脑合法摸鱼） | 2层（仅 `subject + bg`） |
| 05 | **LP-0111 匿名纸条侠** | L2 · 无角色信物 | 无 | 柔和梦境光 | **`macro_still_life`**：午后书店木桌一束通透丁达尔光柱落下，一张折角微翘的暖黄便利贴泛着柔和金光压在拿铁杯旁，周遭纸尘轻舞 | 3层：`midground` = 漂浮尘埃光点 + 前景虚化书脊边角 |
| 06 | **LP-0113 回到2016** | L2 · 无角色信物 | 无 | 超现实氛围光 | **`mirror_reflection`**：深蓝夜晚书桌上摊开的复古拍立得相册，相纸水面般泛起涟漪，倒映出 2016 年金橘色夏夜烟花与旧自行车 | 3层：`midground` = 漂浮胶片边角 + 散落微光星屑 |
| 07 | **LP-0118 客厅走秀夜** | L2 · IP电影厚涂 | 水滴 | 霓虹撞色光 | **`fisheye_low_angle`**：夸张低机位广角仰拍，普通客厅地毯化作粉蓝霓虹聚光 T 台，一向安静清冷的水滴酷酷迈步走猫步，极具反差感 | 3层：`midground` = 前景虚化炫彩光带与飞扬音符光片 |
| 08 | **LP-0142 基础不基础** | L2 · IP电影厚涂 | 蓝莓 | 奢华戏剧光 | **`top_down_diorama`**：高位微俯拍，蓝莓把一杯最普通的白开水庄重供奉在丝绒聚光博物馆玻璃罩下，冷脸认真品鉴，荒诞又高级 | 3层：`midground` = 前景悬垂聚光灯罩与金色光尘 |
| 09 | **LP-0102 关机五分钟** | L3 · IP 3D手办 | 云梦 | 超现实氛围光 | **`backlit_silhouette`**：云梦闭眼戴半透明珍珠蓝耳机悬浮在落地窗前，周身展开透明深海星光球形结界，将外界喧嚣红橙信息流隔绝在外 | 3层 + 3D：`midground` = 前景三枚水晶音符与结界玻璃边缘 |
| 10 | **LP-0105 一人火锅局** | L3 · IP 3D手办 | 蘑乐 | 奢华戏剧光 | **`s_curve_depth`**：暖光包场木桌上摆满微缩蘸料小碟形成视觉引导线，蘑乐居中握筷面对红白鸳鸯锅，升腾奶油白蒸汽与红汤高光形成极强食欲感 | 3层 + 3D：`midground` = 前景虚化蘸料碟与升腾薄雾蒸汽 |
| 11 | **LP-0288 人生复职日** | L3 · IP 3D手办 | 蓝莓 | 奢华戏剧光 | **`over_shoulder_pov` / 既有3D基线对照**：冬夜书桌暖金台灯与深蓝窗夜强对比，蓝莓冷脸举起发光金色复职徽章与空白通知书（对照已有 `diorama-desk.glb`） | 3层 + 3D：`midground` = 热茶水汽与前景桌沿虚化 |
| 12 | **LP-0877 恐怖片之夜** | L3 · 双人3D手办 | 蘑乐+云梦 | 霓虹撞色光 | **`dual_diagonal_tension`**：劈开的木门洞形成强斜角视觉冲突，左侧蘑乐探头贼笑，右侧云梦抱云朵包惊吓后仰，冷蓝走廊光撞暖黄室内光 | 3层 + 3D：`midground` = 前景劈裂木门框与飞散木屑 |

## 4.2 测试组 B：12 组角色跨画风桥接对照样张

- **样本构成**：4 位 IP（`molo` / `yunmeng` / `lanmei` / `shuidi`）× 3 档画风（`L1_storybook_2d` / `L2_cinematic_25d` / `L3_blindbox_3d`）= **12 张统一姿势对照卡**。
- **验收方式**：拼成一张 `4×3` 品牌墙，先在桌面端盲审，再缩小至移动端 `3列卡册网格尺寸` 盲审：
  - **通过标准**：① 随机遮住任意名字，3 位非项目成员能 100% 指出每行 3 张是同一个角色；② L1→L2→L3 呈现清晰的“温润绘本 → 电影厚涂 → 实体潮玩”质感阶梯，但四只放在一起无“拼凑感”。

## 4.3 四大真实产品运行环境验收标准

| 产品真实环境 | 核心检查项 | 量化硬性通过标准 |
| :--- | :--- | :--- |
| **1. 移动端浅色手账卡册**<br>(`#F4F0EB` 暖米白底，3列缩略图 `~105×140pt`) | 暗色卡是否发脏、浅色卡是否融进米白背景消失、缩略图 0.5 秒辨识度 | • 12 张并排展示时，单张缩略图主体辨识率 `100%`<br>• 浅色梦境光卡片配 `frame-silver/gold` 边框后与 `#F4F0EB` 背景轮廓分明，无“融边失踪”<br>• 暗色戏剧光卡片在米白页上呈现高级相框感而非死黑块 |
| **2. 暗夜开包剧场**<br>(`#030304` / `#060913` 宇宙底) | 撕包弹卡瞬间 0.5 秒多巴胺冲击力、封印态磨砂辨识度 | • 撕包弹卡全程稳定 `≥ 55fps`（零 GLB 抢占卡顿）<br>• 封印态（`frostedBlur=0.58`）仍能透出柔和主体轮廓与主色调，解封前具悬念感 |
| **3. 2.5D 解封全息交互**<br>(`tcgHoloRenderer.ts`) | 倾角视差、中景悬浮、全息扫光、边缘杂边与背景鬼影 | • 倾斜 `±20°` 时，主体与 `L1 midground` 无白边/绿边/品红边，透明果冻帽檐无穿孔破洞<br>• `L0 background` 中**无残留脱脚鬼影**（主体接触影已抹除）<br>• 满功率 HDR Bloom 下无大面积死白过曝（`Luminance > 0.94` 面积 `≤ 8%`） |
| **4. L3 3D 盲盒展台**<br>(`figureDioramaRenderer.ts`) | 粒子化变形流畅度、60% 初始构图、移动端加载与帧率 | • 点击「3D 化」粒子溶解→汇聚成型无黑屏闪烁，初始构图完整呈现手办+台面（`60%` 缩放）<br>• 单卡 `model.glb ≤ 3.5MB`、公共台面 `≤ 5MB`，冷加载 `< 1.5s`，旋转交互 `≥ 50fps` |

---

# 五、现有生产工具链的技术风险与成本实证分析（基于源码核查）

以下结论均基于对本仓库真实源码 `sz-split-image/scripts/core.py`、`extract_layers.py`、`tcgHoloRenderer.ts` 与 `figureDioramaRenderer.ts` 的代码级核查：

## 5.1 绿幕/品红幕对透明果冻、玻璃与水母材质的真实影响与解法

- **代码实证（`core.py` 第 64–78 & 149–153 行）**：
  - **好消息（RGB 零偏色污染）**：`extract()` 仅从 `keyed` 辅助图计算 `alpha` 通道，最终 RGB 100% 拷贝自原图 `original`——**绿幕/品红反光绝不会把角色皮肤或衣服染绿/染红！**
  - **真实高危缺陷 1（透明件透幕穿孔）**：AI 生成绿/品红辅助图时，常把绿/品红幕色折射进水滴的水母果冻帽、玻璃瓶或云梦的虹彩果冻边内部，导致 `hsv-key` 算出低 Alpha，把透明帽檐/瓶身**抠穿出空洞**！且水滴瓶内自带**绿色苔藓（`#86EFAC`）**，用绿幕会直接把苔藓抠没！
  - **真实高危缺陷 2（背景色烘焙进玻璃）**：半透明玻璃内采样自 `original` 的 RGB 仍自带原背景色彩，大角度视差晃动时会有轻微“玻璃带着旧背景一起动”的现象。
- **直接复用现有工具链的 3 项低成本改造（改写不到 30 行 Python）**：
  1. **角色幕色硬锁定表**：`shuidi`（含绿苔藓/冰蓝）→ **强制 `magenta`**；`yunmeng`（含粉紫双辫/粉腮红）→ **强制 `green`**；`lanmei`（深蓝/米白）→ **强制 `green`**；`molo`（天蓝/奶油黄/粉腮红）→ **优先 `magenta`**（避开糖果包绿色糖果）。
  2. **透明件 Alpha 保护融合**：在生成 `keyed` 图时明确声明“半透明果冻/玻璃边界按实色前景轮廓保留，禁止让幕色透入透明件内部”；同时在 `extract_layers.py` 中对透明边缘取 **`alpha_final = max(alpha_chroma, alpha_rembg_soft)`**（`extract_layers.py` 第 22 行已自带 `rembg`，无需新装依赖！），彻底杜绝透明帽檐被抠穿。
  3. **结构对齐自动拦截**：继续强制执行 `core.py` 第 126 行已内置的梯度一致性门禁 `structuralGradientAgreement >= 0.80`，凡 AI 改图位移或改脸直接报错打回。

## 5.2 2~3 层拆图稳定性与边缘质量保障

- **代码实证（`tcgHoloRenderer.ts` 第 198–285 行）**：
  - `L0 background` 默认放大 `bgZoom = 1.65` 并产生 `0.25 * view` 大幅偏移；`L1 midground` 与 `L2 subject` 产生反向相对视差，且 Shader 已自动计算 4-tap 动态悬空阴影（`midSh` 与 `subSh`）。
- **稳定性关键规则**：
  - **L1 普通卡（2 层）极稳**：`extract_layers.py` 的 Auto Mode（`rembg` + `refine_boundary`）配 Flow 纯背景修补图，即可达到 90%+ 一次通过率；**必须抹除 `L0` 中主体的地面接触影**，否则摇晃手机会出现“阴影留在原位、角色飞走”的穿帮。
  - **L2 / L3（3 层）控制 `midground` 复杂度**：`midground.png` **严禁包含与角色肢体紧密交错的复杂前景**（如缠绕在手腕上的细绳），只提取与主体空间分离明确的局部元素（前景窗框、桌沿小碟、漂浮光斑/蒸汽/音符），否则 3 层拆图返修率会飙升 3 倍。

## 5.3 “10%–15% 高反光区域”是否有实验依据？

- **客观诚实结论：没有实验论文依据，属于经验性美术估算，不应作为死指标写进规范！**
- **基于 `tcgHoloRenderer.ts` 源码的真实光学规律**：
  - `ink(p)`（第 77–82 行）仅在无外部 `structureTex` 时按暖金 HSV 区间提取结构线；全息扫光（`band`）、彩虹色散（`rainbow`）与双通道 HDR 泛光（`bloomNear/bloomWide`）主要受原图像素亮度与 `glareIntensity/bloomIntensity` 控制。
  - **可测量、待校准的工程替换标准**：
    1. **防过曝红线（可脚本自动测量）**：原图极高亮死白区（`Luminance > 0.94`）像素占比 **`≤ 8%`**；
    2. **中高光焦点带（首批 12 张标杆卡实测校准）**：`Luminance ∈ [0.75, 0.94]` 像素占比暂定观察区间 **`10%–25%`**，在 12 张标杆卡导入 `tcgHoloRenderer` 真机实测后，按 4 种光影体系分别定死各自的最佳区间（柔和梦境光允许略高，奢华戏剧光更集中）。

## 5.4 移动端 2D & 3D 资产体积与加载性能硬性红线

基于移动端弱网与 Expo WebView / 浏览器 WebGL 显存限制，所有入库云端（OSS/R2 + CDN）的资产必须执行以下体积红线：

| 资产类型 | 分辨率 / 面数规格 | 格式与压缩 | 单文件体积红线 | 加载性能目标 |
| :--- | :--- | :--- | :---: | :--- |
| 列表缩略图 | `400 × 533` | WebP (q=80) / CDN 实时缩放 | `≤ 45 KB` | 滚动零卡顿 |
| `L0 background` / `L2 subject` / `L1 midground` | 移动端运行版 `1080 × 1440`（源母版留 `1344 × 1792`） | **WebP 无损/高质透明通道**（比 PNG 小 65%~75%） | 单层 `≤ 400 KB`<br>单卡 2D 合计 `≤ 1.2 MB` | 撕包前预加载 `< 400ms` |
| L3 角色 3D 模型 (`model.glb`) | **20,000 ~ 30,000 四边面**（4 IP 绑骨母版姿势烘焙） | GLB + **Draco 几何压缩 + 1024 WebP 贴图** | `≤ 3.5 MB` | 解封后静默预热，点 3D 化 `< 1.0s` |
| L3 公共微缩台面 (`diorama-*.glb`) | **30,000 ~ 50,000 面**（8 套全局复用，替换现 56.9MB 高模） | GLB + Draco + 1024/2048 WebP + **Cache API 持久缓存** | `≤ 5.0 MB` | 跨卡只下载一次，二次打开 `< 150ms` |
| WebGL 显存生命周期 | 同一时刻仅保持 **1 个活跃 WebGL 上下文** | 卡片变形进入 3D 稳态后卸载 2.5D 卡层（已实现） | 峰值显存 `< 180 MB` | 连续抽 10 包不白屏不闪退 |

## 5.5 L1 / L2 / L3 分档产能、生图次数与返修成本预估（基准测算，首批 12 张实测校准）

| 档位 | 单卡流程 | 预估平均生图抽卡次数（含背景/幕图） | 预估单卡人工耗时（成熟流水线后） | 人工返修主要来源与控本手段 |
| :--- | :--- | :---: | :---: | :--- |
| **L1 普通**<br>（409 张，2层） | 视觉导演 JSON → Flow 整图（抽2选1）→ 背景修补图 → `sz-split-image` Auto/Aux 自动拆 2 层 → 15秒快审 | **3 ~ 4 次**生图调用<br>（无角色卡仅 2~3 次） | **4 ~ 6 分钟 / 张**<br>（整批 409 张约 30~40 人时） | 20% 返修率：主要为背景接触影未擦净 → 通过强化背景修补 Prompt 压至 `< 10%` |
| **L2 高级**<br>（270 张，3层） | 视觉导演 JSON → Flow 整图（抽3选1）→ 背景图 + 主体幕图 + 中景幕图 → 本地脚本自动拆 3 层 → 2.5D 视差验边 | **5 ~ 7 次**生图调用 | **8 ~ 12 分钟 / 张**<br>（整批 270 张约 40~50 人时） | 25% 返修率：主要为 `midground` 边缘残留或透光帽穿孔 → 通过“仅选分离前景 + `max(chroma, rembg)`”压至 `< 12%` |
| **L3 稀有**<br>（137 张，3层+3D） | • **一次性基建**：4 IP 四视图+混元低模+绑骨+表情集（约 3~4 天）+ 8 套公共台面减面（约 2 天）<br>• **单卡增量**：同 L2 出 3 层 2D + Blender 骨骼库套姿势/表情/小道具导 `model.glb` | **6 ~ 8 次** 2D 调用 + **1~2 次**小道具图生低模 | • 基建：约 5~6 人天<br>• 单卡增量：**15 ~ 25 分钟 / 张**（相比逐卡从零建模 2~3 小时节省 **85% 成本**） | 3D 返修集中在穿模与落底高度 → 通过现有 `figureDioramaRenderer.ts` 自动顶点采样落底 + 统一 A-Pose 骨骼库大幅压缩 |

---

# 六、立即启动执行清单（Next Action · 不再空谈概念）

1. **Step 1（本周 Day 1–2）**：先在 Google Flow 生成 **测试组 B（12 张角色跨画风桥接母图）**，排成 `4×3` 品牌墙锁定四只 IP 在 L1/L2/L3 的外观与质感边界。
2. **Step 2（本周 Day 2–3）**：微调本地 `sz-split-image/scripts/extract_layers.py`（增加 `max(alpha_chroma, alpha_rembg_soft)` 透明件防抠穿保护 + 原图死白像素占比自动检测），并将现有的 `diorama-desk.glb`（56.9MB）压缩减面至 `≤ 5MB`。
3. **Step 3（本周 Day 3–5）**：用本规范的 JSON Schema 驱动大模型生成 **测试组 A（12 张真实旗舰任务卡）** 的结构化导演方案，完成 Flow 整图生成 + 本地无损拆层，全部导入 `managment` 剧场与移动端真机，按 4.3 节四环境标准完成 **Gate 1 验收**并校准 `creative_registry.json` 阈值。
4. **Step 4（Gate 1 通过后）**：扩产至 **30~60 张 Season 1 首发卡池**，同步上线移动端「鎏光融入 + 卡背 `#001` 记忆」闭环！
