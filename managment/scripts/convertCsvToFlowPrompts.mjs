#!/usr/bin/env node
/**
 * LIFE PACK · CSV 提示词清洗与 Google Flow / 分层拆解批量转换脚本
 *
 * 功能：
 * 1. 读取原始卡片 CSV（支持含多行引号字段的 RFC 4180 CSV），兼容普通(L1)/高级(L2)/稀有(L3)全等级。
 * 2. 剔除冗余重复字段、工程元数据（像素尺寸、安全区百分比、3D参考说明、书名号标题、负面词大象效应），
 *    为每张卡生成 160~230 字左右的 Google Flow 专用精简正向提示词（支持双人互动、名场面、剪影、特写、远景等全部构图）。
 * 3. 自动输出每张卡在 Google Flow 中需要挂载的参考图清单（4大 IP 标准参考图 + 风格主图 + 可选名场面构图图）。
 * 4. 为每张卡同步生成「低级(2层) / 中级(3层) / 高级(3层+3D母版复用)」全套分层拆解提示词，并按当前卡片等级自动选中 activeSplitPrompt。
 * 5. 自动统计 3D 微缩台面复用聚类，输出带 UTF-8 BOM 的 Excel 友好型 CSV + JSON 生产清单。
 *
 * 用法：
 *   node scripts/convertCsvToFlowPrompts.mjs
 *   node scripts/convertCsvToFlowPrompts.mjs --input "path/to/in.csv" --output "path/to/out.csv"
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

// ============================================================================
// 1. 4 大 IP 精简视觉锚点与参考图配置（挂参考图后仅保留防漂移核心特征）
// ============================================================================
const CHARACTER_PROFILES = {
  lanmei: {
    id: 'lanmei',
    name: '蓝莓',
    shortAnchor:
      '深棕齐刘海短发、超大深蓝果霜蓝莓帽（顶部星形果脐与亮面帽檐）、冷感微抿嘴表情、链条透明圆包',
    materialNote: '果霜哑光、亮面帽檐、粗针织毛衣与透明亚克力材质对比',
    defaultExpression: '冷感微抿嘴（下压眉眼）',
    masterRig: 'models/masters/lanmei_rig_master.glb',
    refsSingle: ['refs/lanmei_front.png', 'refs/lanmei_3q.png'],
    refPrimary: 'refs/lanmei_front.png',
  },
  molo: {
    id: 'molo',
    name: '蘑乐',
    shortAnchor:
      '燕麦棕微卷短发、超大天蓝白波点果冻边蘑菇帽（顶部小菌柄）、半睁眼慵懒微笑、斜挎透明糖果包',
    materialNote: '哑光搪胶皮肤、半透明果冻帽檐、粗针织、灯芯绒与透明糖果包材质对比',
    defaultExpression: '半睁眼慵懒满足微笑',
    masterRig: 'models/masters/molo_rig_master.glb',
    refsSingle: ['refs/molo_front.png', 'refs/molo_3q.png'],
    refPrimary: 'refs/molo_front.png',
  },
  yunmeng: {
    id: 'yunmeng',
    name: '云梦',
    shortAnchor:
      '银白淡紫双麻花辫、超大蓬松白云帽（虹彩果冻边、垂坠小星星与顶部金色弯月）、紫眼温柔微笑、斜挎透明云朵包',
    materialNote: '哑光搪胶、蓬松云体、虹彩果冻、星光纱裙与透明云朵包柔光材质层次',
    defaultExpression: '温柔梦感微笑',
    masterRig: 'models/masters/yunmeng_rig_master.glb',
    refsSingle: ['refs/yunmeng_front.png', 'refs/yunmeng_3q.png'],
    refPrimary: 'refs/yunmeng_front.png',
  },
  shuidi: {
    id: 'shuidi',
    name: '水滴',
    shortAnchor:
      '银灰蓝顺直短波波头、超大半透明水母果冻帽（帽檐垂晶莹水滴）、半睁眼安静清冷神态、斜挎苔藓纸船玻璃瓶',
    materialNote: '半透明果冻、晶莹水滴、玻璃瓶微缩苔藓、粗针织与哑光搪胶清冷材质对比',
    defaultExpression: '半睁眼安静清冷神态',
    masterRig: 'models/masters/shuidi_rig_master.glb',
    refsSingle: ['refs/shuidi_front.png', 'refs/shuidi_3q.png'],
    refPrimary: 'refs/shuidi_front.png',
  },
};

const STYLE_MASTER_REF = 'refs/style_master_blueberry.png（统一盲盒光影与渲染质感主参考图）';

// 构图类型 -> 清晰、无冲突的镜头语言映射（彻底消除“特写+全身轮廓”自相矛盾）
const COMPOSITION_CAMERA_MAP = {
  居中立像: '竖版3:4平视全身构图，人物居中略偏上，帽子顶部到双脚完整入画',
  特写: '竖版3:4近景半身特写构图，面部表情与手持关键道具清晰居中偏上，帽子顶部完整不裁切',
  剪影背影: '竖版3:4逆光轮廓剪影构图，人物居中偏上，帽子与发丝边缘勾勒出柔和轮廓光',
  动态斜角: '竖版3:4低机位仰拍斜角动感构图，身体沿画面对角线舒展，帽顶完整入画',
  远景小人: '竖版3:4大场景远景构图，人物约占画面四分之一位于视觉焦点，强化微缩环境叙事感',
  框中框: '竖版3:4框中框层次构图，前景自然元素轻柔围合画面边缘，将视线聚焦到中景人物与核心道具',
  过肩主观: '竖版3:4过肩主观视角构图，人物肩背虚化在画面一侧前景，视线自然引向眼前核心场景',
  双人互动: '竖版3:4双人中景互动构图，两位手办角色左右呼应、视线交汇，位于画面中上部',
  名场面保原图构图: '竖版3:4经典电影感名场面致敬构图，保持电影镜头张力与原场景光影氛围，人物完整清晰居中偏上',
  S形纵深: '竖版3:4 S形纵深引导构图，路径或光影从右下向左上蜿蜒延展，人物位于画面中上部焦点',
  荷兰角: '竖版3:4轻度倾斜荷兰角构图，营造戏剧氛围与微缩空间张力，主体完整清晰居中偏上',
};

// ============================================================================
// 2. RFC 4180 CSV 解析与序列化
// ============================================================================
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQ = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQ = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQ = true;
      } else if (ch === ',') {
        row.push(cell);
        cell = '';
      } else if (ch === '\n') {
        row.push(cell.replace(/\r$/, ''));
        rows.push(row);
        row = [];
        cell = '';
      } else if (ch !== '\r') {
        cell += ch;
      }
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.replace(/\r$/, ''));
    rows.push(row);
  }
  if (rows.length === 0) return [];
  const headers = rows[0].map((h) => h.replace(/^\uFEFF/, '').trim());
  return rows
    .slice(1)
    .filter((r) => r.some((c) => c.trim().length > 0))
    .map((r) => {
      const obj = {};
      headers.forEach((h, idx) => {
        obj[h] = r[idx] ?? '';
      });
      return obj;
    });
}

function escapeCsvCell(val) {
  const str = String(val ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function serializeCsv(headers, rows) {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const r of rows) {
    lines.push(headers.map((h) => escapeCsvCell(r[h])).join(','));
  }
  // 写入 UTF-8 BOM，确保 Windows Excel 直接双击打开中文零乱码
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

// ============================================================================
// 3. 结构化解析：场景三层 / 动作清洗 / 3D 台面聚类
// ============================================================================
function parseBackgroundLayers(bgDesc = '') {
  const clean = bgDesc.replace(/^【[^】]+】\s*/, '').replace(/^保原图构图[，,]\s*/, '').trim();
  const fgMatch = clean.match(/前景[：:]\s*([^；;]+)/);
  const mgMatch = clean.match(/中景[：:]\s*([^；;]+)/);
  const bgMatch = clean.match(/远景[：:]\s*([^；;]+)/);
  const paletteMatch = clean.match(/配色[：:]\s*([^；;]+)/);
  const bottomMatch = clean.match(/底部30%[^；;]+/);

  return {
    foreground: fgMatch ? fgMatch[1].trim() : '',
    midground: mgMatch ? mgMatch[1].trim() : '',
    farground: bgMatch ? bgMatch[1].trim() : '',
    palette: paletteMatch ? paletteMatch[1].trim() : '',
    bottomDark: bottomMatch
      ? bottomMatch[0]
          .replace(/留文字|供卡面文字|用于文字/g, '自然压暗留空')
          .replace(/暗色渐变留白/g, '暗色自然压暗留空')
          .trim()
      : '底部30%由环境阴影自然压暗留空',
  };
}

