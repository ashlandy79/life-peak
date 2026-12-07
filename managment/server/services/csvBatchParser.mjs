import { parse } from 'csv-parse/sync';
import { normalizeIpIds, getIpSpec } from './ipRefs.mjs';

const HEADER_ALIASES = {
  cardCode: ['cardcode', 'card_code', 'code', '卡号', '卡片编号', '编号', 'id'],
  seriesName: ['seriesname', 'series_name', 'series', '系列', '系列名称', '分类', 'category'],
  category: ['category', '分类', '主分类'],
  ipId: ['ipid', 'ip_id', 'ip', '角色', '主角', '主体', 'character', 'characters'],
  title: ['title', '主标题', '任务标题', '卡片标题', '名称', 'taskmaintext'],
  taskSubText: ['tasksubtext', 'subtitle', '副标题', '补刀副标题', '补充说明'],
  taskDescription: ['taskdescription', 'task_description', 'description', '执行要求', '任务详情', '要求', '任务描述', 'steps'],
  quote: ['quote', '补刀', '网感补刀', '文案', '短句', 'completionmessage', 'resonancehook'],
  tier: ['tier', '稀有度', '等级', 'rarity', 'raritytier'],
  tags: ['tags', 'tag', '标签', '属性标签'],
  imagePrompt: ['imageprompt', 'image_prompt', '画面描述', '画面构思', '生图提示词', 'prompt', 'sceneidea', 'scene_idea'],
  taskDurationMinutes: ['estimatedminutes', 'duration', 'durationminutes', '耗时', '预计分钟'],
  fallbackPlan: ['fallbackplan', 'fallback', '平替方案', '偷懒平替'],
  recordPrompt: ['recordprompt', '灵魂一问', '打卡提问'],
  weather: ['weather', 'weathersuitability', '天气'],
  timeSlots: ['timeslots', 'timeslot', '时段'],
  moodTags: ['moodtags', 'mood', '心情'],
  mbtiAffinity: ['mbtiaffinity', 'mbti'],
};

function canonicalizeKey(rawKey) {
  return String(rawKey || '')
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[\s\-_()（）]+/g, '');
}

function buildColumnLookup(headers) {
  const normalizedHeaders = headers.map((h) => ({
    raw: h,
    canon: canonicalizeKey(h),
  }));

  const mapping = {};
  for (const [targetField, aliases] of Object.entries(HEADER_ALIASES)) {
    const aliasSet = new Set(aliases.map((a) => canonicalizeKey(a)));
    // 先精确匹配
    let matched = normalizedHeaders.find((h) => aliasSet.has(h.canon));
    // 再回退部分包含匹配（避免误匹配短词 id）
    if (!matched) {
      matched = normalizedHeaders.find((h) =>
        aliases.some((a) => {
          const ca = canonicalizeKey(a);
          return ca.length >= 2 && h.canon.includes(ca);
        })
      );
    }
    if (matched) {
      mapping[targetField] = matched.raw;
    }
  }
  return mapping;
}

export function normalizeTier(rawTier) {
  const t = String(rawTier || '').trim().toLowerCase();
  if (!t) return 'common';
  if (
    t === 'rare' ||
    t === 'epic' ||
    t === 'legendary' ||
    t === 'ssr' ||
    t === 'ur' ||
    t === 'super_rare' ||
    t === 'secret' ||
    t.includes('稀有') ||
    t.includes('传说') ||
    t.includes('史诗') ||
    t.includes('珍珠蓝')
  ) {
    return 'rare';
  }
  if (
    t === 'advanced' ||
    t === 'sr' ||
    t.includes('高级') ||
    t.includes('流金') ||
    t === 'rare_gold'
  ) {
    return 'advanced';
  }
  if (t === 'common' || t === 'normal' || t === 'r' || t.includes('普通') || t.includes('日常')) {
    return 'common';
  }
  return 'common';
}

