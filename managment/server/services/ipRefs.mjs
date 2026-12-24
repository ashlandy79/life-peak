import fs from 'node:fs';
import path from 'node:path';

export const STYLE_PREFIX =
  'High-end 3D blind box collectible art toy render, unified matte PVC vinyl & soft felt texture, gentle editorial gallery lighting, warm filmic color grading (consistent unified brand art style across all cards; outfit & props may vary like character skins while strictly preserving face proportions, eye style, and iconic headgear from the reference image). Vertical 3:4 collectible card composition with clean foreground-midground-background depth separation for 2.5D parallax. CRITICAL: NO text, NO captions, NO watermarks, NO borders baked into the image.';

export const FIXED_IP_CATALOG = [
  {
    ipId: 'lanmei',
    zhName: '蓝莓',
    enName: 'Lanmei',
    refFileName: 'lanmei_ref.png',
    aliases: ['lanmei', '蓝莓', '小蓝莓', 'blueberry', 'char-lanmei'],
    anchorPrompt:
      'Lanmei (cool-faced soft-hearted collectible vinyl chibi girl wearing a deep frosted-blueberry shaped hat with tiny star-shaped berry calyx on top, straight dark-brown bangs, calm half-lidded eyes, small clear chain round pouch — outfit may vary by scene while keeping face & blueberry hat identical)',
  },
  {
    ipId: 'yunmeng',
    zhName: '云梦',
    enName: 'Yunmeng',
    refFileName: 'yunmeng_ref.jpeg',
    aliases: ['yunmeng', '云梦', '小云梦', 'char-yunmeng'],
    anchorPrompt:
      'Yunmeng (gentle dreamer collectible vinyl chibi girl wearing a fluffy white cloud hat with a small pale-gold crescent moon ornament, silver-white lavender-tinted twin braided pigtails, soft dreamy eyes, transparent star-bead cloud pouch)',
  },
  {
    ipId: 'molo',
    zhName: '蘑乐',
    enName: 'Molo',
    refFileName: 'molo_ref.jpeg',
    aliases: ['molo', '蘑乐', '小蘑乐', '蘑菇', 'char-molo'],
    anchorPrompt:
      'Molo (relaxed cozy collectible vinyl chibi character wearing a sky-blue white-polka-dot jelly-rimmed mushroom cap hat, oat-brown slightly wavy hair, cozy half-awake content expression, clear candy pouch)',
  },
  {
    ipId: 'shuidi',
    zhName: '水滴',
    enName: 'Shuidi',
    refFileName: 'shuidi_ref.jpeg',
    aliases: ['shuidi', '水滴', '小水滴', '水母', 'char-shuidi'],
    anchorPrompt:
      'Shuidi (quiet poetic collectible vinyl chibi character wearing a translucent frosted-jelly jellyfish dome hat, silver-blue short bob hair, calm watery eyes, tiny glass terrarium bottle with moss & paper boat)',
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
 * 将原始角色字段归一化为 V2.1 标准 ipId 数组（lanmei / yunmeng / molo / shuidi）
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
 * 检查 managment/data/ip-refs/ 下 4 个 V2.1 固定 IP 参考图的就绪状态
 */
export function inspectIpRefs(ipRefsDir) {
  if (!fs.existsSync(ipRefsDir)) {
    fs.mkdirSync(ipRefsDir, { recursive: true });
  }

  const results = FIXED_IP_CATALOG.map((spec) => {
    const expectedBase = spec.refFileName.replace(/\.[^.]+$/, '');
    let foundPath = null;
    let foundFileName = null;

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
