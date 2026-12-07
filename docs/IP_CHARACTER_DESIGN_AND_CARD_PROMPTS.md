# LIFE PACK 核心 IP 定调：3D 潮玩手办三视图与 2.5D 收藏卡生图提示词手册

> 本文档对应项目第 4 项产品与美术定调需求：**围绕「卡片质感与物理/数字收藏价值最大化」，将 4 位核心 IP（芽芽 `sprout` / 墨卷 `moko` / 狐不服 `foxton` / 蘑乐 `molo`）统一升级为图 2 同款的 3.5 头身 3D 盲盒潮玩手办形象（保留动物头饰与标志性配饰）**。  
> 所有构图规范严格兼容 [CARD_COLLECTION_STANDARD.md](file:///d:/myProject/抽卡项目/docs/CARD_COLLECTION_STANDARD.md) 的 `1080×1440 (3:4)` 安全区、[tcgHoloRenderer.ts](file:///d:/myProject/抽卡项目/mobile/src/core/tcgHoloRenderer.ts) 的 WebGL 全息彩虹折射/HDR 泛光着色器，以及 `即梦 AI` 2.5D 双层自动拆分管线。

---

## 一、收藏级卡片美术总纲（为什么选用图 2 潮玩人物风？）

### 1. 「贵且有收藏感」的三重材质黄金配比（Material Trinity）

为了让卡片在 WebGL `tcgHoloRenderer` 倾角全息折射 + HDR 泛光下呈现出 **POP MART（Skullpanda / Hirono）实体典藏闪卡** 的高定触感，每张角色出图必须包含以下三层物理材质对比：

1. **肌理层 · 哑光搪胶（Matte Vinyl / Soft PVC）**：柔和的哑光软胶皮肤，带极轻微次表面散射（Subsurface Scattering），仅在鼻梁、眼尾、耳垂与指尖扫一层淡哑光腮红——**杜绝油腻反光塑料感**。
2. **织物层 · 微缩真实穿搭（Tactile Miniature Knitwear）**：粗针织毛衣纹路、罗纹袖口、灯芯绒、毛绒袜套与磨砂鞋底——提供丰富的微表面明暗转折，放大实体手办的“盘玩感”。
3. **点睛层 · `10%~15%` 半透明果冻/金属微件（Translucent Jelly & Foil Accents）**：半透明泡泡糖、通透树脂耳饰、磨砂墨镜、金属细扣与彩虹糖果吊坠——这些高通透材质能精确吃满前端 WebGL 着色器的彩虹折射高光，直接拉开藏卡与普通贴纸的档次差。

### 2. 核心防崩坏与「2.5D 拆层友好」铁律

- **黄金比例**：严格锁定 **3.5 头身盲盒手办比例**（`3.5-head chibi designer vinyl toy figure`），具备足够表现日常/搞怪动作的四肢伸展度。
- **神态灵魂**：采用图 2 同款 **“半睁松弛/微厌世但很酷”眼神（Half-lidded relaxed chill eyes）**，精准契合 LIFE PACK 反内卷、吐槽系文案调性；拒绝千篇一律的大眼瞪视网红脸。
- **雕塑感发丝（Sculpted Hair Locks）**：发丝必须成束、边缘干净实心，**禁止出现散碎发丝或大面积遮脸雾气**，保证后期 `即梦 AI` 一键拆出背景层与透明主体层时边缘如刀切般干脆，2.5D 视差晃动毫无毛边。
- **手型防崩坏锁定**：明确提示采用 **简化的圆润盲盒/BJD 手办手型（simplified chubby vinyl toy hands with soft rounded fingers）**，避开写实五指关节带来的 AI 畸形风险。

---

## 二、阶段一（锁脸基建）：4 位核心 IP「16:9 标准三视图设定稿」完整提示词

> **必须先跑这 4 张图！**  
> 在专业生图网站生成并筛选出最满意的 4 张 `16:9` 正/侧/背三视图后，保存为本地母版文件（如 `ip_master_sprout.png`），后续制作任何单卡、双人互动卡都必须挂载对应母版图作为 **角色特征参考（`--cref` / 即梦参考图）**，才能保证整个图鉴 50~100 张卡“始终是同一位娃”。

---

### IP 01 · 🌱 芽芽（`sprout`）— 自然疗愈与松弛漫游担当 · 代表色 `#4ADE80`

- **视觉标签**：柔雾薄荷绿波波头 + 奶白垂耳嫩芽发箍 + 半透明露珠叶子耳饰 + 脏粉粗针织毛衣（胸口毛毡小嫩芽刺绣） + 背后绒球小挂饰 + 吐着半透明粉泡泡糖的半睁呆萌神态。

**English Prompt（16:9 Turnaround Sheet）**
```text
Character turnaround sheet of a 3.5-head chibi designer vinyl art toy girl named Sprout, showing three full-body views side-by-side: back view on the left, front view in the center, and side profile view on the right, standing symmetrically on a seamless warm oatmeal studio backdrop. Matte soft PVC vinyl skin with delicate peach blush on nose and cheeks, half-lidded relaxed daydreaming eyes, blowing a translucent pale pink bubblegum bubble. Sculpted chunky pastel mint-green bob hair with blunt bangs. Wearing a creamy-white 3D headband combining tiny upright sprout leaves and soft lop bunny ears, translucent green dewdrop-leaf resin earrings, an oversized dusty-rose chunky knit ribbed sweater with a tiny felt sprout emblem on the chest, a small fluffy pom-pom charm clipped at the back sweater hem, slouched cream knit socks, and pastel mint chunky sneakers. Simplified chubby vinyl toy hands, clean sculpted silhouettes, soft studio rim lighting, POP MART collectible figurine material quality, ultra-detailed knit and resin textures, no text, no watermark --ar 16:9 --stylize 150 --no 2d anime, thick outline, realistic human pores, messy stray hair, text
```

**中文提示词（即梦 AI · 选择 16:9 横版）**
```text
3D盲盒潮玩手办女孩三视图角色设定稿（命名为芽芽），画面从左到右并排展示同一角色的全身背面视图、正面视图、右侧面视图，站在干净统一的暖燕麦色影棚纯色背景中。3.5头身比例，高级哑光搪胶皮肤质感，鼻尖与脸颊轻扫柔蜜桃腮红，半睁眼皮的松弛发呆酷萌神态，嘴里吹着一颗半透明淡粉泡泡糖。雕塑感柔和薄荷绿短波波头齐刘海，头戴奶白色立体双叶小嫩芽配兔耳发箍，佩戴半透明浅绿露珠叶子树脂耳坠，身穿宽松脏粉色粗针织罗纹毛衣（胸前带极简毛毡小嫩芽图案，后下摆垂一颗迷你毛绒球小挂坠），搭奶白堆堆袜与浅薄荷绿厚底运动鞋。圆润简化的盲盒手型，清晰干脆的边缘轮廓，微缩真实毛衣针织纹理与半透明亚克力反光，柔美影棚轮廓光，顶级潮玩藏品质感，无文字无水印。
```

---

### IP 02 · 🎧 墨卷（`moko`）— 深夜独处与白噪音冥想担当 · 代表色 `#C084FC`

- **视觉标签**：炭黑碎盖雕塑短发配雾熏衣草挑染 + 珍珠银半透明暗紫猫耳头戴耳机 + 深藏青重磅连帽卫衣（口袋露半截发光小磁带机） + 背面可拆卸黑搪胶小猫尾挂带 + 黑白厚底帆布鞋 + 困倦又淡定的酷拽神态。

**English Prompt（16:9 Turnaround Sheet）**
```text
Character turnaround sheet of a 3.5-head chibi designer vinyl art toy character named Moko, showing three full-body views side-by-side: back view on the left, front view in the center, and side profile view on the right, standing cleanly on a seamless cool slate-beige studio backdrop. Matte smooth vinyl skin with subtle cool-toned cheek tint, half-lidded sleepy unbothered eyes with serene cool expression. Sculpted chunky charcoal-black short layered hair with subtle misty lavender inner streaks. Wearing pearl-silver and translucent smoky-purple retro over-ear headphones topped with sculpted translucent cat ears, an oversized deep slate-navy heavyweight cotton hoodie with a tiny glowing cassette player peeking out of the front pocket, charcoal cargo shorts, a detachable matte black vinyl cat-tail strap clipped at the back waist, ribbed ankle socks, and chunky black-and-white platform canvas sneakers. Simplified chubby art-toy hands, crisp studio softbox lighting, tactile fabric and frosted acrylic accents, designer collectible figure quality, no text --ar 16:9 --stylize 150 --no 2d, flat illustration, outline, messy hair strands, text, watermark
```

**中文提示词（即梦 AI · 选择 16:9 横版）**
```text
3D盲盒潮玩手办少年少女感中性角色三视图设定稿（命名为墨卷），从左至右并排展示全身背面、正面、右侧面三个标准视角，站在纯净无杂物的冷雾米灰影棚背景前。3.5头身潮玩比例，细腻哑光PVC搪胶肌肤，半睁眼皮带有困倦却毫不慌张的深夜松弛酷感。雕塑感炭黑色短碎发，内侧带隐约雾熏衣草紫挑染；头戴珍珠银与半透明熏衣草紫材质结合的复古猫耳头戴式耳机，身穿宽松深藏青重磅纯棉连帽卫衣（前袋露出一角微弱泛光的复古迷你磁带机）、深灰工装短裤，背后腰间挂着一根极简哑光黑软胶小猫尾挂饰，配中筒罗纹袜与黑白厚底帆布鞋。手部采用圆润光滑盲盒娃娃手型，柔光影棚高级布光，半透明亚克力反光与重磅棉织物肌理分明，无文字无水印。
```

---

### IP 03 · 🎀 狐不服（`foxton`）— 荒谬破局与嘴硬反内卷担当 · 代表色 `#FB923C`

- **视觉标签**：暖奶油金微卷狼尾短发（发尾挑染焦糖橘） + 毛绒陶土橘狐狸耳头饰 + **领口永远歪着一点点的深红丝绒蝴蝶结**（呼应 `playerLetter.ts` 彩蛋） + 半透明琥珀色星星墨镜挂衣领 + 象牙白灯芯绒夹克 + 背后蓬松奶尖小狐尾 + 傲娇斜睨眼神。

**English Prompt（16:9 Turnaround Sheet）**
```text
Character turnaround sheet of a 3.5-head chibi designer vinyl art toy character named Foxton, showing three full-body views side-by-side: back view on the left, front view in the center, and side profile view on the right, standing cleanly on a seamless warm sandstone studio backdrop. Matte vinyl PVC skin with soft coral nose blush, half-lidded sassy unimpressed side-glance eyes and a tiny stubborn pout. Sculpted chunky warm cream-blonde tousled wolf-cut bob hair with sunset-orange dipped ends. Wearing a plush terracotta-orange fox-ear headband, a vintage ivory corduroy cropped jacket over a cream tee, a noticeably crooked crimson velvet bowtie clipped slightly askew at the collar, translucent amber star-shaped mini sunglasses hooked on the pocket, tangerine-orange shorts, a fluffy cream-tipped fox tail charm attached cleanly at the back waist, striped crew socks, and retro cream-orange chunky skate sneakers. Simplified rounded vinyl toy hands, crisp studio rim lighting, tactile corduroy and jelly resin textures, POP MART collectible figurine aesthetic, no text --ar 16:9 --stylize 150 --no 2d, anime lineart, realistic skin, stray hair, text
```

**中文提示词（即梦 AI · 选择 16:9 横版）**
```text
3D盲盒潮玩手办角色三视图设定稿（命名为狐不服），左背、中正、右侧全身三视角并排站在纯净暖砂岩色影棚背景中。3.5头身比例，柔和哑光搪胶质感，半睁眼皮微斜睨的傲娇嘴硬神态、微鼓小嘴。雕塑感暖奶油金层次感短狼尾发，发梢挑染落日焦糖橘；头戴立体感陶土橘毛绒狐狸耳头箍，身穿复古象牙白细灯芯绒短夹克内搭白T恤，领口系着一枚故意歪斜一点的深红丝绒小领结，胸口别着一副半透明琥珀色迷你星星墨镜，搭亮橘色短裤，后腰缀有白尖蓬松橘狐尾挂饰，配条纹中筒袜与复古奶油橘厚底滑板鞋。简化圆润盲盒手型，灯芯绒与丝绒纹理细节丰富，无文字无水印。
```

---

### IP 04 · 🍄 蘑乐（`molo`）— 快乐甜品与社牛微善意担当 · 代表色 `#38BDF8`

- **视觉标签**：暖燕麦浅棕波浪短发 + 标志性天蓝奶白波点半透明果冻边大蘑菇贝雷帽 + 透明斜挎糖果小包 + 奶油黄背带短裤叠穿天蓝罗纹针织衫 + 厚底奶油玛丽珍鞋 + 半睁眼皮带一点满足贼笑的神态。

**English Prompt（16:9 Turnaround Sheet）**
```text
Character turnaround sheet of a 3.5-head chibi designer vinyl art toy character named Molo, showing three full-body views side-by-side: back view on the left, front view in the center, and side profile view on the right, standing cleanly on a seamless warm cream-taupe studio backdrop. Matte soft PVC vinyl skin with rosy apricot cheeks, half-lidded cheerful relaxed eyes and a subtle playful content smirk. Sculpted chunky warm oat-brown wavy bob hair. Wearing an oversized sculptural sky-blue (#38BDF8) and cream polka-dot mushroom beret with a translucent frosted jelly brim, clear iridescent star-candy resin earrings, butter-yellow corduroy overall shorts layered over a sky-blue ribbed knit sweater, a mini clear acrylic crossbody pouch holding tiny pastel candy charms, cozy knit socks, and chunky cream platform Mary Jane shoes. Simplified chubby art-toy hands, crisp sculpted shapes, tactile ribbed knit and translucent jelly resin material contrast, POP MART art toy finish, no text --ar 16:9 --stylize 150 --no 2d, flat vector, outline, messy strands, text, watermark
```

**中文提示词（即梦 AI · 选择 16:9 横版）**
```text
3D盲盒潮玩手办角色三视图设定稿（命名为蘑乐），画面从左到右展示背面、正面、右侧面全身三视图，置于纯净暖奶咖影棚纯色背景中。3.5头身比例，细腻哑光软胶皮肤与杏桃粉微醺腮红，半睁眼皮下带着一丝藏不住快乐的满足俏皮微笑。雕塑感暖燕麦棕蓬松微卷短发，头戴标志性的超大造型天蓝色带奶油白波点、帽檐镶半透明果冻材质的蘑菇贝雷帽，佩戴透明彩虹糖果星星树脂耳环，身穿奶油黄灯芯绒背带短裤叠穿天蓝色坑条针织毛衣，斜挎一只里面装着迷你彩色小糖果的透明亚克力迷你小包，配针织短袜与厚底奶油玛丽珍鞋。圆润简化手型，毛衣针织、灯芯绒与果冻透明件对比极强，收藏级手办光影质感，无文字无水印。
```

---

## 三、阶段二（批量产卡）：`3:4` 2.5D 藏卡万能公式与稀有度光影升级词

单卡画面必须严格匹配 `1080×1440 (3:4)` 分层与 UI 排版规范：

1. **核心构图模板（直接包裹单卡动作与场景）**：
```text
[角色与动作]: {IP参考锁定} {动作与交互道具描述}, full-body or 3/4 dynamic camera angle, positioned inside the upper-middle 22%-68% vertical safe zone, leaving at least 12% clean breathing space above ears/hat and around all edges for 2.5D parallax cutout. Crisp clean subject silhouette, zero smoke or foreground objects overlapping the character body.
[背景与留白]: {场景氛围描述}, dreamy shallow depth of field (f/2.0 bokeh), noticeably darker clean negative-space gradient in the lower 30% of the frame for card typography and bottom-left seal zone.
[材质与光影]: {稀有度光影修饰}, 3D designer collectible vinyl art toy aesthetics, matte PVC skin, micro-knitwear texture, translucent jelly resin accents, cinematic rim lighting separating character cleanly from background, Octane Render 8K toy photography finish, no text, no watermark, no card border --ar 3:4 --cref <母版三视图URL> --cw 85
```

2. **稀有度三级质感升级词库（直接填入 `{稀有度光影修饰}`）**：
   - **`common`（常规款 · 日常银灰微光）**：`natural soft window daylight or cozy street ambient light, subtle silver rim light, clean everyday editorial mood`
   - **`advanced`（进阶款 · 流金暖阳丁达尔）**：`golden hour warm Tyndall sunbeams, glowing amber rim highlight, rich cinematic shadow depth, slight iridescent foil gleam on accessories`
   - **`rare`（典藏款 · 珍珠蓝全息果冻限定）**：`dramatic dark cyan-indigo ambient lighting, pearlescent blue and holographic prism rim light bouncing off translucent jelly accessories, dreamy micro-stardust bokeh strictly behind the subject`

3. **双 IP 同框互动构图公式（用于组合奇遇卡）**：
   - 挂载 **2 张**对应 IP 的母版三视图作多角色参考（即梦 AI 支持上传双参考图并指定“左为X/右为Y”；Midjourney 可合并两张图拼接作为双 `--cref`）。
   - 核心空间提示词：
     `two distinct 3.5-head chibi vinyl toy characters interacting side-by-side inside the central 24%-68% safe zone, clear spatial separation from background, crisp distinct silhouettes between the two characters, lively playful height & gaze contrast`

---

## 四、阶段三（即拿即用）：结合项目 CSV 的 6 张样卡完整生图提示词

以下 6 组提示词严格取自 [LIFE_PACK_cards_2026-11-30.csv](file:///d:/myProject/抽卡项目/managment/data/imports/LIFE_PACK_cards_2026-11-30.csv)，覆盖**单人静态 / 单人动态 / 夜间 / 美食 / 双 IP 互动**全部典型卡片场景：

---

### 样卡 1：`LP-0101` 《丑饮料判官》（`foxton` 狐不服 · 城市夜色冷柜）

**English Prompt (`--ar 3:4`)**
```text
3.5-head chibi designer vinyl art toy character Foxton (warm cream-blonde hair with orange tips, terracotta fox-ear headband, crooked crimson velvet bowtie, ivory corduroy jacket, half-lidded sassy unimpressed eyes), standing inside a glowing late-night Japanese convenience store aisle, holding up a bizarre tilted soda bottle covered in chaotic graffiti stickers and glowing neon bubbles with both rounded vinyl hands, examining it skeptically. Subject framed cleanly in upper-middle 22%-68% zone with generous margin above fox ears. Soft f/1.8 bokeh background of brightly lit glass beverage refrigerators in glacier cyan and warm peach neon tones, lower 30% subtly darkened dark floor vignette for typography. Tactile matte PVC vinyl skin, crisp corduroy fabric and translucent glowing soda bottle reflections, strong cyan-pink rim light separating figure from background, Octane Render toy photography, no text, no watermark --ar 3:4 --cref <狐不服三视图URL> --cw 85
```

**中文提示词（即梦 AI · 勾选「参考狐不服三视图」· `3:4` 竖版）**
```text
参照狐不服三视图角色形象（奶油金橘挑染短发、陶土橘狐耳头箍、歪系深红丝绒领结、象牙白灯芯绒夹克、半睁眼皮傲娇挑剔眼神）。潮玩盲盒手办站在深夜微雨后的日系便利店饮料冷柜前，圆润可爱的手办双手斜斜举起一瓶贴满歪斜涂鸦贴纸、内部冒着霓虹发光气泡的古怪丑饮料，微微歪头一脸嫌弃又好奇地打量。角色全身偏中上处于画面 22%~68% 安全区，狐耳上方留有充分呼吸留白。背景为高度虚化的发光玻璃饮料冷柜，冰川青与蜜桃粉霓虹撞色光斑，画面下方三分之一自然暗角压暗以便排版。哑光搪胶肌肤与通透玻璃饮料瓶对比强烈，人物轮廓光清晰独立易于分层，无文字无边框。
```

---

### 样卡 2：`LP-0102` 《关机五分钟》（`moko` 墨卷 · `rare` 珍珠蓝限定感）

**English Prompt (`--ar 3:4`)**
```text
3.5-head chibi designer vinyl art toy character Moko (charcoal-black sculpted hair with lavender streaks, pearl-silver translucent cat-ear headphones, oversized navy hoodie, matte vinyl cat-tail strap), sitting cross-legged gently floating above a cozy dark floor-to-ceiling bedroom window sill, eyes peacefully closed, one chubby vinyl hand resting lightly on the glowing pearlescent-blue cat-ear headphone cup, surrounded by three tiny floating translucent crystal music notes behind the character. Subject centered cleanly in upper-middle 24%-68% vertical zone with full breathing margin. Deep space indigo night bedroom background with out-of-focus distant city starlights through rain-streaked glass, noticeably darker clean shadow area in lower 30%. Holographic pearl-blue moonlight rim light, frosted jelly headphone glow, rich tactile cotton hoodie texture, collectible limited edition figure vibe, crisp separable edges, no text --ar 3:4 --cref <墨卷三视图URL> --cw 85
```

**中文提示词（即梦 AI · 勾选「参考墨卷三视图」· `3:4` 竖版）**
```text
参照墨卷三视图角色形象（炭黑短发带雾紫挑染、珍珠银半透明猫耳耳机、深藏青连帽卫衣）。手办角色闭眼恬静地盘腿微悬浮在极简暗调深夜卧室的落地窗前，一只圆润手办小手轻轻搭在泛着珍珠蓝冷光的半透明猫耳耳机罩上，身体后侧飘浮着三枚微小的水晶折射音符。人物处于画面中上 24%~68% 安全区，头顶耳机上方留白充足。窗外是深空冷靛蓝夜色、轻微雨滴痕与失焦的城市星点光斑，画面下部 30% 自然柔和压暗。珍珠银白微光与体积蓝月光勾勒角色边缘，轮廓极度清晰独立，典藏级潮玩质感，无文字。
```

---

### 样卡 3：`LP-0105` 《一人火锅局》（`molo` 蘑乐 · 美食暖光治愈系）

**English Prompt (`--ar 3:4`)**
```text
3.5-head chibi designer vinyl art toy character Molo (oat-brown wavy bob, oversized sky-blue polka-dot mushroom beret with jelly brim, butter-yellow corduroy overalls over sky-blue sweater, clear candy pouch), sitting happily at a cozy wooden solo hotpot booth, holding tiny chopsticks cheerfully above a steaming miniature split red-and-cream spicy hotpot bowl with neat miniature dish plates on the table. Delicate curling steam rising softly behind the dishes without obscuring the character's crisp vinyl face or silhouette. Subject and mini hotpot table framed cleanly in upper-middle 22%-68% vertical zone with top breathing room above the mushroom hat. Warm blurred wood-paneled restaurant bokeh with glowing fairy lights, clean darker warm brown shadow gradient in lower 30%. Tomato-red and creamy butter warm lighting, high-detail miniature food and knitted sweater textures, POP MART photography style, no text --ar 3:4 --cref <蘑乐三视图URL> --cw 85
```

**中文提示词（即梦 AI · 勾选「参考蘑乐三视图」· `3:4` 竖版）**
```text
参照蘑乐三视图角色形象（天蓝奶油波点果冻边大蘑菇贝雷帽、奶油黄背带裤、天蓝毛衣）。潮玩手办得意又满足地独自坐在暖光木质一人食火锅隔间前，双手快乐地举着微缩木筷子夹向面前热气腾腾的迷你番茄白汤鸳鸯小火锅，小桌上摆满微缩蘸料碟。柔和水汽只轻轻升腾在背景与锅沿上方，不遮挡角色清晰干净的轮廓边缘；角色与小桌面紧凑落在画面中上 22%~68% 区域，蘑菇帽顶保留 12% 以上留白，下方三分之一木桌阴影柔和压暗。番茄红与奶油暖光调，微缩食物与哑光软胶质感极佳，无文字无水印。
```

---

### 样卡 4：`LP-0106` 《多坐一站路》（`sprout` 芽芽 · 落日橘×灰蓝城市漫游）

**English Prompt (`--ar 3:4`)**
```text
3.5-head chibi designer vinyl art toy character Sprout (pastel mint-green bob, cream sprout-and-bunny-ear headband, dusty-pink chunky knit sweater, pastel mint sneakers), wearing a tiny canvas crossbody bag, standing on tiptoes near a vintage city bus stop sign and peering curiously down an unfamiliar golden-hour street. Subject positioned cleanly in upper-middle 22%-68% zone with generous sky margin above the sprout leaves. Dreamy blurred city avenue lined with sycamore tree shadows and warm sunset-orange versus cool slate-blue twilight contrast, lower 30% asphalt cleanly darkened for UI safe area. Warm directional sunset rim light hitting the mint hair and translucent leaf earrings, crisp edge separation from background, designer vinyl toy art photography, no text --ar 3:4 --cref <芽芽三视图URL> --cw 85
```

**中文提示词（即梦 AI · 勾选「参考芽芽三视图」· `3:4` 竖版）**
```text
参照芽芽三视图角色形象（薄荷绿短波波头、奶白嫩芽兔耳发箍、脏粉粗针织毛衣、浅绿厚底鞋）。手办角色背着一只迷你帆布小斜挎包，站在老式城市公交站牌旁微微踮起脚尖，带着松弛好奇的眼神望向远处陌生街道。人物落在画面中上部 22%~68% 安全区，发顶嫩芽上方留出充足天空空间。背景是黄昏下虚化的梧桐树影长街，落日暖橘与建筑灰蓝撞色，画面下三分之一地面自然压暗留白。侧逆光金边勾勒出清晰干脆的手办轮廓与通透树脂耳饰反光，电影感浅景深，无文字。
```

---

### 样卡 5：`LP-0109` 《路人夸夸员》（`sprout` × `molo` 双 IP 互动同框）

**English Prompt (`--ar 3:4`)**
```text
Two 3.5-head chibi designer vinyl art toy characters interacting side-by-side: on the right, shy Sprout (mint bob, sprout-bunny headband, dusty-pink knit sweater) tiptoeing forward and holding out a tiny glowing translucent pastel star charm toward the camera with a subtle shy expression; on the left, cheerful Molo (sky-blue polka-dot mushroom beret, yellow corduroy overalls) playfully nudging Sprout's shoulder with a mischievous supportive smirk. Both figures cleanly framed inside the upper-middle 24%-68% vertical zone with clear margin around hats and ears. Sunny afternoon street corner with warm soft-focus pedestrian light bokeh in peach-pink and cream tones, lower 30% clean darkened sidewalk shadow. Crisp matte vinyl and chunky knitwear textures, bright afternoon rim light separating both silhouettes cleanly from background, collectible duo figurine photography, no text --ar 3:4
```

**中文提示词（即梦 AI · 同时上传「芽芽三视图 + 蘑乐三视图」作为双参考 · `3:4` 竖版）**
```text
参照上传的两位潮玩角色（右侧为芽芽：薄荷绿短发与嫩芽兔耳发箍、脏粉毛衣；左侧为蘑乐：天蓝波点大蘑菇帽、奶油黄背带裤）。两位 3.5 头身手办并肩互动同框：蘑乐一脸开心又带点坏笑地轻推芽芽的肩膀，略显害羞却真诚的芽芽踮起脚，用圆润手办小手把一颗微弱发光的半透明星星小吊坠递向镜头前。双人主体完整处于画面中上部 24%~68% 区域，帽子与耳朵上方留出充分空隙。背景是午后阳光下暖蜜桃粉与奶油白的柔焦街角光斑，底部 30% 干净压暗。双主角轮廓鲜明立体、互不粘连糊背景，高定盲盒双人合影质感，无文字。
```

---

### 样卡 6：`LP-0107` 《地标游客照》（`foxton` × `moko` 双 IP 反差同框）

**English Prompt (`--ar 3:4`)**
```text
Two 3.5-head chibi designer vinyl art toy characters taking an exaggerated tourist photo in front of a blurred miniature city landmark tower: on the center-left, Foxton (cream-orange hair, terracotta fox ears, crooked crimson bowtie, ivory corduroy jacket) striking an overly dramatic tourist V-sign pose holding a tiny extendable selfie stick; on the right, sleepy Moko (charcoal hair, smoky-purple cat-ear headphones, navy hoodie) standing effortlessly beside holding an iced coffee cup with half-lidded unbothered eyes. Both characters cleanly inside the upper-middle 22%-68% safe zone with ample sky space above fox ears. Bright clear azure sky and lemon-yellow noon sunlight bokeh across a city plaza, clean darker plaza shadow at the lower 30%. Tactile vinyl skin, translucent amber star glasses and corduroy details, vibrant sunny rim lighting with razor-clean cutout silhouette, no text --ar 3:4
```

**中文提示词（即梦 AI · 同时上传「狐不服三视图 + 墨卷三视图」作为双参考 · `3:4` 竖版）**
```text
参照上传的两位潮玩角色（左侧为狐不服：奶油橘挑染发、陶土橘狐耳、歪红丝绒领结、灯芯绒夹克；右侧为墨卷：炭黑短发、熏衣草紫猫耳耳机、深蓝卫衣）。两位 3.5 头身手办在晴空下的迷你城市地标广场前拍浮夸游客照：狐不服举着一根迷你自拍杆，摆出极其夸张的经典游客比耶姿势；旁边冷酷困倦的墨卷半睁着眼淡定端着一杯冰美式配合入镜，两人形成强烈喜剧反差。双角色完整处在画面中上 22%~68% 安全区，头顶保留充足晴空蓝留白，下三分之一地面温柔压暗。正午阳光、晴空蓝与柠檬黄撞色，高精盲盒材质纹理清晰，无文字。
```

---

## 五、主流专业生图平台实战参数对照表

| 平台 | 角色锁定方式 | 关键参数设置 | 后处理与导入 `managment` 衔接 |
| :--- | :--- | :--- | :--- |
| **Midjourney v6.1** | 阶段一产出 4 张 `--ar 16:9` 三视图后复制图链，单卡加 `--cref <URL>` | `--ar 3:4` · `--cw 80`（既锁脸又允许按卡面换微表情/动作）· `--stylize 150`（勿超 300 以免破坏盲盒比例） | 挑中最干净的一张直接 `Upscale (Subtle)` 导出，送入即梦 AI 做主体拆层 |
| **即梦 AI（推荐：锁脸+拆层一条龙）** | 在生图页上传对应 IP 的 `16:9` 三视图作为「参考图（人物特征/主体参考）」 | 选 **图片 3.0** 模型 · 比例选 `3:4` · 参考强度 `0.65~0.80`（保证五官服装不跑偏、动作能大幅改变） | 直接使用即梦 AI 的**智能抠图/分层工具**拆出带透明通道的 `subject.png` 与补全后的 `background.png` |
| **Flux.1 Pro / Nano Banana** | 挂载 IP-Adapter / Redux 角色特征节点（权重 `0.7~0.85`） | 分辨率预设 `1080×1440` 或 `960×1280` · 采样步数 `28~35` | 导出无损 PNG 后与 `CSV` 字段一一对应命名即可 |

### 通用反向提示词（Negative Prompt 必贴）

```text
2d anime, flat illustration, cel shading, thick black outline, ink drawing, realistic human skin pores, photorealistic hair strands, 5-finger uncanny hands, extra fingers, distorted limbs, text, signature, watermark, card border, holo frame, UI badges, heavy fog overlapping subject, cropped ears, cut off head
```

---

## 六、标准批量生产 SOP（推荐工作流）

1. **Step 1 · 锁定母版（仅需做 1 次）**：用第二章提示词在生图平台跑出 4 个 IP 的 `16:9` 标准三视图（对标图 2 的干净程度），各挑最完美的一版存档。
2. **Step 2 · 产卡 + 分层**：用第三、四章公式挂载对应母版三视图批量出 `3:4` 原图（单次 10 张小批验证），随后直接用即梦 AI 分出透明主体层与纯净背景层，按 `LP-0101` 等卡号命名。
3. **Step 3 · 一键进后台**：将分层图与 CSV 文本导入 `managment` 制作台，即可直接在前端 `TcgHoloCard`（WebGL 虹彩折射 + 左下角扇形长按解封）查看成品收藏质感。