/**
 * 清洗 actionDesign：
 * 1) 去除尾部模板废话（“xxx保留xxx眼神，按原事件动作完成核心行为”）
 * 2) 去除重复的机位参数、百分比安全区、无文字声明（这些统一在构图与约束段写一次即可）
 * 3) 清洗具体大数字（如“1342个小气泡” -> “大量半透明漂浮小气泡”，避免 AI 乱画数字文字）
 * 4) 双人卡自动拆开并明确绑定左右角色名，避免双人动作混淆
 */
function cleanActionText(actionDesign = '', char1, char2) {
  let text = actionDesign
    // 去掉尾部角色固定模板句
    .replace(/[；;，,]\s*(蓝莓|蘑乐|云梦|水滴)保留[^；;。]*按原事件动作完成核心行为[。.]?/g, '')
    .replace(/按原事件动作完成核心行为[。.]?/g, '')
    // 去掉开头孤立分号（如 LP-0296）
    .replace(/^[；;，,\s]+/, '')
    // 去掉混在动作里的机位与安全区参数（避免重复或冲突）
    .replace(/[，,]\s*(全身|平视|特写机位|剪影机位|逆光轮廓|低机位仰拍|身体沿对角线|远景|人物占画面四分之一|剪影可辨|框中框机位|过肩机位|人物居中偏上|人物背影在左|视线望向右方|双人互动构图|两人一高一矮视线反差|一老一少视线交汇|S形曲线纵深|S形纵深|轮廓清晰|剪影利落)(?=[，,；;。]|$)/g, '')
    .replace(/[，,]\s*(脸部?位于?上三分线交点|脸在上三分线交点|眼睛落在上三分线|占据画面中上?[\d%~～\-]+区|主体位于画面[\d%~～\-]+纵向安全区|图内无文字|无水印|光泽的?温暖色彩|光泽感[^，,；;]+配色)/g, '')
    // 把容易诱发画数字的大数字替换成自然视觉词（避免出现“飘着成片漂浮”）
    .replace(/飘着\d{3,4}个/g, '飘满成片')
    .replace(/\b\d{3,4}个/g, '成片')
    .replace(/[，,]{2,}/g, '，')
    .replace(/[；;]{2,}/g, '；')
    .replace(/^[，,；;\s]+|[，,；;\s]+$/g, '')
    .trim();

  // 双人卡动作分句绑定角色
  if (char2 && text.includes('；')) {
    const parts = text
      .split(/[；;]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length >= 2) {
      const p1 = parts[0].startsWith(char1.name) ? parts[0] : `左侧${char1.name}${parts[0]}`;
      const p2 = parts[1].startsWith(char2.name) ? parts[1] : `右侧${char2.name}${parts[1]}`;
      text = `${p1}，${p2}${parts.length > 2 ? '，' + parts.slice(2).join('，') : ''}`;
    }
  } else if (char2 && !text.includes(char1.name) && !text.includes(char2.name)) {
    text = `${char1.name}与${char2.name}${text}`;
  }

  return text;
}

