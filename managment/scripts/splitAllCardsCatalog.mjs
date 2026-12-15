#!/usr/bin/env node
/**
 * LIFE PACK · 816 张全量卡片拆分脚本（双表分离 + 画风梯度 + 无角色信物卡 + Google Flow 生图/分层规范）
 *
 * 输入：
 *   - data/imports/LIFE_PACK_all-cards_7-columns_2026-12-10.csv (816 张全量表)
 *   - data/imports/LIFE_PACK_3D-modeling-required_137_2026-12-09.csv (可选：137 张稀有卡富字段增强源)
 *
 * 输出（均带 UTF-8 BOM，Windows Excel 直接打开零乱码）：
 *   1) data/exports/LIFE_PACK_cards_attributes_816.csv
 *      -> 纯卡片基础属性表，字段直连 managment 管理台（categoryId/frameTemplateId/packId/scene3dTemplateId/task/recordPrompt 等）
 *   2) data/exports/LIFE_PACK_flow_image_prompts_816.csv
 *      -> 纯 Google Flow 批量生图与分层拆解表（按 L1/L2/L3 区分画风、区分配角与无角色静物/场景卡、含参考图清单、分步拆层提示词与标准文件命名）
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

// ============================================================================
// 1. 角色、类别、画风与模板映射配置
// ============================================================================
const CHAR_NAME_TO_ID = {
  蓝莓: 'lanmei',
  蘑乐: 'molo',
  云梦: 'yunmeng',
  水滴: 'shuidi',
};

const CHARACTER_PROFILES = {
  lanmei: {
    id: 'lanmei',
    name: '蓝莓',
    mbti: 'INTJ',
    anchor2D: '齐刘海深棕短发、标志性深蓝大蓝莓果霜帽、冷感微抿嘴神态、深蓝针织衫与小圆包',
    anchor3D: '深棕齐刘海短发、超大深蓝果霜蓝莓帽（顶部星形果脐与亮面帽檐）、冷感微抿嘴表情、链条透明圆包',
    material3D: '果霜哑光、亮面帽檐、粗针织毛衣与透明亚克力材质对比',
    refL1: 'refs/2d_storybook/lanmei_ref.png',
    refL2: 'refs/25d_cinematic/lanmei_ref.png',
    refL3Front: 'refs/3d_blindbox/lanmei_front.png',
    refL3Side: 'refs/3d_blindbox/lanmei_3q.png',
    tonePalette: '深海蓝 + 暖金米白',
  },
  molo: {
    id: 'molo',
    name: '蘑乐',
    mbti: 'ESFP',
    anchor2D: '燕麦棕蓬松微卷短发、标志性天蓝白波点大蘑菇帽、半睁眼慵懒微笑、奶油黄背带裤与糖果斜挎包',
    anchor3D: '燕麦棕微卷短发、超大天蓝白波点果冻边蘑菇帽（顶部小菌柄）、半睁眼慵懒微笑、斜挎透明糖果包',
    material3D: '哑光搪胶皮肤、半透明果冻帽檐、粗针织、灯芯绒与透明糖果包材质对比',
    refL1: 'refs/2d_storybook/molo_ref.png',
    refL2: 'refs/25d_cinematic/molo_ref.png',
    refL3Front: 'refs/3d_blindbox/molo_front.png',
    refL3Side: 'refs/3d_blindbox/molo_3q.png',
    tonePalette: '奶油黄 + 天空蓝',
  },
  yunmeng: {
    id: 'yunmeng',
    name: '云梦',
    mbti: 'INFP',
    anchor2D: '银白淡紫双麻花辫、标志性蓬松白云帽（带金色小弯月与垂坠星星）、温柔浅笑、淡紫层叠裙',
    anchor3D: '银白淡紫双麻花辫、超大蓬松白云帽（虹彩果冻边、垂坠小星星与顶部金色弯月）、紫眼温柔微笑、斜挎透明云朵包',
    material3D: '哑光搪胶、蓬松云体、虹彩果冻、星光纱裙与透明云朵包柔光材质层次',
    refL1: 'refs/2d_storybook/yunmeng_ref.png',
    refL2: 'refs/25d_cinematic/yunmeng_ref.png',
    refL3Front: 'refs/3d_blindbox/yunmeng_front.png',
    refL3Side: 'refs/3d_blindbox/yunmeng_3q.png',
    tonePalette: '梦幻淡紫 + 月光暖金',
  },
  shuidi: {
    id: 'shuidi',
    name: '水滴',
    mbti: 'ISFP',
    anchor2D: '银灰蓝顺直短波波头、标志性半透明水母果冻帽、安静清冷眼神、浅蓝针织衣与小玻璃瓶挂饰',
    anchor3D: '银灰蓝顺直短波波头、超大半透明水母果冻帽（帽檐垂晶莹水滴）、半睁眼安静清冷神态、斜挎苔藓纸船玻璃瓶',
    material3D: '半透明果冻、晶莹水滴、玻璃瓶微缩苔藓、粗针织与哑光搪胶清冷材质对比',
    refL1: 'refs/2d_storybook/shuidi_ref.png',
    refL2: 'refs/25d_cinematic/shuidi_ref.png',
    refL3Front: 'refs/3d_blindbox/shuidi_front.png',
    refL3Side: 'refs/3d_blindbox/shuidi_3q.png',
    tonePalette: '雾霭冰蓝 + 浅苔绿',
  },
};

const CATEGORY_META = {
  food: {
    id: 'category-food',
    zh: '食物',
    seriesId: 'series-life-moments',
    defaultScene: '暖光治愈的街角小店或木质餐桌，热气轻盈升腾',
    defaultPalette: '暖橙奶油 + 焦糖木棕',
    defaultMidground: '轻薄白色热气、漂浮香料光点与虚化前景餐具边缘',
    defaultLocation: 'INDOOR',
    defaultMinutes: 25,
    recordPrompt: '拍下这口味道，写一句给今天味蕾的简短点评：',
  },
  night: {
    id: 'category-night',
    zh: '夜间',
    seriesId: 'series-night',
    defaultScene: '静谧温柔的深夜房间与落地窗外微亮的城市夜色',
    defaultPalette: '深空靛蓝 + 暖黄小夜灯',
    defaultMidground: '柔和月光尘埃、微光漂浮光斑与前景虚化窗帘/窗框边缘',
    defaultLocation: 'INDOOR',
    defaultMinutes: 15,
    recordPrompt: '夜深安静下来时，此刻脑袋里最想留住的一个念头是什么？',
  },
  travel: {
    id: 'category-travel',
    zh: '出行',
    seriesId: 'series-life-moments',
    defaultScene: '充满呼吸感的城市街角、站台或公园微风小径，光线通透',
    defaultPalette: '晴空淡蓝 + 落日暖金',
    defaultMidground: '随风轻飘的树叶/云影光斑与前景虚化街角栏杆',
    defaultLocation: 'OUTDOOR',
    defaultMinutes: 20,
    recordPrompt: '上传路上随手拍的一帧画面，记下这个瞬间的小发现：',
  },
  social: {
    id: 'category-social',
    zh: '社交',
    seriesId: 'series-life-moments',
    defaultScene: '轻松自在的暖光咖啡馆、书店角落或温馨聚会桌面',
    defaultPalette: '蜜桃暖阳 + 奶油米白',
    defaultMidground: '暖色星尘光斑、彩带气泡与前景虚化杯沿/花束',
    defaultLocation: 'ANY',
    defaultMinutes: 15,
    recordPrompt: '这次小小的连接或互动里，哪一句对话让你嘴角上扬了？',
  },
  self: {
    id: 'category-self',
    zh: '自我',
    seriesId: 'series-life-moments',
    defaultScene: '安静私密的书桌角落、窗边单人沙发或日光洒入的地板',
    defaultPalette: '松弛鼠尾草绿 + 柔和晨光白',
    defaultMidground: '纸页微光、柔焦植物枝叶与柔和光晕粒子',
    defaultLocation: 'INDOOR',
    defaultMinutes: 15,
    recordPrompt: '照顾好自己这一刻，想对今天的自己说哪一句肯定？',
  },
  emotion: {
    id: 'category-emotion',
    zh: '情绪',
    seriesId: 'series-life-moments',
    defaultScene: '富有情绪包容感的治愈微光空间，冷暖光自然交融',
    defaultPalette: '温柔晚霞粉紫 + 深夜微光金',
    defaultMidground: '晶莹漂浮光粒、轻柔星芒光晕与虚化前景物件边角',
    defaultLocation: 'ANY',
    defaultMinutes: 10,
    recordPrompt: '把此刻的情绪装进这张卡里，写一句给自己的暗号：',
  },
};

const TIER_META = {
  common: {
    level: 'L1',
    zh: '普通',
    frameTemplateId: 'frame-silver',
    artStyleKey: 'L1_storybook_2d',
    artStyleName: 'L1 治愈绘本微肌理插画（2D柔和手绘水粉）',
    styleRef: 'refs/styles/style_L1_storybook_master.png',
    layerCount: 2,
    requires3D: false,
  },
  advanced: {
    level: 'L2',
    zh: '高级',
    frameTemplateId: 'frame-gold',
    artStyleKey: 'L2_cinematic_25d',
    artStyleName: 'L2 电影感精致厚涂光影（2.5D强景深插画）',
    styleRef: 'refs/styles/style_L2_cinematic_master.png',
    layerCount: 3,
    requires3D: false,
  },
  rare: {
    level: 'L3',
    zh: '稀有',
    frameTemplateId: 'frame-pearl-blue',
    artStyleKey: 'L3_blindbox_3d',
    artStyleName: 'L3 Pop Mart级C4D潮玩盲盒（3D手办微缩渲染）',
    styleRef: 'refs/styles/style_L3_blindbox_blueberry.png',
    layerCount: 3,
    requires3D: true,
  },
};

const COMPOSITION_CAMERA_MAP = {
  居中立像: '竖版3:4平视全身构图，人物居中略偏上，帽子顶部到双脚完整入画',
  特写: '竖版3:4近景半身特写构图，面部表情与手持关键道具清晰居中偏上，帽子顶部完整不裁切',
  剪影背影: '竖版3:4逆光轮廓剪影构图，人物居中偏上，帽子与发丝边缘勾勒柔和轮廓光',
  动态斜角: '竖版3:4低机位仰拍斜角动感构图，身体沿画面对角线舒展，帽顶完整入画',
  远景小人: '竖版3:4大场景远景构图，人物约占画面四分之一位于视觉焦点，强化微缩环境叙事感',
  框中框: '竖版3:4框中框层次构图，前景自然元素轻柔围合画面边缘，将视线聚焦到中景主体',
  过肩主观: '竖版3:4过肩主观视角构图，肩背虚化在画面一侧前景，视线自然引向眼前核心场景',
  双人互动: '竖版3:4双人中景互动构图，两位手办角色左右呼应、视线交汇，位于画面中上部',
  名场面保原图构图: '竖版3:4经典电影感名场面致敬构图，保持电影镜头张力与原场景光影氛围，人物完整清晰居中偏上',
  S形纵深: '竖版3:4 S形纵深引导构图，路径或光影从右下向左上蜿蜒延展，主体位于中上部焦点',
  荷兰角: '竖版3:4轻度倾斜荷兰角构图，营造戏剧氛围与微缩空间张力，主体完整清晰居中偏上',
};

// ============================================================================
// 2. CSV 解析与序列化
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
      } else if (ch === '"') inQ = false;
      else cell += ch;
    } else {
      if (ch === '"') inQ = true;
      else if (ch === ',') {
        row.push(cell);
        cell = '';
      } else if (ch === '\n') {
        row.push(cell.replace(/\r$/, ''));
        rows.push(row);
        row = [];
        cell = '';
      } else if (ch !== '\r') cell += ch;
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
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

// ============================================================================
// 3. 画面类型识别（解决“千篇一律角色疲劳”，在普通/高级卡中自动分离无角色信物卡与情绪风景卡）
// ============================================================================
function decideCardVisualType(row, richRow) {
  const tier = (row['稀有度'] || 'common').trim().toLowerCase();
  const title = row['标题'] || '';
  const task = row['任务'] || '';
  const combined = `${title} ${task}`;

  // 稀有卡全部保持 3D IP 手办体系（其中含双人互动）
  if (tier === 'rare') {
    if (richRow?.secondaryCharacterIds) {
      return {
        cardType: 'dual_character',
        cardTypeZh: '双人互动手办卡',
        hasCharacterInArt: true,
      };
    }
    return {
      cardType: 'character_story',
      cardTypeZh: 'IP角色3D手办卡',
      hasCharacterInArt: true,
    };
  }

  // 强人际/强肢体动作词 -> 必须有 IP 角色演绎
  const strongHumanAction =
    /(陌生人|朋友|发小|合影|自拍|姿势|跳舞|手势舞|走秀|鞠躬|喊|聚会|拉伸|踱步|瘫进|哭|夸|发消息|打电话|聊天|约|问候|拥抱|微笑|鬼脸|散步|走路|跑步|骑车|逛|去楼下|出门|站到|坐公交|坐地铁|坐在|戴上口罩|背手)/.test(
      combined
    );

  // 强静物/美食/纸笔/信物关键词 -> 极适合做成「无角色·生活信物静物卡」
  const strongRelicObject =
    /(饮料|零食|丝瓜汤|糖葫芦|敲虾|冰酒|草莓桶|蛋糕|炸鸡|八碗|咖啡|奶茶|茶|汤|饭|碗|面|水果|糖|巧克力|面包|纸条|老照片|相册|书里|手写|信|日记|笔记本|车票|电影票|奖杯|徽章|手机|灰度|耳机|水杯|八杯水|花|小东西|礼物|香薰|蜡烛|台灯|雨伞|围巾|帽子|钥匙|书|唱片|黑胶|收音机|闹钟|手表|包)/.test(
      combined
    );

  // 强自然/城市光景关键词 -> 极适合做成「无角色·情绪氛围风景卡」
  const strongSceneView =
    /(灯火|看云|秋天|初雪|下雪|脚印|日落|夕阳|晚霞|星空|月亮|雨滴|雨后|窗外|海边|公园|街道|天桥|银杏|落叶|微风|天空|晨光|霓虹|夜色|路口|站台|十一月)/.test(
      combined
    );

  if (!strongHumanAction && strongRelicObject) {
    return {
      cardType: 'relic_still_life',
      cardTypeZh: '无角色·生活信物静物卡',
      hasCharacterInArt: false,
    };
  }

  if (!strongHumanAction && strongSceneView) {
    return {
      cardType: 'scene_poster',
      cardTypeZh: '无角色·情绪氛围风景卡',
      hasCharacterInArt: false,
    };
  }

  // 即使带轻微动作词，如果是极致聚焦单一食物/信物的标题，也适度抽样做静物特写增加呼吸感
  const pureFoodOrObjectTitle =
    /(饮料|汤|酒|炸鸡|敲虾|蛋糕|八碗|纸条|慢递|2016|灯火|初雪|十一月|前额叶|犒赏令)/.test(title);
  if (pureFoodOrObjectTitle) {
    return {
      cardType: strongSceneView ? 'scene_poster' : 'relic_still_life',
      cardTypeZh: strongSceneView ? '无角色·情绪氛围风景卡' : '无角色·生活信物静物卡',
      hasCharacterInArt: false,
    };
  }

  return {
    cardType: 'character_story',
    cardTypeZh: tier === 'common' ? 'IP角色绘本卡' : 'IP角色电影光影卡',
    hasCharacterInArt: true,
  };
}

// ============================================================================
// 4. 辅助清洗函数（复用 137 表富字段 + 清洗无冗余文本）
// ============================================================================
function parseBackgroundLayers(bgDesc = '') {
  const clean = bgDesc.replace(/^【[^】]+】\s*/, '').replace(/^保原图构图[，,]\s*/, '').trim();
  const fgMatch = clean.match(/前景[：:]\s*([^；;]+)/);
  const mgMatch = clean.match(/中景[：:]\s*([^；;]+)/);
  const bgMatch = clean.match(/远景[：:]\s*([^；;]+)/);
  const paletteMatch = clean.match(/配色[：:]\s*([^；;]+)/);
  const bottomMatch = clean.match(/底部30%[^；;]+/);

  const stripTail = (s = '') =>
    s
      .replace(/[，,]\s*(暖调虚化|低饱和虚化|低饱和|虚化于画面下缘|虚化于镜头前缘|虚化于画面左下角|虚化于画面右下角|柔焦)\s*$/g, '')
      .trim();

  return {
    foreground: fgMatch ? stripTail(fgMatch[1]) : '',
    midground: mgMatch ? mgMatch[1].trim() : '',
    farground: bgMatch ? stripTail(bgMatch[1]) : '',
    palette: paletteMatch ? paletteMatch[1].trim() : '',
    bottomDark: bottomMatch
      ? bottomMatch[0]
          .replace(/留文字|供卡面文字|用于文字/g, '自然压暗留空')
          .replace(/暗色渐变留白/g, '暗色自然压暗留空')
          .trim()
      : '底部30%由环境阴影自然压暗留空',
  };
}

