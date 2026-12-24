/**
 * LIFE PACK V4.0 — Archival MindStone Paper Back Texture Generator (Web Canvas)
 * 融合 素材库/卡牌 有机云旋底纹 + 个人拍立得/文案记忆 + 左下角 Airbnb 24K 鎏金火漆印章
 */
import { MINDSTONE_SWIRL_PATH } from './mindstoneVectors';
import { renderSettledGoldWaxSealDataUrl } from '../components/GoldWaxSeal';

export type CardBackPaperTheme = 'classic' | 'midnight';

export interface PolaroidData {
  photoUrl?: string;
  cardTitle: string;
  cardCode?: string;
  editionLabel?: string;
  locationText?: string;
  dateText: string;
  noteText?: string;
  personalSerialText?: string;
  sealText?: string;
  theme?: CardBackPaperTheme;
  showGoldWaxSeal?: boolean;
}

function drawWrappedLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  startY: number,
  maxLineW: number,
  lineHeight: number,
  maxBottomY: number
): number {
  const paragraphs = text.split('\n');
  let lineY = startY;

  for (const para of paragraphs) {
    const chars = Array.from(para);
    let currentLine = '';
    for (let i = 0; i < chars.length; i++) {
      const testLine = currentLine + chars[i];
      if (ctx.measureText(testLine).width > maxLineW && currentLine.length > 0) {
        ctx.fillText(currentLine, x, lineY);
        currentLine = chars[i];
        lineY += lineHeight;
        if (lineY > maxBottomY) return lineY;
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) {
      ctx.fillText(currentLine, x, lineY);
      lineY += lineHeight;
      if (lineY > maxBottomY) return lineY;
    } else {
      lineY += Math.round(lineHeight * 0.65);
    }
  }
  return lineY;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function renderPolaroidTexture(data: PolaroidData): Promise<string> {
  if (typeof document === 'undefined') {
    return '';
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1440;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const {
    photoUrl,
    cardTitle,
    cardCode,
    editionLabel = 'LIFE PACK ARCHIVE',
    locationText = '',
    dateText,
    noteText = '',
    personalSerialText = '',
    sealText = '鎏金火漆已印',
    theme = 'classic',
    showGoldWaxSeal = true,
  } = data;

  const cleanedPhoto = typeof photoUrl === 'string' ? photoUrl.trim() : '';
  const cleanedNote = typeof noteText === 'string' ? noteText.trim() : '';
  const cleanedLocation = typeof locationText === 'string' ? locationText.trim() : '';
  const isDark = theme === 'midnight';

  // 1. 复刻素材库/卡牌 霜白棉纸基底 + 淡雅有机云旋水印
  ctx.fillStyle = isDark ? '#15192E' : '#F3F6FB';
  ctx.fillRect(0, 0, 1080, 1440);

  const grad = ctx.createLinearGradient(0, 0, 1080, 1440);
  if (isDark) {
    grad.addColorStop(0, 'rgba(186, 230, 253, 0.06)');
    grad.addColorStop(1, 'rgba(10, 12, 26, 0.30)');
  } else {
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(1, 'rgba(224, 231, 241, 0.56)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1440);

  if (typeof Path2D !== 'undefined') {
    ctx.save();
    ctx.translate(42, 42);
    ctx.scale(996 / 220, 1356 / 314);
    const swirlPath = new Path2D(MINDSTONE_SWIRL_PATH);
    ctx.fillStyle = isDark ? 'rgba(147, 197, 253, 0.08)' : 'rgba(203, 212, 226, 0.36)';
    ctx.fill(swirlPath, 'evenodd');
    ctx.restore();
  }

  const inkMain = isDark ? '#F3F1EC' : '#18181B';
  const inkSub = isDark ? 'rgba(243, 241, 236, 0.56)' : 'rgba(24, 24, 27, 0.52)';
  const ruleColor = isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(24, 24, 27, 0.12)';
  const accentInk = isDark ? '#93C5FD' : '#3B5998';

  ctx.strokeStyle = ruleColor;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(42, 42, 996, 1356, 40);
  ctx.stroke();

  // 2. 顶部极简档案馆抬头
  ctx.fillStyle = inkSub;
  ctx.font = '600 24px -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(editionLabel.toUpperCase(), 88, 122);

  if (personalSerialText) {
    ctx.fillStyle = accentInk;
    ctx.font = '700 26px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(personalSerialText, 992, 122);
  }

  ctx.strokeStyle = ruleColor;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(88, 154);
  ctx.lineTo(992, 154);
  ctx.stroke();

  // 3. 卡名与日期/地点
  ctx.textAlign = 'left';
  ctx.fillStyle = inkMain;
  ctx.font = '800 54px -apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", sans-serif';
  ctx.fillText(cardTitle || '今日生活小事', 88, 244);

  const metaParts = [dateText, cardCode, cleanedLocation].filter(Boolean);
  ctx.fillStyle = inkSub;
  ctx.font = '500 26px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText(metaParts.join('  ·  '), 88, 294);

  // 4. 正文内容区（有图 / 仅文字 / 留白）
  let photoLoaded: HTMLImageElement | null = null;
  if (cleanedPhoto) {
    photoLoaded = await loadImage(cleanedPhoto);
  }

  if (photoLoaded) {
    const frameX = 88;
    const frameY = 344;
    const frameW = 904;
    const frameH = 528;

    ctx.save();
    ctx.fillStyle = isDark ? '#1E212B' : '#FFFFFF';
    ctx.shadowColor = 'rgba(0,0,0,0.12)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    ctx.beginPath();
    ctx.roundRect(frameX, frameY, frameW, frameH, 24);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(frameX + 14, frameY + 14, frameW - 28, frameH - 28, 16);
    ctx.clip();

    const iw = photoLoaded.naturalWidth || photoLoaded.width || 1;
    const ih = photoLoaded.naturalHeight || photoLoaded.height || 1;
    const innerW = frameW - 28;
    const innerH = frameH - 28;
    const scale = Math.max(innerW / iw, innerH / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(
      photoLoaded,
      frameX + 14 + (innerW - dw) / 2,
      frameY + 14 + (innerH - dh) / 2,
      dw,
      dh
    );
    ctx.restore();

    if (cleanedNote) {
      ctx.fillStyle = inkMain;
      ctx.font = '500 32px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      drawWrappedLines(ctx, cleanedNote, 92, 944, 896, 48, 1105);
    }
  } else if (cleanedNote) {
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.74)';
    ctx.strokeStyle = ruleColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(88, 368, 904, 680, 28);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = inkSub;
    ctx.font = '600 22px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText('PERSONAL MEMORY · PRIVATE', 136, 434);

    ctx.fillStyle = inkMain;
    ctx.font = '500 38px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    drawWrappedLines(ctx, cleanedNote, 136, 514, 808, 62, 1000);
  } else {
    ctx.strokeStyle = ruleColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(88, 388, 904, 600, 28);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = inkSub;
    ctx.font = '500 30px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText('此刻安静地留在这里', 540, 672);
    ctx.font = '500 22px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText('NO TRACE REQUIRED · LIFE PACK', 540, 726);
    ctx.textAlign = 'left';
  }

  // 5. 底部留白印记 + 左下角 24K 鎏金火漆印章（1:1 复刻素材库/Airbnb 图 2）
  ctx.strokeStyle = ruleColor;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(88, 1280);
  ctx.lineTo(992, 1280);
  ctx.stroke();

  if (showGoldWaxSeal) {
    const waxUrl = renderSettledGoldWaxSealDataUrl();
    if (waxUrl) {
      const waxImg = await loadImage(waxUrl);
      if (waxImg) {
        ctx.drawImage(waxImg, 64, 1112, 264, 264);
      }
    }
    ctx.fillStyle = inkSub;
    ctx.font = '600 24px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(sealText, 336, 1344);
  } else {
    ctx.fillStyle = inkSub;
    ctx.font = '600 24px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(sealText, 88, 1344);
  }

  ctx.textAlign = 'right';
  ctx.font = '700 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('LIFE PACK', 992, 1344);

  return canvas.toDataURL('image/png');
}