function cleanLayerFragment(str = '') {
  return str
    .replace(/[，,]\s*(暖调虚化|低饱和虚化|低饱和|虚化于画面下缘|虚化于镜头前缘|虚化于画面左下角|虚化于画面右下角|柔焦)\s*$/g, '')
    .replace(/[，,]{2,}/g, '，')
    .trim();
}

/**
 * 判断卡片是否包含容易触发 AI 生成乱码文字的道具（纸张、券、书、菜单、路牌、屏幕等）
 */
function hasTextBearingProp(text) {
  return /(通知书|补偿券|笔记本|圣诞卡|手写|菜单|路牌|信纸|纸条|明信片|日记|写字|书页|账单|车票|电影票|牌子|黑板|手机屏|电脑屏|便利贴)/.test(
    text
  );
}

/**
 * 归一化卡片等级：L1_common / L2_advanced / L3_rare
 */
function normalizeTierBucket(row) {
  const raw = `${row.tier || ''} ${row.tierLevel || ''} ${row.tierNameZh || ''} ${row.productionLevel || ''}`.toLowerCase();
  if (raw.includes('l1') || raw.includes('common') || raw.includes('普通')) {
    return {
      key: 'L1_common',
      label: '低级/普通（2层：背景+主体）',
      layerCount: 2,
      needs3d: false,
      expectedFiles: 'background.png, subject.png',
    };
  }
  if (raw.includes('l2') || raw.includes('advanced') || raw.includes('高级') || raw.includes('uncommon')) {
    return {
      key: 'L2_advanced',
      label: '中级/高级（3层：背景+中景道具+主体）',
      layerCount: 3,
      needs3d: false,
      expectedFiles: 'background.png, midground.png, subject.png',
    };
  }
  return {
    key: 'L3_rare',
    label: '高级/稀有（3层+3D模型）',
    layerCount: 3,
    needs3d: String(row.requires3DModel).toLowerCase() !== 'false',
    expectedFiles: 'background.png, midground.png, subject.png, model.glb',
  };
}

