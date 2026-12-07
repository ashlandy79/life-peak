# LIFE PACK 频率调谐页：极简满屏电子情绪美术规范与 AI 生图提示词手册

> 本文档对应项目第 3 项产品优化方向：**将「频率页」从现有粗描边卡通仓鼠，升级为与图 1 一致的「全屏无描边呼吸色底 + 极简高对比电子脸 + 自有 IP 5% 特征切片」体系**。  
> 所有色值、情绪档位均严格对齐 [ContextDrawEngine.ts](file:///d:/myProject/抽卡项目/mobile/src/services/ContextDrawEngine.ts#L62-L133) 与 [cardDimensions.ts](file:///d:/myProject/抽卡项目/mobile/src/utils/cardDimensions.ts#L17-L23)，可直接复制提示词至 **Midjourney v6.1 / Flux.1 Pro / Nano Banana / 即梦 AI** 生成情绪主视觉图、呼吸感壁纸与本周心情圆章。

---

## 一、调性诊断与视觉设计规范

### 1. 为什么要做这次视觉升级？

| 维度 | 现行方案（`FluidHamsterMascot`） | 升级方案（图 1 极简满屏电子脸 + 自有 IP 特征） |
| :--- | :--- | :--- |
| **与暗夜展柜的兼容度** | 带有 `4.5px` 深棕卡通粗描边，放在无描边暗夜亚克力玻璃（`1px` 冷光边框）与全息卡面旁显得贴纸感过重 | **零硬描边、零投影、零立体杂光**，像一块有呼吸感的潮玩电子情绪砖 / 智能氛围灯，与整体极简潮玩 UI 无缝融合 |
| **世界观一致性** | 凭空多出一只与 4 位核心 IP（芽芽/墨卷/狐不服/蘑乐）无关的第 5 只动物，分散记忆点 | 只在屏幕边缘/角落叠入 **5% 面积的自有 IP 极简特征轮廓**（嫩芽/猫耳耳机/狐耳/蘑菇帽檐），强化世界观统一 |
| **卡片稀缺性保护** | 若频率页直接上 2.5D 重渲染角色，会提前透支玩家解封 2.5D 卡片时的视觉落差 | 频率页保持**轻量电子平面治愈感**，把**高精 3D 盲盒 + 2.5D 视差全息**完整保留给抽卡与解封瞬间 |

### 2. 核心设计规范（Visual Tokens）

1. **满屏哑光色域（Full-Bleed Matte Canvas）**：
   - 背景严格采用低饱和莫兰迪呼吸色铺满全屏，表面仅保留 `3%~5%` 极细微磨砂哑光纸感噪点（Micro-matte grain），**严禁出现画面边框、相框、立体高光或环境阴影**。
2. **极简高对比五官（Minimalist High-Contrast Features）**：
   - 眼眸与嘴部线条统一使用温润深浓缩咖啡棕 `#3B2824`（比纯黑 `#000000` 更柔和耐看，贴合图 1 质感）。
   - 腮红统一为高明度柔雾粉彩正圆/微扁圆，边缘带极轻羽化或柔和半透融色，无描边。
   - 居中偏上留出 `50%` 以上纯净情绪脸占比，下方 `35%` 保持干净留白以承接客户端的 **弧形心情拨盘 (`ArcMoodDial`)** 与 **本周情绪打卡白卡**。
3. **5% 自有 IP 特征切片规则（Own-IP Silhouette Rule）**：
   - **禁止**在频率页直接画完整角色身体、服装或写实五官；
   - 仅允许以**纯扁平几何剪影**形式，将当前主题 IP 的 1 个核心符号点缀在画面顶部安全区或视觉锚点上方（如一对迷你嫩芽剪影、细线耳机弧、半露狐耳尖）。
4. **客户端联动建议**：
   - 拨盘实时拖动过渡动画仍由代码侧 `SVG + Reanimated` 保证 `120fps` 丝滑形变；
   - 本手册中的提示词用于产出：**情绪色卡分享图 / 心情手账壁纸 / 频率页氛围纹理底图 / 7 日心情圆章贴纸集**。

---

## 二、5 档情绪频率完整生图提示词（严格对齐 `ContextDrawEngine.ts`）

> **参数说明**：移动端竖屏壁纸/背景使用 `--ar 9:16`，PC 端桌面宽屏背景使用 `--ar 16:9`（在 Midjourney 中直接替换 `--ar` 参数即可；在即梦 AI / Nano Banana 中直接在界面选择对应画幅比例并删除文末 `--` 参数）。

---

### 档位 1：`0~20` · `anxious / Overwhelmed`（委屈炸毛）

- **代码锚定色**：雾珊瑚粉 `#D88278`（辅色 `#E7A399`）
- **五官形态**：两颗较大、间距略紧凑的深棕亮圆眼（可带 1 颗极小白色微光点模拟含泪水光），一对低饱和柔桃粉圆形腮红，中央是一条极简小波浪 / 倒弧线委屈扁嘴。

**English Prompt (Midjourney / Flux / Nano Banana)**
```text
Minimalist flat kawaii digital screen face, full-bleed matte dusty coral pink canvas (#D88278) filling the entire frame edge to edge, ultra-subtle fine matte paper grain. Centered slightly upper-middle: two large solid dark espresso brown (#3B2824) round eyes set slightly close together with one tiny soft dot highlight, two large soft pale peach-pink (#E7A399) circular blush cheeks, and a tiny minimalist wavy pouting mouth curve (#3B2824) expressing overwhelmed cute grievance. Vast clean blank negative space at the bottom third. Strictly 2D flat minimalist electronic pet face aesthetic, zero outlines, zero shadows, zero 3D rendering, no frame, no borders, no text --ar 9:16 --stylize 80 --no 3d, shading, gradient, outline, border, watermark, text, hands, body
```

**中文提示词（即梦 AI / 可灵）**
```text
极简扁平电子萌脸，全屏满幅纯色哑光雾珊瑚粉（#D88278）背景铺满边缘，表面带极细微磨砂质感。画面中上部居中：两颗大而圆润的纯深棕色（#3B2824）眼睛微微靠拢，眼内可带一颗极小的微光点，下方两侧各一个柔和浅蜜桃粉圆形腮红（#E7A399），中间是一条极简的倒弧小波浪委屈嘴角（#3B2824）。画面下三分之一保持大面积干净纯色留白。极致扁平插画质感，无描边，无阴影，无3D立体光影，无边框，无文字。
```

---

### 档位 2：`21~40` · `tired / Drained`（疲惫没电）

- **代码锚定色**：雾霾灰蓝 `#7E97B0`（辅色 `#9CB3C9`）
- **五官形态**：半闭或水平扁平上眼睑的“低电量困倦眼”（深棕 `#3B2824`），极短直线条放空嘴，淡冰粉/柔雾蓝粉圆形腮红。

**English Prompt (Midjourney / Flux / Nano Banana)**
```text
Minimalist flat kawaii electronic pet screen face, full-bleed matte dusty slate-blue canvas (#7E97B0) filling the entire frame edge to edge with subtle matte texture. Centered slightly upper-middle: two sleepy half-lidded dark espresso brown (#3B2824) semi-circle eyes with flat horizontal upper eyelids showing low-battery calm fatigue, two soft muted pale rose-blue (#9CB3C9) round blush cheeks, and a tiny flat straight horizontal line mouth (#3B2824). Large clean uncluttered blank space in the lower third. Ultra-clean 2D flat vector-like aesthetic, borderless full-screen mood color block, no outlines, no shadows, no 3D volume, no UI icons --ar 9:16 --stylize 70 --no 3d, shading, outline, battery icon, text, watermark, frame
```

**中文提示词（即梦 AI / 可灵）**
```text
极简扁平电子萌脸，全屏满幅哑光雾霾灰蓝（#7E97B0）色卡底面铺满画面，带极轻柔雾磨砂感。中上部居中：一双困倦半睁的深棕色（#3B2824）半圆低电量小眼（平直上眼睑），两侧柔和雾粉蓝圆形腮红（#9CB3C9），中间是一条短短的平直放空小嘴（#3B2824）。下方三分之一保持完全干净纯色留白。纯正2D扁平电子屏表情风，零描边，零阴影，无3D效果，无图标，无文字。
```

---

### 档位 3：`41~60` · `calm / Calm`（松弛平静 · 含图 1 经典珊瑚变体）

- **代码锚定色**：鼠尾草豆绿 `#85B29A`（辅色 `#A6CCB7`）｜*图 1 经典暖珊瑚变体*：`#E89284`
- **五官形态**：最接近**图 1** 的黄金比例——两颗对称饱满分明的深棕正圆大眼、两颊大号柔粉正圆腮红、中央一道温润短弧微笑线。

**English Prompt（鼠尾草豆绿主版）**
```text
Minimalist flat kawaii digital companion screen face, full-bleed matte sage mint-green canvas (#85B29A) filling the entire frame edge to edge with delicate matte paper grain. Centered in upper-middle: two perfectly round solid dark espresso brown (#3B2824) eyes evenly spaced apart, two soft pastel sage-peach (#A6CCB7) circular blush cheeks positioned slightly lower and outward from the eyes, and a gentle minimalist upward U-curve smile (#3B2824) in the center. Lower third completely open pure matte color space. Inspired by minimalist smart mood screen illustration, zero black outlines, zero 3D highlights, completely flat and soothing --ar 9:16 --stylize 75 --no 3d, shading, outline, border, sparkles, text, watermark
```

> **图 1 同款暖珊瑚红经典变体替换词**：将上述 prompt 中的 `matte sage mint-green canvas (#85B29A)` 替换为 `matte warm terracotta coral-salmon canvas (#E89284)`，腮红 `#A6CCB7` 替换为 `soft warm peach-pink (#F7BEB3)`，即可稳定复刻图 1 的高亲和力视觉。

**中文提示词（即梦 AI / 可灵 · 鼠尾草豆绿主版）**
```text
极简满屏电子可爱表情壁纸，全幅哑光鼠尾草豆绿（#85B29A）色块无缝铺满全图，仅带极其细腻的哑光雾面纹理。画面中上部居中：两颗圆润饱满的纯深咖啡棕（#3B2824）正圆眼睛，两侧下方各一个柔和浅蜜桃粉圆形腮红，正中间一道干净圆润的短弧线微笑（#3B2824），神态松弛治愈。画面下部大面积纯净留白。极致扁平无边框电子界面风格，无任何粗黑描边，无阴影立体感，无文字水印。
```

---

### 档位 4：`61~80` · `curious / Curious`（好奇冒泡）

- **代码锚定色**：奶油丁香紫 `#9D92C7`（辅色 `#B9B0DC`）
- **五官形态**：两颗微倾或一侧略放大、眼角点缀一颗极小高光星芒的灵动圆眼 + 迷你 `"o"` 形好奇小嘴 + 柔雾熏衣草粉腮红。

**English Prompt (Midjourney / Flux / Nano Banana)**
```text
Minimalist flat kawaii electronic face screen, full-bleed matte creamy lilac-lavender canvas (#9D92C7) covering the entire frame edge to edge with smooth matte texture. Centered slightly upper-middle: two expressive solid dark espresso brown (#3B2824) round eyes slightly tilted with one tiny four-point cream star glint inside, two soft pastel lavender-rose (#B9B0DC) circular blush cheeks, and a tiny cute 'o' shaped open mouth (#3B2824) showing playful curiosity. Bottom third remains clean empty matte lilac canvas. Pure 2D flat minimalist electronic mood tile, crisp edges, zero outlines, zero drop shadows, no 3D rendering --ar 9:16 --stylize 80 --no 3d, outline, shadow, border, frame, text, watermark
```

**中文提示词（即梦 AI / 可灵）**
```text
极简扁平电子萌脸，全屏满幅哑光奶油丁香紫（#9D92C7）纯色铺满，细腻哑光质感。中上部居中：两颗灵动微偏的深棕色（#3B2824）圆形大眼，其中一只眼内点缀一颗迷你奶油色四角微光星，双颊两枚浅熏衣草粉圆形腮红（#B9B0DC），中间是一个小小的圆形“o”字好奇张嘴（#3B2824）。下方三分之一保留干净纯色留白。扁平电子屏治愈表情，无描边，无立体高光，无边框文字。
```

---

### 档位 5：`81~100` · `happy / Happy`（元气雀跃）

- **代码锚定色**：暖杏奶酪黄 `#E5BE6B`（辅色 `#F2D58F`）
- **五官形态**：弯弯亮晶晶的月牙笑眼（深棕 `#3B2824`）、饱满上扬大甜笑弧线、高饱和蜜桃柔光腮红。

**English Prompt (Midjourney / Flux / Nano Banana)**
```text
Minimalist flat kawaii digital mood display, full-bleed matte warm apricot-butter yellow canvas (#E5BE6B) filling the whole frame edge to edge with delicate frosted paper texture. Centered upper-middle: two joyful thick upward-curved crescent happy eyes in dark espresso brown (#3B2824), two rosy warm peach circular blush cheeks (#F2D58F), and a cheerful rounded smile arc (#3B2824) radiating effortless warmth. Open blank lower third space for UI controls. Pure 2D flat graphic aesthetic, borderless, zero outlines, zero shadows, no 3D shading --ar 9:16 --stylize 80 --no 3d, outline, frame, shadow, text, watermark
```

**中文提示词（即梦 AI / 可灵）**
```text
极简满屏电子萌脸，全幅哑光暖杏奶酪黄（#E5BE6B）色底无缝铺满整个画面，带轻微细腻哑光磨砂肌理。中上部居中：一对饱满弯弯的深棕色（#3B2824）月牙笑眼，两侧大号暖蜜桃粉圆形腮红，中央一道轻快上扬的开心微笑弧线（#3B2824）。画面下三分之一大面积纯净留白。纯正2D极简电子宠物屏风，无描边，无阴影，无立体渲染，无文字水印。
```

---

## 三、自有 IP「5% 极简特征切片」模块化后缀词库

当需要为特定 IP 主题生成定制心情页或分享图时，**不要改动主体脸型**，仅将下列对应片段追加到上述任意档位 Prompt 的特征描述末尾即可：

| IP 主演 | 特征切片视觉描述 | 直接拼接的 Prompt 片段（中 / 英） |
| :--- | :--- | :--- |
| **🌱 芽芽 (`sprout`)** | 画面最顶部边缘处静置一株极简扁平、无描边的小双叶嫩芽轮廓 | **EN**: `a single tiny minimalist flat leaf-green sprout silhouette (#4ADE80) peeking subtly from the top center above the face, zero outline.`<br>**ZH**：`在表情正上方靠近画布顶部的留白处，极简扁平点缀一株无描边浅薄荷绿（#4ADE80）小双叶嫩芽剪影，占比极小保持克制。` |
| **🎧 墨卷 (`moko`)** | 脸部上方极克制地虚化/扁平叠出一道细圆弧头戴式猫耳耳机轮廓 | **EN**: `a subtle minimalist flat thin lilac-grey (#C084FC) headphone arc with tiny rounded cat-ear tips framing the upper edge only, keeping 95% empty face canvas.`<br>**ZH**：`仅在表情上方极克制地勾勒一道无描边浅雾紫灰（#C084FC）极简猫耳耳机细弧剪影，95% 画面仍保持纯净色块脸。` |
| **🎀 狐不服 (`foxton`)** | 顶部双侧边缘探出一对斜切角扁平橘粉狐耳尖，脸侧点缀一枚超小蝴蝶结记号 | **EN**: `two small minimalist flat geometric peach-orange fox ear tips (#FB923C) softly emerging near the top corners, and a tiny flat crimson bowtie mark near the bottom of the face, zero outlines.`<br>**ZH**：`画布顶部左右各极简露出半枚无描边扁平橘粉狐狸耳尖（#FB923C），脸部偏下角落极轻巧点缀一个迷你扁平深红小领结图形，无黑边。` |
| **🍄 蘑乐 (`molo`)** | 顶部上方漂浮一瓣极简天蓝斑点蘑菇伞盖扁平色块剪影 | **EN**: `a minimalist flat sky-blue curved mushroom cap silhouette (#38BDF8) with two soft cream polka dots resting gently above the top center, flat borderless vector style.`<br>**ZH**：`表情正上方轻巧点缀一瓣无描边极简扁平天蓝色弧形蘑菇伞盖（#38BDF8）剪影与两颗奶油小圆点，保持整体极简纯色留白感。` |

---

## 四、配套资产：「本周心情足迹」`1:1` 极简圆章图标组提示词

用于在前端或分享海报中对齐统一画风（一次性出 6~9 枚扁平圆章，后期简单裁剪即可）：

```text
Grid of 6 circular minimalist flat mood badge icons arranged cleanly on a pure white background, matching a borderless smart mood screen aesthetic. Each circle is a soft pastel matte color (#D88278, #7E97B0, #85B29A, #9D92C7, #E5BE6B, #E89284) with only minimal solid dark espresso brown (#3B2824) round eyes, tiny mouth expression (anxious, sleepy, calm, curious, happy, chill), and soft pastel round cheeks. Strictly 2D flat vector icon set, crisp circular silhouettes, zero outlines, zero drop shadows, no text --ar 1:1 --stylize 50
```

> **中文版（即梦 AI）**：`纯白背景上整齐排列的 6 枚圆形极简心情表情圆章贴纸（分别为雾珊瑚粉、雾霾灰蓝、鼠尾草绿、奶油丁香紫、暖杏黄、经典珊瑚橘），每个圆形内部只有极简深棕色圆点眼睛、柔和圆形腮红与不同心情的极简嘴角线条（委屈、困倦、平静、好奇、开心、发呆），纯2D扁平无描边无阴影图标风，无文字。`

---

## 五、通用反向提示词（Negative Prompt 必贴）

在支持负向提示词的平台（如 **即梦 AI / Flux / SDXL**）中统一填入：

```text
3d render, glossy, plastic, thick black outlines, cartoon border, drop shadow, ambient occlusion, anime shading, detailed eyelashes, nose, human skin texture, UI frame, status bar, battery icon, numbers, text, typography, watermark, messy background, complex gradients
```
