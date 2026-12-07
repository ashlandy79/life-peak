import fs from 'node:fs';
import path from 'node:path';

export const STYLE_PREFIX =
  'High-end 3D blind box collectible toy render, Pixar and Pop Mart art style, ultra-fine realistic plush fur texture combined with matte PVC sculpted accessories. Strictly maintain the exact character identity, facial proportions, eye expression, and neckwear from the provided reference image(s). Keep the character\'s fluffy bare plush body consistent with the reference (no heavy full-body outfits unless explicitly specified). Composition designed for a vertical 3:4 collectible trading card: strong foreground-to-background depth separation, soft cinematic studio lighting with rim light, rich miniature diorama background, Octane Render, 8K quality. CRITICAL: NO text, NO captions, NO speech bubbles, NO watermarks, NO card borders baked into the image.';

export const FIXED_IP_CATALOG = [
  {
    ipId: 'sprout',
    zhName: '芽芽',
    enName: 'Sprout',
    refFileName: 'sprout_ref.png',
    aliases: ['sprout', '芽芽', '小芽芽', '羊驼', 'char-sprout'],
    anchorPrompt:
      'Sprout (creamy curly-wool baby alpaca with a tiny two-leaf green sprout on top of head, avocado-green knit shawl collar buttoned with a smiling white daisy badge, bare fluffy plush torso without extra shirt/pants, small brown hooves)',
  },
  {
    ipId: 'moko',
    zhName: '墨卷',
    enName: 'Moko',
    refFileName: 'moko_ref.png',
    aliases: ['moko', '墨卷', '小墨卷', '卷毛兽', 'char-moko'],
    anchorPrompt:
      'Moko (off-white mixed grey-brown ultra-fluffy long curly-fur round critter cub, lazy droopy side-eye gaze, oversized spiral-patterned headphones, tilted paint-splattered dark-grey beret, colorful paint-splattered bandana scarf, soft pink paw pads)',
  },
  {
    ipId: 'foxton',
    zhName: '狐不服',
    enName: 'Foxton',
    refFileName: 'foxton_ref.png',
    aliases: ['foxton', '狐不服', '藏狐', '狐狸', 'char-foxton'],
    anchorPrompt:
      'Foxton (wide-cheeked yellow-and-white gradient Tibetan fox, shrewd half-lidded side glance, thin gold-wire round spectacles, wearing ONLY crisp white shirt collar and burgundy 3D bow tie around neck, bare natural plush fur torso and black-tipped bushy tail — strictly NO suit jacket and NO trousers)',
  },
  {
    ipId: 'molo',
    zhName: '蘑乐',
    enName: 'Molo',
    refFileName: 'molo_ref.png',
    aliases: ['molo', '蘑乐', '小蘑乐', '萨摩耶', '香菇狗', 'char-molo'],
    anchorPrompt:
      'Molo (chubby pure-white fluffy Samoyed pup with a sculpted light-brown pleated shiitake mushroom cap on head, cheerful open-mouth tongue-out grin, macaron tie-dye bow scarf with tiny clip-on mic, headset microphone, optionally holding a LIVE mic depending on scene)',
  },
];

const IP_BY_ID = new Map(FIXED_IP_CATALOG.map((item) => [item.ipId, item]));

const ALIAS_LOOKUP = new Map();
for (const ip of FIXED_IP_CATALOG) {
  ALIAS_LOOKUP.set(ip.ipId.toLowerCase(), ip.ipId);
  ALIAS_LOOKUP.set(ip.zhName.toLowerCase(), ip.ipId);
  ALIAS_LOOKUP.set(ip.enName.toLowerCase(), ip.ipId);
  for (const alias of ip.aliases) {
    ALIAS_LOOKUP.set(String(alias).toLowerCase(), ip.ipId);
  }
}

const IMAGE_EXT_CANDIDATES = ['.png', '.jpg', '.jpeg', '.webp'];

/**
 * 将原始角色字段（如 "狐不服+芽芽"、"foxton, moko"）归一化为标准 ipId 数组
 */
export function normalizeIpIds(rawValue) {
  if (!rawValue) return { ipIds: [], unknownTokens: [] };
  const tokens = String(rawValue)
    .split(/[+＋,，/|&\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const ipIds = [];
  const unknownTokens = [];

  for (const token of tokens) {
    const clean = token.toLowerCase();
    const mapped = ALIAS_LOOKUP.get(clean);
    if (mapped) {
      if (!ipIds.includes(mapped)) ipIds.push(mapped);
      continue;
    }
    // 尝试子串包含匹配（例如 "主角:芽芽(Sprout)"）
    let fuzzyMatched = null;
    for (const [alias, id] of ALIAS_LOOKUP.entries()) {
      if (alias.length >= 2 && clean.includes(alias)) {
        fuzzyMatched = id;
        break;
      }
    }
    if (fuzzyMatched) {
      if (!ipIds.includes(fuzzyMatched)) ipIds.push(fuzzyMatched);
    } else {
      unknownTokens.push(token);
    }
  }

  return { ipIds, unknownTokens };
}

/**
 * 检查 managment/data/ip-refs/ 下 4 个固定 IP 原图的就绪状态
 */
export function inspectIpRefs(ipRefsDir) {
  if (!fs.existsSync(ipRefsDir)) {
    fs.mkdirSync(ipRefsDir, { recursive: true });
  }

  const results = FIXED_IP_CATALOG.map((spec) => {
    const expectedBase = spec.refFileName.replace(/\.[^.]+$/, '');
    let foundPath = null;
    let foundFileName = null;

    // 优先匹配标准名（如 sprout_ref.png），兼容 jpg/webp 或不带 _ref 的别名
    const candidateNames = [
      spec.refFileName,
      ...IMAGE_EXT_CANDIDATES.map((ext) => `${expectedBase}${ext}`),
      ...IMAGE_EXT_CANDIDATES.map((ext) => `${spec.ipId}${ext}`),
    ];

    for (const name of candidateNames) {
      const fullPath = path.join(ipRefsDir, name);
      if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
        foundPath = fullPath;
        foundFileName = name;
        break;
      }
    }

    return {
      ipId: spec.ipId,
      zhName: spec.zhName,
      enName: spec.enName,
      expectedFileName: spec.refFileName,
      anchorPrompt: spec.anchorPrompt,
      ready: Boolean(foundPath),
      filePath: foundPath,
      fileName: foundFileName,
      previewUrl: foundFileName ? `/ip-refs/${foundFileName}` : null,
    };
  });

  const byId = Object.fromEntries(results.map((r) => [r.ipId, r]));
  const missing = results.filter((r) => !r.ready).map((r) => r.expectedFileName);

  return {
    ipRefsDir,
    readyCount: results.filter((r) => r.ready).length,
    totalCount: results.length,
    allReady: missing.length === 0,
    missingFiles: missing,
    items: results,
    byId,
  };
}

export function getIpSpec(ipId) {
  return IP_BY_ID.get(ipId) || null;
}

export function buildCharacterAnchorClause(ipIds) {
  const specs = (ipIds || []).map((id) => IP_BY_ID.get(id)).filter(Boolean);
  if (specs.length === 0) return '';
  return `Featured character(s): ${specs.map((s) => s.anchorPrompt).join(' AND ')}.`;
}