/**
 * 为 3D 稀有卡自动聚类推荐可复用的公共微缩台面模板，大幅降低逐卡建场景成本
 */
function classifyReusableDiorama(row, bgLayers) {
  const full = `${row.title} ${row.category} ${bgLayers.midground} ${bgLayers.farground} ${row.actionDesign}`;
  if (/(书桌|台灯|笔记本|写字|复职|办公|电脑|键盘|作业)/.test(full)) {
    return 'diorama_desk（复用现有冬夜书桌台面 diorama-desk.glb，减面至3~5万面后按背景灯光变色复用）';
  }
  if (/(火锅|餐桌|饭桌|小餐馆|咖啡馆|餐厅|饭馆|吃饭|烤肉|面馆|奶茶|甜品)/.test(full)) {
    return 'diorama_dining_table（公共木质餐桌/咖啡桌台面模板，按卡片更换桌上食物小道具）';
  }
  if (/(沙发|客厅|电视|卧室|床头|房间|被子|病房|地毯|家里)/.test(full)) {
    return 'diorama_cozy_room（公共温馨客厅/卧室地台模板，按卡片切换灯光色温与抱枕/台灯小件）';
  }
  if (/(窗台|落地窗|阳台|窗边|雨滴|夜空|月亮|星空)/.test(full)) {
    return 'diorama_window_sill（公共落地窗/窗台夜景微缩台面模板）';
  }
  if (/(红毯|舞台|影院|奖杯|聚光灯|幕布|电影)/.test(full)) {
    return 'diorama_mini_stage（公共迷你聚光灯红毯/舞台展台模板）';
  }
  if (/(车站|公交|末班车|地铁|火车|站台|车厢|街道|路灯|马路|街头|门外)/.test(full)) {
    return 'diorama_city_street（公共城市街角/站台微缩地台模板）';
  }
  if (/(山巅|沙漠|屋顶|天空|公园|草坪|海边|树林|花园|户外|小径)/.test(full)) {
    return 'diorama_nature_terrace（公共自然草地/云端/山岩微缩地台模板）';
  }
  return 'diorama_universal_acrylic（公共极简光环亚克力展台模板 + 卡面氛围背景光）';
}

