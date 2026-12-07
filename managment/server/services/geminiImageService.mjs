import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { STYLE_PREFIX, buildCharacterAnchorClause } from './ipRefs.mjs';

const RETRY_DELAYS_MS = [2000, 5000, 12000];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getApiKey() {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key || key === '在这里粘贴你的真实API_KEY') {
    throw new Error(
      'GEMINI_API_KEY_MISSING: 未配置有效的 GEMINI_API_KEY，请在 managment/.env 中填入你的真实 Gemini API Key。'
    );
  }
  return key;
}

function createClient() {
  // Interactions API 的多模态图像输入 (type: 'image') 仅在 v1beta 可用，SDK 默认为 v1
  return new GoogleGenAI({
    apiKey: getApiKey(),
    apiVersion: (process.env.GEMINI_API_VERSION || 'v1beta').trim(),
  });
}

function classifyGeminiError(err) {
  const msg = String(err?.message || err || '');
  const status = Number(err?.status || err?.code || 0);
  const isZeroQuota =
    msg.includes('limit: 0') ||
    msg.includes('Free Tier') ||
    msg.includes('exceeded your current quota');
  if (
    status === 400 ||
    status === 401 ||
    status === 403 ||
    isZeroQuota ||
    msg.includes('400') ||
    msg.includes('403') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('INVALID_ARGUMENT') ||
    msg.includes('API key not valid') ||
    msg.includes('GEMINI_API_KEY_MISSING')
  ) {
    return { fatal: true, code: status || 'PERMISSION_OR_ARGUMENT', message: msg };
  }
  const retryable =
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    msg.includes('429') ||
    msg.includes('500') ||
    msg.includes('503') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT') ||
    msg.includes('fetch failed');
  return { fatal: false, retryable, code: status || 'TRANSIENT', message: msg };
}

async function withRetries(fn, label = 'Gemini request') {
  let lastErr = null;
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const info = classifyGeminiError(err);
      if (info.fatal || !info.retryable || attempt >= RETRY_DELAYS_MS.length) {
        throw err;
      }
      const delayMs = RETRY_DELAYS_MS[attempt];
      console.warn(
        `[Gemini Retry ${attempt + 1}/${RETRY_DELAYS_MS.length}] ${label} 遇到限流/临时错误 (${info.code})，${delayMs / 1000}s 后重试...`
      );
      await sleep(delayMs);
    }
  }
  throw lastErr;
}

/**
 * 根据图像 Buffer 魔数检测真实的 MIME 类型与推荐扩展名，避免扩展名与实际编码不一致
 */
export function detectImageFormat(buffer, fallbackPath = '') {
  if (Buffer.isBuffer(buffer) && buffer.length >= 4) {
    if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
      return { mimeType: 'image/png', ext: '.png' };
    }
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return { mimeType: 'image/jpeg', ext: '.jpg' };
    }
    if (
      buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP'
    ) {
      return { mimeType: 'image/webp', ext: '.webp' };
    }
  }
  const ext = path.extname(String(fallbackPath || '')).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return { mimeType: 'image/jpeg', ext: '.jpg' };
  if (ext === '.webp') return { mimeType: 'image/webp', ext: '.webp' };
  return { mimeType: 'image/png', ext: '.png' };
}

function extractImageFromInteraction(interaction) {
  if (interaction?.output_image?.data) {
    return interaction.output_image;
  }
  if (Array.isArray(interaction?.outputs)) {
    const imgBlock = interaction.outputs.find(
      (item) => item?.type === 'image' && (item.data || item.inlineData?.data)
    );
    if (imgBlock) {
      return {
        data: imgBlock.data || imgBlock.inlineData?.data,
        mime_type: imgBlock.mime_type || imgBlock.inlineData?.mimeType || 'image/jpeg',
      };
    }
  }
  return null;
}

async function requestImageInteraction({
  model,
  inputBlocks,
  imageSize,
  label,
  emptyErrorMsg,
}) {
  const ai = createClient();
  const normalizedSize = String(imageSize || '2K').toUpperCase();

  // Gemini Interactions API 的 response_format.mime_type 仅支持 image/jpeg
  // 禁用 SDK 内置重用同一 Request 的 retry（Node 22 Undici 下 request.clone() 会报 TypeError: unusable），
  // 改由外层 withRetries 每次新建请求重试
  const interaction = await withRetries(
    () =>
      ai.interactions.create(
        {
          model,
          input: inputBlocks,
          response_format: {
            type: 'image',
            mime_type: 'image/jpeg',
            aspect_ratio: '3:4',
            image_size: normalizedSize,
          },
        },
        { retries: { strategy: 'none' } }
      ),
    label
  );

  const outputImage = extractImageFromInteraction(interaction);
  if (!outputImage || !outputImage.data) {
    throw new Error(emptyErrorMsg);
  }

  return Buffer.from(outputImage.data, 'base64');
}

export function buildCardFullPrompt(row) {
  const charAnchor = buildCharacterAnchorClause(row.ipIds);
  const sceneCore = (row.imagePrompt || '').trim() || `${row.title} (${row.taskDescription})`;
  return [
    STYLE_PREFIX,
    charAnchor,
    `Scene composition: ${sceneCore}`,
    'Place the main character(s) cleanly in the middle-upper 50% focal zone with sharp foreground-to-background parallax separation and softly darkened lower 26% safe area for card text overlay.',
  ]
    .filter(Boolean)
    .join('\n\n');
}

/**
 * 基于固定 IP 原图生成单张 3:4 竖版卡片场景图（完全无状态 Interactions API）
 */