function cleanActionText(actionDesign = '', char1, char2) {
  let text = actionDesign
    .replace(/[；;，,]\s*(蓝莓|蘑乐|云梦|水滴)保留[^；;。]*按原事件动作完成核心行为[。.]?/g, '')
    .replace(/按原事件动作完成核心行为[。.]?/g, '')
    .replace(/^[；;，,\s]+/, '')
    .replace(/[，,]\s*(全身|平视|特写机位|剪影机位|逆光轮廓|低机位仰拍|身体沿对角线|远景|人物占画面四分之一|剪影可辨|框中框机位|过肩机位|人物居中偏上|人物背影在左|视线望向右方|双人互动构图|两人一高一矮视线反差|一老一少视线交汇|S形曲线纵深|S形纵深|轮廓清晰|剪影利落)(?=[，,；;。]|$)/g, '')
    .replace(/[，,]\s*(脸部?位于?上三分线交点|脸在上三分线交点|眼睛落在上三分线|占据画面中上?[\d%~～\-]+区|主体位于画面[\d%~～\-]+纵向安全区|图内无文字|无水印|光泽的?温暖色彩|光泽感[^，,；;]+配色)/g, '')
    .replace(/飘着\d{3,4}个/g, '飘满成片')
    .replace(/\b\d{3,4}个/g, '成片')
    .replace(/[，,]{2,}/g, '，')
    .replace(/[；;]{2,}/g, '；')
    .replace(/^[，,；;\s]+|[，,；;\s]+$/g, '')
    .trim();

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

function hasTextBearingProp(text) {
  return /(通知书|补偿券|笔记本|圣诞卡|手写|菜单|路牌|信纸|纸条|明信片|日记|写字|书页|账单|车票|电影票|牌子|黑板|手机|相册|书|包装|饮料|十一月)/.test(
    text
  );
}

function classifyScene3dTemplate(row, richRow) {
  const full = `${row['标题']} ${row['任务']} ${richRow?.backgroundDesc || ''}`;
  if (/(书桌|台灯|笔记本|写字|复职|办公|客厅|沙发|房间|窗台|落地窗|餐桌|火锅|饭桌)/.test(full)) {
    return 'scene3d-desk';
  }
  if (/(山巅|沙漠|屋顶|街道|站台|户外|小径|废墟|城堡)/.test(full)) {
    return 'scene3d-voxel';
  }
  return 'scene3d-acrylic';
}

/**
 * 把任务口语转为纯画面动词短语（剔除“去/今晚/试一次/算这张卡的”等非视觉指令词）
 */
function taskToVisualScene(title, task) {
  return task
    .replace(/[。！!？?]+$/g, '')
    .replace(/^(今天|今晚|现在)[，,]?\s*/g, '')
    .trim();
}

// ============================================================================
// 5. 构建单张卡片的「属性记录」与「Flow 生图+分层记录」
// ============================================================================
function processCard(row, richRow) {
  const cardCode = row['编号'].trim();
  const codeLower = cardCode.toLowerCase();
  const title = (row['标题'] || '').trim();
  const taskText = (row['任务'] || '').trim();
  const punchline = (row['补刀'] || '').trim();
  const category = (row['类别'] || 'emotion').trim().toLowerCase();
  const tier = (row['稀有度'] || 'common').trim().toLowerCase();
  const charZh = (row['主角'] || '云梦').trim();

  const charId = CHAR_NAME_TO_ID[charZh] || richRow?.characterId || 'yunmeng';
  const char1 = CHARACTER_PROFILES[charId] || CHARACTER_PROFILES.yunmeng;
  const secCharId = richRow?.secondaryCharacterIds
    ? richRow.secondaryCharacterIds.split(',')[0].trim()
    : '';
  const char2 = secCharId ? CHARACTER_PROFILES[secCharId] || null : null;

  const catMeta = CATEGORY_META[category] || CATEGORY_META.emotion;
  const tierMeta = TIER_META[tier] || TIER_META.common;
  const visualType = decideCardVisualType(row, richRow);
  const bgLayers = richRow ? parseBackgroundLayers(richRow.backgroundDesc) : null;

  // ---------- 1) 卡片属性表记录（直连管理台导入） ----------
  const tags = [
    catMeta.zh,
    `${tierMeta.level}${tierMeta.zh}`,
    visualType.cardTypeZh,
    `${char1.name}·${char1.mbti}`,
  ];
  if (char2) tags.push(`双人·${char2.name}`);
  if (tierMeta.requires3D) tags.push('3D手办');

  const attributeRecord = {
    cardCode,
    title,
    subtitle: taskText,
    punchline,
    category,
    primaryCategoryId: catMeta.id,
    seriesId: catMeta.seriesId,
    tier,
    tierLevel: tierMeta.level,
    tierNameZh: tierMeta.zh,
    cardType: visualType.cardType,
    cardTypeZh: visualType.cardTypeZh,
    artStyleTier: tierMeta.artStyleKey,
    hasCharacterInArt: visualType.hasCharacterInArt ? 'true' : 'false',
    characterId: char1.id,
    characterName: char1.name,
    characterMbti: char1.mbti,
    secondaryCharacterIds: char2 ? char2.id : '',
    secondaryCharacterNames: char2 ? char2.name : '',
    frameTemplateId: tierMeta.frameTemplateId,
    packId: 'pack-sample-001',
    requires3DModel: tierMeta.requires3D ? 'true' : 'false',
    scene3dTemplateId: tierMeta.requires3D ? classifyScene3dTemplate(row, richRow) : '',
    layerCount: tierMeta.layerCount,
    estimatedMinutes: richRow?.estimatedMinutes || catMeta.defaultMinutes,
    locationType: catMeta.defaultLocation,
    requiresPurchase:
      richRow?.requiresPurchase ||
      (/(买|点一份|花|店|火锅|餐馆|外卖|咖啡馆)/.test(taskText) ? 'true' : 'false'),
    requiresStrangerInteraction:
      richRow?.requiresStrangerInteraction ||
      (/(陌生人|路人|老人)/.test(taskText) ? 'true' : 'false'),
    steps:
      richRow?.steps ||
      `留出${catMeta.defaultMinutes}分钟专注完成：${taskText}|过程中留意一个让你有感觉的小细节|完成后拍一张照片或写一句话封存进这张卡`,
    quote: richRow?.quote || punchline,
    recordPrompt: richRow?.recordPrompt || catMeta.recordPrompt,
    tags: tags.join(','),
    assetFolder: `public/cards/${codeLower}/`,
    status: 'DRAFT',
  };

  // ---------- 2) Google Flow 生图与分层提示词记录 ----------
  const visualCore = taskToVisualScene(title, taskText);
  const textGuard = hasTextBearingProp(`${title} ${taskText} ${richRow?.actionDesign || ''}`)
    ? '，画面内包装/纸张/屏幕/牌面留白或抽象色块虚化处理'
    : '';

  const refImages = [];
  let compositionType = richRow?.compositionType || '';
  let flowGeneratePrompt = '';
  let subjectDescForSplit = '';
  let midgroundDescForSplit = '';
  let backgroundDescForSplit = '';

  if (tier === 'rare') {
    // ===== L3 稀有卡：Pop Mart 潮玩级 C4D 3D 盲盒微缩渲染 =====
    if (char2) {
      refImages.push(`${char1.refL3Front}（主角${char1.name}3D参考图）`);
      refImages.push(`${char2.refL3Front}（同伴${char2.name}3D参考图）`);
    } else {
      refImages.push(`${char1.refL3Front}（${char1.name}正面3D参考图）`);
      refImages.push(`${char1.refL3Side}（${char1.name}3/4侧面参考图）`);
    }
    refImages.push(`${tierMeta.styleRef}（L3盲盒3D渲染统一风格主图）`);
    if (compositionType === '名场面保原图构图') {
      refImages.push(`refs/scenes/scene_${codeLower}.png（可选：名场面原图构图参考）`);
    }

    const actionClean = richRow
      ? cleanActionText(richRow.actionDesign, char1, char2)
      : `${char1.name}正在演绎「${visualCore}」的生动瞬间`;
    const cameraPhrase =
      COMPOSITION_CAMERA_MAP[compositionType] ||
      '竖版3:4平视全身构图，人物居中略偏上，帽顶到双脚完整入画';
    const fgPart = bgLayers?.foreground || catMeta.defaultMidground;
    const bgPart = bgLayers?.farground || catMeta.defaultScene;
    const palette = bgLayers?.palette || char1.tonePalette;
    const bottomDark = bgLayers?.bottomDark || '底部30%由环境阴影自然压暗留空';

    const refLock = char2
      ? `严格保持两张参考图中3.5头身潮玩手办的外观——左侧${char1.name}（${char1.anchor3D}），右侧${char2.name}（${char2.anchor3D}）；单幅电影感3D盲盒微缩场景，非设定稿、无分格、无白底。`
      : `严格保持参考图中3.5头身潮玩手办${char1.name}的外观细节（${char1.anchor3D}）；单幅电影感3D盲盒微缩场景，仅此一个角色，非设定稿、无分格、无白底。`;

    flowGeneratePrompt = [
      refLock,
      `构图与动作：${cameraPhrase}；${actionClean}。`,
      `空间层次：前景虚化：${fgPart}；远景柔焦：${bgPart}。`,
      `质感与光影：Pop Mart潮玩级C4D/Octane渲染，${char1.material3D}；${palette}为主色调，柔和电影主光配精致边缘轮廓光，浅景深且主体锐利通透。`,
      `纯图约束：${bottomDark}${textGuard}；纯画面，无文字、数字、水印、Logo及边框。`,
    ].join('\n');

    subjectDescForSplit = char2
      ? `${char1.name}与${char2.name}两位3D潮玩手办角色主体（含帽子、果冻边、发丝、随身包与手持道具）`
      : `3D潮玩手办${char1.name}主体（含完整大帽子、果冻边、发丝、随身包与手持关键道具）`;
    midgroundDescForSplit = `${fgPart}（及环绕角色的微光粒子/蒸汽/前景虚化框边）`;
    backgroundDescForSplit = `${bgPart}（含底部30%自然压暗渐变留白区）`;
  } else if (tier === 'advanced') {
    // ===== L2 高级卡：电影感精致厚涂 / 2.5D 微缩光影插画 =====
    if (visualType.hasCharacterInArt) {
      compositionType = '电影感中近景三层景深';
      refImages.push(`${char1.refL2}（${char1.name} L2光影插画角色参考图，可直接复用三视图但须锁定2.5D厚涂画风）`);
      refImages.push(`${tierMeta.styleRef}（L2电影感厚涂光影风格主图）`);

      flowGeneratePrompt = [
        `画风锁定：竖版3:4电影感精致厚涂2.5D光影插画（吉卜力与新海诚融合的通透光束与微颗粒质感，非3D玩具塑料感、非设定稿、无分格）。`,
        `角色与动作：保持参考图中角色${char1.name}的核心识别特征（${char1.anchor2D}），人物居中偏上、帽子完整不裁切，正在生动演绎画面故事：${visualCore}，神态自然富有情绪感染力。`,
        `三层空间（供2.5D视差拆层）：前景点缀${catMeta.defaultMidground}；中景聚焦清晰锐利的${char1.name}与核心事件道具；远景为低饱和柔焦的${catMeta.defaultScene}。`,
        `光影与留白：${catMeta.defaultPalette}与${char1.tonePalette}自然融合，通透丁达尔光晕勾勒人物轮廓；底部30%由环境暗影自然压暗留空${textGuard}；纯画面输出，无任何文字、水印、Logo或边框。`,
      ].join('\n');

      subjectDescForSplit = `${char1.name}完整人物主体（含标志性大帽子、发型、服装与手中关键小道具）`;
      midgroundDescForSplit = `${catMeta.defaultMidground}（漂浮前景元素与环绕微光）`;
      backgroundDescForSplit = `${catMeta.defaultScene}（保留电影感远景光束与底部30%压暗留白）`;
    } else if (visualType.cardType === 'relic_still_life') {
      compositionType = '电影感微距静物特写（无角色）';
      refImages.push(`${tierMeta.styleRef}（L2电影感厚涂光影风格主图，本卡无需挂载角色图）`);

      flowGeneratePrompt = [
        `画风锁定：竖版3:4电影感精致厚涂2.5D微距静物收藏插画（画面中不出现任何人物，主角为充满情绪故事感的生活信物，非3D塑料感、非摄影照片）。`,
        `视觉主角：居中偏上聚焦特写「${visualCore}」对应的核心实体物件/美食信物，材质细节细腻通透，表面泛着温暖微光与真实生活痕迹。`,
        `三层空间（供2.5D视差拆层）：前景漂浮${catMeta.defaultMidground}；中景为锐利发光的核心信物主体；远景为柔焦虚化的${catMeta.defaultScene}。`,
        `光影与留白：${catMeta.defaultPalette}主色调，柔和电影逆光与晶莹高光勾勒物件轮廓；底部30%由桌面/环境阴影自然压暗留空${textGuard}；纯画面输出，无文字、数字、水印、Logo或边框。`,
      ].join('\n');

      subjectDescForSplit = `画面正中的核心静物/信物主体（含完整轮廓与贴身微光反射）`;
      midgroundDescForSplit = `${catMeta.defaultMidground}（前景漂浮蒸汽、光斑、花瓣或桌面虚化小件）`;
      backgroundDescForSplit = `${catMeta.defaultScene}（纯净柔焦桌面与远景光斑，保留底部30%压暗区）`;
    } else {
      compositionType = '电影感无角色情绪风景海报';
      refImages.push(`${tierMeta.styleRef}（L2电影感厚涂光影风格主图，本卡无需挂载角色图）`);

      flowGeneratePrompt = [
        `画风锁定：竖版3:4电影感精致厚涂2.5D情绪风景插画（画面中不出现人物主角，以空镜光影叙事传递治愈氛围，新海诚级通透云影与灯光质感）。`,
        `核心画面：围绕「${visualCore}」展开极具呼吸感的城市/自然空镜瞬间，视觉焦点落在画面中上三分线区域，细节克制而动人。`,
        `三层空间（供2.5D视差拆层）：前景轻柔压边并漂浮${catMeta.defaultMidground}；中景为清晰聚焦的核心景物主体（如窗台/路灯/街角/树影）；远景为层次深远的${catMeta.defaultScene}。`,
        `光影与留白：${catMeta.defaultPalette}电影调色，细腻空气透视与丁达尔光感；底部30%由地面/建筑阴影自然压暗留空${textGuard}；纯画面输出，无文字、水印、Logo或边框。`,
      ].join('\n');

      subjectDescForSplit = `画面中景核心视觉焦点景物（如标志性建筑/窗框/树木/灯具主体）`;
      midgroundDescForSplit = `${catMeta.defaultMidground}（前景漂浮光点、落叶、雨雪或虚化遮挡枝叶）`;
      backgroundDescForSplit = `${catMeta.defaultScene}（纯净深远的天空与远景光斑，保留底部30%压暗区）`;
    }
  } else {
    // ===== L1 普通卡：温暖治愈手绘绘本水粉 + 柔和纸纹插画（2层拆解，轻快高产能） =====
    if (visualType.hasCharacterInArt) {
      compositionType = '治愈绘本居中生活瞬间';
      refImages.push(`${char1.refL1}（${char1.name} L1治愈绘本角色参考图，可直接复用三视图但须转为2D手绘水粉画风）`);
      refImages.push(`${tierMeta.styleRef}（L1治愈绘本手绘纸纹风格主图）`);

      flowGeneratePrompt = [
        `画风锁定：竖版3:4温暖治愈手绘绘本水粉插画（柔和彩铅边缘、细腻水彩纸纹肌理、轻盈松弛的日系生活感，纯2D手绘风格，非3D渲染、非设定稿、无分格）。`,
        `角色与画面：保持参考图中角色${char1.name}的标志性外观（${char1.anchor2D}），人物居中略偏上、帽顶完整不裁切，轻松自然地演绎生活小事：${visualCore}。`,
        `简洁两层构图（便于2层拆图）：前景主体人物与手中物件轮廓清晰完整，不与背景杂乱粘连；背景为留白透气、低饱和柔和笔触的${catMeta.defaultScene}。`,
        `配色与留白：${catMeta.defaultPalette}粉彩暖调，自然柔和日光无硬阴影；底部30%采用柔和暗调色块自然过渡留空${textGuard}；纯插画画面，无文字、数字、水印、Logo或边框。`,
      ].join('\n');

      subjectDescForSplit = `手绘绘本风${char1.name}人物主体（含完整大帽子、服装轮廓与手中关键物件）`;
      backgroundDescForSplit = `手绘纸纹质感的${catMeta.defaultScene}（保留底部30%柔和压暗留白区）`;
    } else if (visualType.cardType === 'relic_still_life') {
      compositionType = '治愈绘本生活静物特写（无角色）';
      refImages.push(`${tierMeta.styleRef}（L1治愈绘本手绘纸纹风格主图，本卡无需挂载角色图）`);

      flowGeneratePrompt = [
        `画风锁定：竖版3:4温暖治愈手绘绘本水粉静物插画（柔和彩铅笔触与微颗粒水彩纸纹，纯2D手绘风格，画面中不出现人物，非3D渲染）。`,
        `视觉主角：居中略偏上大特写描绘「${visualCore}」对应的可爱日常小物/美食信物，造型圆润有生活温度，轮廓独立清晰、色彩明快治愈。`,
        `简洁两层构图（便于2层拆图）：主体静物独立突出，与背景拉开明暗对比；背景为极简柔和笔触的${catMeta.defaultScene}。`,
        `配色与留白：${catMeta.defaultPalette}柔和治愈色板；底部30%由桌面或柔和阴影色块自然压暗留空${textGuard}；纯插画输出，无文字、数字、水印、Logo或边框。`,
      ].join('\n');

      subjectDescForSplit = `画面居中的手绘静物/美食核心主体（边缘完整洁净）`;
      backgroundDescForSplit = `极简手绘水彩纸纹背景与桌面（保留底部30%柔和压暗留白）`;
    } else {
      compositionType = '治愈绘本空镜小景（无角色）';
      refImages.push(`${tierMeta.styleRef}（L1治愈绘本手绘纸纹风格主图，本卡无需挂载角色图）`);

      flowGeneratePrompt = [
        `画风锁定：竖版3:4温暖治愈手绘绘本风景插画（柔和手绘水粉与淡雅纸纹肌理，纯2D绘本风格，画面不出现人物，传递轻盈松弛的日常诗意）。`,
        `核心小景：围绕「${visualCore}」描绘一个温柔治愈的生活空镜一角，核心景物位于画面中上部，轮廓清晰透气。`,
        `简洁两层构图（便于2层拆图）：中景核心景物轮廓明晰便于独立提取；远景为清透柔和的天空/街景/室内柔光背景。`,
        `配色与留白：${catMeta.defaultPalette}淡雅治愈配色；底部30%由柔和深色地面/窗影自然压暗留空${textGuard}；纯插画输出，无文字、水印、Logo或边框。`,
      ].join('\n');

      subjectDescForSplit = `画面中景核心焦点景物（轮廓完整清晰）`;
      backgroundDescForSplit = `治愈手绘远景天空/柔和室内底图（保留底部30%压暗留白）`;
    }
  }

  // ---------- 3) Google Flow 分步拆层提示词（基于刚生成的 source.png 逐层拆出，100%像素对齐） ----------
  const flowSplitStep1_SubjectPrompt =
    `基于上传的原图（${cardCode}__source.png），严格保持100%相同分辨率、画面比例与像素坐标，禁止改变角度或重绘风格：精准抠出「${subjectDescForSplit}」，保留细腻边缘与半透明材质质感，背景全部设为纯透明（RGBA Transparent PNG），边缘干净无白边无残影。`;

  const flowSplitStep2_MidgroundPrompt =
    tierMeta.layerCount === 3
      ? `基于上传的原图（${cardCode}__source.png），严格保持100%相同分辨率与像素坐标：仅保留「${midgroundDescForSplit}」作为中景悬浮装饰层，彻底移除主角与远景背景，输出透明背景 PNG（RGBA Transparent PNG），保留原有虚化与半透明光效过渡。`
      : '不需要（普通卡仅拆2层：subject + background）';

  const flowSplitStep3_BackgroundPrompt =
    tierMeta.layerCount === 3
      ? `基于上传的原图（${cardCode}__source.png），严格保持100%相同分辨率、透视与光影：彻底移除主角与前景/中景悬浮元素，用周围「${backgroundDescForSplit}」的纹理与光影自然无缝补全被遮挡区域，完整保留底部30%暗色压暗留白区，输出纯净不透明背景 PNG。`
      : `基于上传的原图（${cardCode}__source.png），严格保持100%相同分辨率、手绘肌理与光影：彻底移除前景主体，用周围「${backgroundDescForSplit}」自然无缝补全被遮挡区域，完整保留底部30%柔和压暗留白区，输出纯净不透明背景 PNG。`;

  // ---------- 4) 标准化扁平下载命名（防止浏览器下载重名覆盖，后续一键归档进 public/cards/<cardCode>/） ----------
  const dlSource = `${codeLower}__source.png`;
  const dlSubject = `${codeLower}__subject.png`;
  const dlMidground = tierMeta.layerCount === 3 ? `${codeLower}__midground.png` : '';
  const dlBackground = `${codeLower}__background.png`;
  const dlModel = tierMeta.requires3D ? `${codeLower}__model.glb` : '';

  const finalPaths = [
    `public/cards/${codeLower}/source.png`,
    `public/cards/${codeLower}/background.png`,
    ...(tierMeta.layerCount === 3 ? [`public/cards/${codeLower}/midground.png`] : []),
    `public/cards/${codeLower}/subject.png`,
    ...(tierMeta.requires3D ? [`public/cards/${codeLower}/model.glb`] : []),
  ];

  const promptRecord = {
    cardCode,
    title,
    tier,
    tierLevel: tierMeta.level,
    tierNameZh: tierMeta.zh,
    cardType: visualType.cardTypeZh,
    artStyleName: tierMeta.artStyleName,
    hasCharacterInArt: visualType.hasCharacterInArt ? 'true' : 'false',
    characterName: visualType.hasCharacterInArt ? char1.name : '无角色（情绪归属:' + char1.name + '）',
    secondaryCharacterNames: char2 ? char2.name : '',
    compositionType,
    layerCount: tierMeta.layerCount,
    requires3DModel: tierMeta.requires3D ? 'true' : 'false',
    referenceCount: refImages.length,
    referenceImages: refImages.join(' | '),
    flowGeneratePrompt,
    flowSplitStep1_SubjectPrompt,
    flowSplitStep2_MidgroundPrompt,
    flowSplitStep3_BackgroundPrompt,
    downloadFileName_Source: dlSource,
    downloadFileName_Subject: dlSubject,
    downloadFileName_Midground: dlMidground,
    downloadFileName_Background: dlBackground,
    downloadFileName_Model3D: dlModel,
    targetFolder: `public/cards/${codeLower}/`,
    targetFinalPaths: finalPaths.join(' | '),
  };

  return { attributeRecord, promptRecord };
}

// ============================================================================
// 6. 主入口
// ============================================================================
function main() {
  const allPath = path.join(ROOT_DIR, 'data', 'imports', 'LIFE_PACK_all-cards_7-columns_2026-12-10.csv');
  const rich137Path = path.join(ROOT_DIR, 'data', 'imports', 'LIFE_PACK_3D-modeling-required_137_2026-12-09.csv');

  const outAttrPath = path.join(ROOT_DIR, 'data', 'exports', 'LIFE_PACK_cards_attributes_816.csv');
  const outFlowPath = path.join(ROOT_DIR, 'data', 'exports', 'LIFE_PACK_flow_image_prompts_816.csv');

  if (!fs.existsSync(allPath)) {
    console.error('❌ 找不到全量输入文件:', allPath);
    process.exit(1);
  }

  const allRows = parseCsv(fs.readFileSync(allPath, 'utf8'));
  const richMap = new Map();
  if (fs.existsSync(rich137Path)) {
    for (const r of parseCsv(fs.readFileSync(rich137Path, 'utf8'))) {
      if (r.cardCode) richMap.set(r.cardCode.trim(), r);
    }
  }

  const attrRecords = [];
  const promptRecords = [];

  const stats = {
    total: 0,
    byTier: {},
    byCardType: {},
    hasChar: { true: 0, false: 0 },
    byTierAndChar: {},
  };

  for (const row of allRows) {
    const rich = richMap.get((row['编号'] || '').trim()) || null;
    const { attributeRecord, promptRecord } = processCard(row, rich);
    attrRecords.push(attributeRecord);
    promptRecords.push(promptRecord);

    stats.total++;
    stats.byTier[attributeRecord.tier] = (stats.byTier[attributeRecord.tier] || 0) + 1;
    stats.byCardType[attributeRecord.cardTypeZh] = (stats.byCardType[attributeRecord.cardTypeZh] || 0) + 1;
    stats.hasChar[attributeRecord.hasCharacterInArt]++;
    const tcKey = `${attributeRecord.tier}_${attributeRecord.hasCharacterInArt === 'true' ? '有角色' : '无角色'}`;
    stats.byTierAndChar[tcKey] = (stats.byTierAndChar[tcKey] || 0) + 1;
  }

  const attrHeaders = Object.keys(attrRecords[0]);
  const promptHeaders = Object.keys(promptRecords[0]);

  fs.mkdirSync(path.dirname(outAttrPath), { recursive: true });
  fs.writeFileSync(outAttrPath, serializeCsv(attrHeaders, attrRecords), 'utf8');
  fs.writeFileSync(outFlowPath, serializeCsv(promptHeaders, promptRecords), 'utf8');

  console.log('✅ 全量 816 张卡片双表拆分完成！');
  console.log('📄 文档 1（卡片属性表，供导入管理台）：', outAttrPath);
  console.log('🎨 文档 2（Google Flow 生图与分层表）：', outFlowPath);
  console.log('📊 统计汇总：', JSON.stringify(stats, null, 2));
}

main();