/**
 * 提取需要独立低模（图生低模 3k~8k 面）生成的小道具提示
 */
function extractKeyPropsHint(actionClean, bgLayers) {
  const candidates = [];
  const dict = [
    '筷子', '鸳鸯锅', '蘸料小碟', '抱枕', '复古电视', '复职通知书', '金色徽章', '热茶杯',
    '金色奖杯', '微型红毯', '圣诞卡', '钢笔', '迷你圣诞树', '半透明耳机', '水晶音符',
    '金色补偿券', '老式收音机', '迷你路牌', '笔记本', '鲜花花束', '热饮杯', '手机',
    '纸飞机', '行李车', '书本堆', '旧电视', '气球彩带', '迷你长剑', '紧箍咒', '熊猫马甲',
    '吉他', '相机', '雨伞', '蛋糕', '咖啡杯', '冰激凌', '礼盒', '灯笼', '吉他', '麦克风',
  ];
  const combined = `${actionClean} ${bgLayers.foreground} ${bgLayers.midground}`;
  for (const item of dict) {
    if (combined.includes(item) && !candidates.includes(item)) {
      candidates.push(item);
    }
  }
  if (candidates.length === 0) {
    return '按中景画面提取 1~2 件核心手持/桌面小道具（图生低模 3k~6k 面）';
  }
  return candidates.slice(0, 5).join('、');
}