export async function generateCardImage({
  prompt,
  refImagePaths = [],
  imageSize = process.env.DEFAULT_IMAGE_SIZE || '2K',
  model = process.env.GEMINI_IMAGE_MODEL || 'gemini-nano-banana-2.1',
}) {
  const inputBlocks = [{ type: 'text', text: prompt }];
  for (const imgPath of refImagePaths) {
    if (!imgPath || !fs.existsSync(imgPath)) {
      throw new Error(`MISSING_REF_IMAGE: 找不到角色参考图 ${imgPath}`);
    }
    const buf = fs.readFileSync(imgPath);
    const { mimeType } = detectImageFormat(buf, imgPath);
    inputBlocks.push({
      type: 'image',
      data: buf.toString('base64'),
      mime_type: mimeType,
    });
  }

  return requestImageInteraction({
    model,
    inputBlocks,
    imageSize,
    label: `generateCardImage(${model})`,
    emptyErrorMsg: 'EMPTY_IMAGE_OUTPUT: 模型未返回图像数据（可能触发安全策略或提示词需微调）',
  });
}

/**
 * 调用 Gemini 图像编辑能力抹除前景动物主体并自然修补背景，生成 2.5D 纯净背景图
 */
export async function inpaintBackgroundWithGemini({
  previewImagePath,
  imageSize = process.env.DEFAULT_IMAGE_SIZE || '2K',
  model = process.env.GEMINI_IMAGE_MODEL || 'gemini-nano-banana-2.1',
}) {
  if (!previewImagePath || !fs.existsSync(previewImagePath)) {
    throw new Error(`MISSING_PREVIEW_IMAGE: 找不到待拆层成片 ${previewImagePath}`);
  }

  const buf = fs.readFileSync(previewImagePath);
  const { mimeType } = detectImageFormat(buf, previewImagePath);

  const erasePrompt =
    'Using the provided image, cleanly remove ONLY the main plush animal character(s) from the foreground. Naturally reconstruct and inpaint the occluded background scene behind them, keeping all lighting, perspective, colors, and surrounding props 100% identical. Return an opaque full-resolution image with NO text and NO new characters.';

  return requestImageInteraction({
    model,
    inputBlocks: [
      { type: 'text', text: erasePrompt },
      { type: 'image', data: buf.toString('base64'), mime_type: mimeType },
    ],
    imageSize,
    label: `inpaintBackground(${model})`,
    emptyErrorMsg: 'EMPTY_INPAINT_OUTPUT: 背景修补未返回图像数据',
  });
}

/**
 * 自动为缺失英文 imagePrompt 的 CSV 行调用 GEMINI_TEXT_MODEL 批量扩写结构化 2.5D 景深提示词
 */
export async function expandMissingPrompts(rows, { model = process.env.GEMINI_TEXT_MODEL || 'gemini-3.5-flash-lite' } = {}) {
  const missingRows = rows.filter((r) => !String(r.imagePrompt || '').trim());
  if (missingRows.length === 0) {
    return { updatedRows: rows, expandedCount: 0 };
  }

  const ai = createClient();
  const BATCH_SIZE = 10;
  const expandedMap = new Map();

  for (let i = 0; i < missingRows.length; i += BATCH_SIZE) {
    const chunk = missingRows.slice(i, i + BATCH_SIZE);
    const payload = chunk.map((r) => ({
      cardCode: r.cardCode,
      ipCharacters: buildCharacterAnchorClause(r.ipIds),
      title: r.title,
      taskDescription: r.taskDescription,
      quote: r.quote,
      tags: r.tags,
    }));

    const instruction = [
      'You are an art director for LIFE PACK 3D blind-box collectible cards.',
      'For each card item below, write a vivid, concrete English scene prompt (`imagePrompt`, 45-70 words) designed for a vertical 3:4 card with crisp foreground character action, miniature diorama props, shallow depth-of-field bokeh background, and dramatic rim lighting.',
      'Do NOT include any camera text overlays, speech bubbles, subtitles, or card frames.',
      'Return ONLY a strict JSON object matching schema: { "items": [{ "cardCode": "...", "imagePrompt": "..." }] }.',
      JSON.stringify(payload),
    ].join('\n\n');

    const interaction = await withRetries(
      () =>
        ai.interactions.create(
          {
            model,
            input: instruction,
            generation_config: {
              temperature: 0.7,
              response_mime_type: 'application/json',
            },
          },
          { retries: { strategy: 'none' } }
        ),
      `expandMissingPrompts(batch ${i / BATCH_SIZE + 1})`
    );

    const textOut =
      interaction?.output_text ||
      (Array.isArray(interaction?.outputs)
        ? interaction.outputs.find((o) => o?.type === 'text')?.text
        : '') ||
      '';

    const cleaned = String(textOut)
      .replace(/^```json\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    let parsed = null;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      }
    }

    const items = Array.isArray(parsed?.items) ? parsed.items : Array.isArray(parsed) ? parsed : [];
    for (const item of items) {
      if (item?.cardCode && item?.imagePrompt) {
        expandedMap.set(String(item.cardCode).toUpperCase(), String(item.imagePrompt).trim());
      }
    }
  }

  let expandedCount = 0;
  const updatedRows = rows.map((row) => {
    if (!String(row.imagePrompt || '').trim()) {
      const genPrompt = expandedMap.get(row.cardCode.toUpperCase());
      if (genPrompt) {
        expandedCount++;
        return {
          ...row,
          imagePrompt: genPrompt,
          imagePromptSource: 'gemini-expanded',
        };
      }
    }
    return row;
  });

  return { updatedRows, expandedCount };
}

export function hasConfiguredGeminiKey() {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  return Boolean(key && key !== '在这里粘贴你的真实API_KEY');
}