export function normalizeTags(rawTags) {
  if (Array.isArray(rawTags)) {
    return rawTags.map((x) => String(x).trim()).filter(Boolean);
  }
  if (!rawTags) return [];
  return String(rawTags)
    .split(/[,，、#|/\s]+/)
    .map((x) => x.replace(/:\d+$/, '').trim())
    .filter(Boolean);
}

export function inferSeriesId(seriesName) {
  const lower = String(seriesName || '').toLowerCase();
  if (lower.includes('夜') || lower.includes('night')) return 'series-night';
  if (lower.includes('森') || lower.includes('自然') || lower.includes('travel') || lower.includes('行') || lower.includes('forest')) {
    return 'series-forest';
  }
  return 'series-life-moments';
}

export function inferCategoryId(seriesName, categoryRaw, tags = []) {
  const text = `${seriesName || ''} ${categoryRaw || ''} ${tags.join(' ')}`.toLowerCase();
  if (text.includes('food') || text.includes('食') || text.includes('喝') || text.includes('吃') || text.includes('火锅')) {
    return 'category-food';
  }
  if (text.includes('travel') || text.includes('行') || text.includes('出') || text.includes('散步') || text.includes('街')) {
    return 'category-travel';
  }
  if (text.includes('social') || text.includes('社')) {
    return 'category-social';
  }
  if (text.includes('night') || text.includes('夜') || text.includes('眠')) {
    return 'category-night';
  }
  if (text.includes('emotion') || text.includes('情绪') || text.includes('委屈') || text.includes('泪')) {
    return 'category-emotion';
  }
  return 'category-self';
}

/**
 * 解析包含中文/英文表头及 UTF-8 BOM 的卡片 CSV
 * @param {string|Buffer} csvInput
 * @param {ReturnType<import('./ipRefs.mjs').inspectIpRefs>} ipRefStatus
 */
export function parseCardsCsv(csvInput, ipRefStatus) {
  const rawText = (Buffer.isBuffer(csvInput) ? csvInput.toString('utf8') : String(csvInput || '')).replace(
    /^\uFEFF/,
    ''
  );

  const records = parse(rawText, {
    bom: true,
    columns: true,
    skip_empty_lines: true,
    trim: true,
    relax_column_count: true,
    relax_quotes: true,
  });

  if (!records.length) {
    return { rows: [], columnMapping: {}, missingRefs: [] };
  }

  const headers = Object.keys(records[0]);
  const colMap = buildColumnLookup(headers);
  const missingRefSet = new Set();
  const rows = [];

  records.forEach((rec, idx) => {
    const getVal = (field) => {
      const col = colMap[field];
      return col && rec[col] !== undefined ? String(rec[col]).trim() : '';
    };

    const allEmpty = Object.values(rec).every((v) => !String(v || '').trim());
    if (allEmpty) return;

    let rawCode = getVal('cardCode');
    if (!rawCode) {
      rawCode = `LP-${String(idx + 1).padStart(4, '0')}`;
    } else if (/^\d+$/.test(rawCode)) {
      rawCode = `LP-${rawCode.padStart(4, '0')}`;
    } else if (/^#\d+$/.test(rawCode)) {
      rawCode = `LP-${rawCode.slice(1).padStart(4, '0')}`;
    } else {
      rawCode = rawCode.toUpperCase();
    }

    const rawIp = getVal('ipId') || 'sprout';
    const { ipIds, unknownTokens } = normalizeIpIds(rawIp);
    const effectiveIpIds = ipIds.length > 0 ? ipIds : ['sprout'];

    const rowMissingRefs = [];
    for (const id of effectiveIpIds) {
      const refInfo = ipRefStatus?.byId?.[id];
      if (!refInfo || !refInfo.ready) {
        const expected = refInfo?.expectedFileName || getIpSpec(id)?.refFileName || `${id}_ref.png`;
        missingRefSet.add(expected);
        rowMissingRefs.push(expected);
      }
    }

    const seriesName = getVal('seriesName') || getVal('category') || '生活奇遇';
    const title = getVal('title') || `奇遇卡片 ${rawCode}`;
    const taskSubText = getVal('taskSubText');
    const taskDescription = getVal('taskDescription') || taskSubText || title;
    const quote = getVal('quote') || '生活很荒唐，但你可以先收下这一小块闪光。';
    const tier = normalizeTier(getVal('tier'));
    const tags = normalizeTags(getVal('tags'));
    const imagePrompt = getVal('imagePrompt');

    rows.push({
      rowId: `${rawCode}_${idx + 1}`,
      rowIndex: idx + 1,
      cardCode: rawCode,
      seriesName,
      categoryId: inferCategoryId(seriesName, getVal('category'), tags),
      seriesId: inferSeriesId(seriesName),
      rawIpInput: rawIp,
      ipIds: effectiveIpIds,
      unknownIpTokens: unknownTokens,
      missingRefs: rowMissingRefs,
      title,
      subtitle: taskSubText || seriesName,
      taskTitle: title.replace(/\\n/g, '\n'),
      taskDescription: taskDescription.replace(/\\n/g, '\n'),
      quote,
      tier,
      tags: tags.length > 0 ? tags : ['生活', '奇遇'],
      imagePrompt,
      imagePromptSource: imagePrompt ? 'csv' : 'missing',
      estimatedMinutes: Math.max(1, Number.parseInt(getVal('taskDurationMinutes'), 10) || 15),
      fallbackPlan: getVal('fallbackPlan'),
      recordPrompt: getVal('recordPrompt'),
      weather: getVal('weather'),
      timeSlots: getVal('timeSlots'),
      moodTags: getVal('moodTags'),
      mbtiAffinity: getVal('mbtiAffinity'),
    });
  });

  return {
    rows,
    columnMapping: colMap,
    missingRefs: Array.from(missingRefSet),
  };
}