// ============================================================================
// 4. 构建每张卡片的精简 Flow 正向提示词 + 参考图清单 + 三档分层拆解提示词
// ============================================================================
function buildCardConversion(row) {
  const char1 = CHARACTER_PROFILES[row.characterId] || CHARACTER_PROFILES.molo;
  const char2 = row.secondaryCharacterIds
    ? CHARACTER_PROFILES[row.secondaryCharacterIds.split(',')[0].trim()] || null
    : null;

  const bgLayers = parseBackgroundLayers(row.backgroundDesc);
  const actionClean = cleanActionText(row.actionDesign, char1, char2);
  const tierBucket = normalizeTierBucket(row);
  const cameraPhrase =
    COMPOSITION_CAMERA_MAP[row.compositionType] ||
    `竖版3:4${row.cameraAngle || '平视构图'}，帽顶完整不裁切`;

  // ---------- A. Google Flow 参考图挂载清单 ----------
  const refList = [];
  if (char2) {
    refList.push(`${char1.refPrimary}（主角${char1.name}标准参考图）`);
    refList.push(`${char2.refPrimary}（同伴${char2.name}标准参考图）`);
  } else {
    refList.push(`${char1.refsSingle[0]}（${char1.name}正面标准图）`);
    refList.push(`${char1.refsSingle[1]}（${char1.name}3/4侧面参考图）`);
  }
  refList.push(STYLE_MASTER_REF);
  if (row.compositionType === '名场面保原图构图') {
    refList.push(`refs/scene_${row.cardCode.toLowerCase()}.png（可选：名场面原图构图光影参考）`);
  }

  // ---------- B. 精简 Google Flow 正向提示词（~230-310字，高信噪比、无重复、无工程噪声） ----------
  const refLockLine = char2
    ? `严格保持两张参考图中3.5头身潮玩手办的外观——左侧${char1.name}（${char1.shortAnchor}），右侧${char2.name}（${char2.shortAnchor}）；单幅电影感3D盲盒微缩场景，非设定稿、无分格、无白底。`
    : `严格保持参考图中3.5头身潮玩手办${char1.name}的外观细节（${char1.shortAnchor}）；单幅电影感3D盲盒微缩场景，仅此一个角色，非设定稿、无分格、无白底。`;

  // 构图与主体动作（仅陈述一次，不再与中景重复）
  const subjectActionLine = `构图与动作：${cameraPhrase}；${actionClean}。`;

  // 空间分层（直接提供前景虚化点缀 + 远景柔焦环境，避免重复中景动作）
  const fgClean = cleanLayerFragment(bgLayers.foreground);
  const bgClean = cleanLayerFragment(bgLayers.farground);
  const fgPart = fgClean ? `前景虚化：${fgClean}；` : '';
  const bgPart = bgClean ? `远景柔焦：${bgClean}。` : '';
  const sceneLayerLine = `空间层次：${fgPart}${bgPart}`;

  // 材质与光影配色
  const palettePhrase = bgLayers.palette ? `${bgLayers.palette}为主色调，` : '';
  const lightingLine = `质感与光影：Pop Mart潮玩级C4D/Octane渲染，${char1.materialNote}；${palettePhrase}柔和电影主光配精致轮廓光，浅景深且主体锐利通透。`;

  // 干净画面约束（正向表述为主）
  const propTextGuard = hasTextBearingProp(`${actionClean} ${bgLayers.midground} ${bgLayers.foreground}`)
    ? '，纸面/牌面/屏幕留白或抽象虚化'
    : '';
  const cleanConstraintLine = `构图留白：${bgLayers.bottomDark}${propTextGuard}；纯画面，无文字、数字、水印、Logo及边框。`;

  const flowPromptZh = [
    refLockLine,
    subjectActionLine,
    sceneLayerLine,
    lightingLine,
    cleanConstraintLine,
  ].join('\n');

  // ---------- C. 三档不同等级的分层拆解提示词（Nano Banana 3 / 图像拆层专用） ----------
  const subjectLabel = char2
    ? `${char1.name}与${char2.name}两位潮玩手办角色主体（含完整帽子、发丝、随身包与手中道具）`
    : `潮玩手办角色${char1.name}主体（含完整帽子、果冻边、发丝、随身包及手中紧握的关键小道具）`;

  const midgroundElements = bgLayers.foreground || '前景虚化小道具、光斑与环境氛围粒子';
  const fargroundElements = bgLayers.farground || '原始环境远景与柔焦灯光';

  // 1) 低级 / 普通卡：2 层拆解（L0 背景 + L2 透明角色主体）
  const splitPromptLow = [
    `【普通卡 2层拆解 · 保持与原图100%相同分辨率与像素坐标，严禁重绘角色或改变透视】`,
    `1) 主体层 subject.png（透明RGBA PNG）：精准分离${subjectLabel}，保留半透明帽檐/包具质感，边缘干净无白边无残影，其余全部透明。`,
    `2) 背景层 background.png（不透明PNG）：彻底移除角色主体，并依据周围环境（${fargroundElements}）与地面/桌面透视自然补全角色身后空缺，完整保留原光影与底部30%暗色压暗区。`,
  ].join('\n');

  // 2) 中级 / 高级卡：3 层拆解（L0 纯净背景 + L1 中景悬浮道具层 + L2 透明角色主体）
  const splitPromptMid = [
    `【高级卡 3层拆解 · 100%对齐原图像素坐标与分辨率，用于2.5D视差悬浮卡】`,
    `1) 角色核心层 subject.png（透明RGBA PNG）：精准抠出${subjectLabel}，边缘锐利洁净，其余全透明。`,
    `2) 中景悬浮层 midground.png（透明RGBA PNG）：单独提取画面中可与角色拉开前后景深的元素——「${midgroundElements}」（以及环绕角色的漂浮光粒/蒸汽/彩带/前景框边），保持原位置与虚化半透明过渡，其余全透明。`,
    `3) 纯净远景底图 background.png（不透明PNG）：移除角色主体与上述前景悬浮元素，智能补全被遮挡的中远景环境（${fargroundElements}），保留原色调与底部30%暗色压暗留白区。`,
  ].join('\n');

  // 3) 高级 / 稀有 3D 卡：3 层 2D 拆解 + 3D 模块化复用工单
  const reusableDiorama = classifyReusableDiorama(row, bgLayers);
  const keyPropsHint = extractKeyPropsHint(actionClean, bgLayers);
  const rigList = char2
    ? `${char1.masterRig} + ${char2.masterRig}`
    : char1.masterRig;

  const splitPromptHigh = [
    `【稀有3D卡 3层2D拆解 + 3D母版复用工单】`,
    `[2D 三层拆解（同高级卡标准，100%像素坐标对齐）]`,
    `- L2 subject.png：精准提取${subjectLabel}（透明RGBA）。`,
    `- L1 midground.png：单独提取「${midgroundElements}」与前景氛围粒子（透明RGBA）。`,
    `- L0 background.png：移除主体与中景悬浮件，智能补全「${fargroundElements}」并保留底部30%暗色渐变（同时作为3D舞台氛围背景图）。`,
    `[3D 模块化商用生产单（禁止整张图从零跑150万面高模！）]`,
    `- 角色母版复用：${rigList}（2~3万四边面低模骨骼母版）`,
    `- 姿势与表情：Blender 骨骼库摆拍「${actionClean.slice(0, 60)}」；表情贴图/形态键「${char1.defaultExpression}${char2 ? ' / ' + char2.defaultExpression : ''}」`,
    `- 独立小道具（混元图生低模 V3.0，每件 3k~6k 面 + UV + 纹理绘制）：${keyPropsHint}`,
    `- 3D 台面底座复用：${reusableDiorama}`,
    `- 最终导出规范：Draco + WebP 压缩单卡 model.glb ≤ 3.5MB，投放到 public/cards/${row.cardCode.toLowerCase()}/model.glb`,
  ].join('\n');

  const activeSplitPrompt =
    tierBucket.key === 'L1_common'
      ? splitPromptLow
      : tierBucket.key === 'L2_advanced'
      ? splitPromptMid
      : splitPromptHigh;

  const origLen = (row.imagePrompt || '').length;
  const cleanLen = flowPromptZh.length;

  return {
    record: {
      cardCode: row.cardCode,
      title: row.title,
      category: row.category,
      tier: row.tier,
      tierLevel: row.tierLevel || row.productionLevel || '',
      tierNameZh: row.tierNameZh || '',
      layerStrategy: tierBucket.label,
      requires3DModel: tierBucket.needs3d ? 'true' : 'false',
      characterId: char1.id,
      characterName: char1.name,
      secondaryCharacterIds: char2 ? char2.id : '',
      secondaryCharacterNames: char2 ? char2.name : '',
      compositionType: row.compositionType,
      referenceCount: refList.length,
      referenceImages: refList.join(' | '),
      flowPromptZh,
      activeSplitPrompt,
      splitPrompt_Low_2Layer: splitPromptLow,
      splitPrompt_Mid_3Layer: splitPromptMid,
      splitPrompt_High_3D: splitPromptHigh,
      reusableDioramaTemplate: reusableDiorama.split('（')[0],
      key3DProps: keyPropsHint,
      outputAssetDir: `public/cards/${row.cardCode.toLowerCase()}/`,
      expectedFiles: tierBucket.expectedFiles,
      originalPromptLength: origLen,
      cleanedPromptLength: cleanLen,
      compressionRatio: origLen > 0 ? `${Math.round((1 - cleanLen / origLen) * 100)}%` : '0%',
    },
    dioramaKey: reusableDiorama.split('（')[0],
  };
}

// ============================================================================
// 5. CLI 参数解析与执行入口
// ============================================================================
function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--input' && argv[i + 1]) args.input = argv[++i];
    else if (argv[i] === '--output' && argv[i + 1]) args.output = argv[++i];
    else if (argv[i] === '--json' && argv[i + 1]) args.json = argv[++i];
  }
  return args;
}

function main() {
  const cli = parseArgs(process.argv.slice(2));
  const inputPath = cli.input
    ? path.resolve(cli.input)
    : path.join(ROOT_DIR, 'data', 'imports', 'LIFE_PACK_3D-modeling-required_137_2026-12-09.csv');
  const outputPath = cli.output
    ? path.resolve(cli.output)
    : path.join(ROOT_DIR, 'data', 'exports', 'LIFE_PACK_flow_prompts_ready_137.csv');
  const jsonPath = cli.json
    ? path.resolve(cli.json)
    : path.join(ROOT_DIR, 'data', 'exports', 'LIFE_PACK_flow_prompts_ready_137.json');

  if (!fs.existsSync(inputPath)) {
    console.error(`[convertCsvToFlowPrompts] 输入文件不存在: ${inputPath}`);
    process.exit(1);
  }

  const rawText = fs.readFileSync(inputPath, 'utf8');
  const inputRows = parseCsv(rawText);

  const converted = [];
  const dioramaStats = {};
  const charStats = {};
  let totalOrigLen = 0;
  let totalCleanLen = 0;

  for (const row of inputRows) {
    const { record, dioramaKey } = buildCardConversion(row);
    converted.push(record);
    dioramaStats[dioramaKey] = (dioramaStats[dioramaKey] || 0) + 1;
    const cKey = record.secondaryCharacterIds
      ? `${record.characterName}+${record.secondaryCharacterNames}`
      : record.characterName;
    charStats[cKey] = (charStats[cKey] || 0) + 1;
    totalOrigLen += record.originalPromptLength;
    totalCleanLen += record.cleanedPromptLength;
  }

  const headers = [
    'cardCode',
    'title',
    'category',
    'tier',
    'tierLevel',
    'tierNameZh',
    'layerStrategy',
    'requires3DModel',
    'characterId',
    'characterName',
    'secondaryCharacterIds',
    'secondaryCharacterNames',
    'compositionType',
    'referenceCount',
    'referenceImages',
    'flowPromptZh',
    'activeSplitPrompt',
    'splitPrompt_Low_2Layer',
    'splitPrompt_Mid_3Layer',
    'splitPrompt_High_3D',
    'reusableDioramaTemplate',
    'key3DProps',
    'outputAssetDir',
    'expectedFiles',
    'originalPromptLength',
    'cleanedPromptLength',
    'compressionRatio',
  ];

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, serializeCsv(headers, converted), 'utf8');

  const avgOrig = Math.round(totalOrigLen / Math.max(1, converted.length));
  const avgClean = Math.round(totalCleanLen / Math.max(1, converted.length));
  const avgReduction = Math.round((1 - avgClean / Math.max(1, avgOrig)) * 100);

  const summary = {
    generatedAt: new Date().toISOString(),
    sourceFile: inputPath,
    outputCsv: outputPath,
    totalCards: converted.length,
    averagePromptChars: {
      before: avgOrig,
      after: avgClean,
      reductionPercent: `${avgReduction}%`,
    },
    characterBreakdown: charStats,
    reusable3DDioramaClusters: dioramaStats,
    items: converted,
  };
  fs.writeFileSync(jsonPath, JSON.stringify(summary, null, 2), 'utf8');

  console.log(`✅ 转换完成！共清洗 ${converted.length} 张卡片`);
  console.log(`📉 平均提示词长度：${avgOrig} 字 -> ${avgClean} 字（精简 ${avgReduction}%）`);
  console.log(`📦 输出 CSV（含 UTF-8 BOM）：${outputPath}`);
  console.log(`🧾 输出 JSON 生产清单：${jsonPath}`);
  console.log(`🏛️ 3D 公共台面复用聚类统计：`, dioramaStats);
  console.log(`🎭 角色分布（含双人卡）：`, charStats);
}

main();
