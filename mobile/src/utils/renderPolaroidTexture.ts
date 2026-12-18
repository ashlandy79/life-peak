/**
 * Polaroid / Archival Paper Back Face Texture Generator (V1.0)
 * 支持三种真实、诚实的卡背形态：
 * 1. 有照片（可选附文字）：经典拍立得画窗 + 日期 + 手写感文字 + 个人收藏序号 + 印章；
 * 2. 仅文字：干净留白信笺手账排版 + 日期 + 个人序号 + 印章；
 * 3. 无记录（NONE）：温润空白手账纸面 + 卡名 + 今日日期 + 个人收藏序号 + 轻印章，绝不伪造文案或假图。
 */

import type { PolaroidThemeId } from '../config/achievements';

export interface PolaroidData {
  photoUrl?: string;
  cardTitle: string;
  cardCode?: string;
  dateText: string;
  noteText?: string;
  personalSerialText?: string;
  sealText?: string;
  theme?: PolaroidThemeId;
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
    dateText,
    noteText = '',
    personalSerialText = '',
    sealText = '✦ 此刻已收藏 ✦',
    theme = 'classic',
  } = data;

  const cleanedPhoto = typeof photoUrl === 'string' ? photoUrl.trim() : '';
  const cleanedNote = typeof noteText === 'string' ? noteText.trim() : '';

  const isMidnight = theme === 'midnight-warm';
  const isAurora = theme === 'aurora-paper';

  // 1. 温润纸感底面（支持解封解锁的暗金与极光纸面主题）
  ctx.fillStyle = isMidnight ? '#1D1815' : isAurora ? '#121E2E' : '#F6F2EA';
  ctx.fillRect(0, 0, 1080, 1440);

  const paperGrad = ctx.createLinearGradient(0, 0, 1080, 1440);
  if (isMidnight) {
    paperGrad.addColorStop(0, 'rgba(229, 179, 98, 0.14)');
    paperGrad.addColorStop(0.55, 'rgba(29, 24, 21, 0.4)');
    paperGrad.addColorStop(1, 'rgba(180, 105, 38, 0.2)');
  } else if (isAurora) {
    paperGrad.addColorStop(0, 'rgba(98, 179, 232, 0.18)');
    paperGrad.addColorStop(0.55, 'rgba(18, 30, 46, 0.45)');
    paperGrad.addColorStop(1, 'rgba(162, 138, 224, 0.18)');
  } else {
    paperGrad.addColorStop(0, 'rgba(255, 255, 255, 0.65)');
    paperGrad.addColorStop(0.5, 'rgba(244, 239, 229, 0.35)');
    paperGrad.addColorStop(1, 'rgba(232, 224, 210, 0.55)');
  }
  ctx.fillStyle = paperGrad;
  ctx.fillRect(0, 0, 1080, 1440);

  const subInk = isMidnight ? '#E8C589' : isAurora ? '#93C5FD' : '#736A61';
  const mainInk = isMidnight ? '#F7F1E7' : isAurora ? '#F0F6FC' : '#25211D';
  const mutedInk = isMidnight
    ? 'rgba(232, 197, 137, 0.68)'
    : isAurora
    ? 'rgba(147, 197, 253, 0.68)'
    : 'rgba(115, 106, 97, 0.72)';
  const ruleColor = isMidnight
    ? 'rgba(232, 197, 137, 0.25)'
    : isAurora
    ? 'rgba(147, 197, 253, 0.25)'
    : 'rgba(146, 136, 122, 0.3)';

  // 精致外框纸线
  ctx.strokeStyle = ruleColor;
  ctx.lineWidth = 2;
  ctx.strokeRect(46, 46, 1080 - 92, 1440 - 92);

  // 尝试加载用户真实照片（仅当用户提供 photoUrl 时）
  let loadedPhoto: HTMLImageElement | null = null;
  if (cleanedPhoto) {
    try {
      const img = new window.Image();
      img.crossOrigin = 'anonymous';
      img.src = cleanedPhoto;
      await new Promise((resolve) => {
        img.onload = resolve;
        img.onerror = resolve;
      });
      if (img.width > 0 && img.height > 0) {
        loadedPhoto = img;
      }
    } catch {
      loadedPhoto = null;
    }
  }

  const contentX = 88;
  const contentW = 1080 - contentX * 2; // 904

  if (loadedPhoto) {
    // === 形态 A：带照片的拍立得卡背 ===
    const photoY = 92;
    const photoH = 880;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.14)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#1E2430';
    ctx.fillRect(contentX, photoY, contentW, photoH);
    ctx.restore();

    const scale = Math.max(contentW / loadedPhoto.width, photoH / loadedPhoto.height);
    const drawW = loadedPhoto.width * scale;
    const drawH = loadedPhoto.height * scale;
    const drawX = contentX + (contentW - drawW) / 2;
    const drawY = photoY + (photoH - drawH) / 2;

    ctx.save();
    ctx.beginPath();
    ctx.rect(contentX, photoY, contentW, photoH);
    ctx.clip();
    ctx.drawImage(loadedPhoto, drawX, drawY, drawW, drawH);

    const vig = ctx.createRadialGradient(
      contentX + contentW / 2,
      photoY + photoH / 2,
      contentW * 0.32,
      contentX + contentW / 2,
      photoY + photoH / 2,
      contentW * 0.78
    );
    vig.addColorStop(0, 'transparent');
    vig.addColorStop(1, 'rgba(10, 15, 30, 0.25)');
    ctx.fillStyle = vig;
    ctx.fillRect(contentX, photoY, contentW, photoH);
    ctx.restore();

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(contentX, photoY, contentW, photoH);

    const bottomStartY = photoY + photoH + 56;
    ctx.font = 'bold 30px "Courier New", monospace, sans-serif';
    ctx.fillStyle = subInk;
    ctx.fillText(`${dateText}  ·  ${cardTitle}`, contentX + 6, bottomStartY);

    ctx.strokeStyle = ruleColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(contentX + 6, bottomStartY + 22);
    ctx.lineTo(contentX + contentW - 6, bottomStartY + 22);
    ctx.stroke();

    if (cleanedNote) {
      ctx.font = '500 34px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = mainInk;
      drawWrappedLines(
        ctx,
        cleanedNote,
        contentX + 6,
        bottomStartY + 76,
        contentW - 180,
        52,
        1305
      );
    }
  } else {
    // === 形态 B（仅文字信笺）或 形态 C（干净留白纸面） ===
    // 顶部书页眉标
    ctx.font = '700 26px "Courier New", monospace, sans-serif';
    ctx.fillStyle = mutedInk;
    ctx.fillText('LIFE PACK · ARCHIVE', contentX, 128);

    if (cardCode) {
      ctx.save();
      ctx.textAlign = 'right';
      ctx.fillText(cardCode, contentX + contentW, 128);
      ctx.restore();
    }

    ctx.strokeStyle = ruleColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(contentX, 156);
    ctx.lineTo(contentX + contentW, 156);
    ctx.stroke();

    // 日期与标题
    ctx.font = '600 32px "Courier New", monospace, sans-serif';
    ctx.fillStyle = subInk;
    ctx.fillText(dateText, contentX, 240);

    ctx.font = '800 54px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = mainInk;
    ctx.fillText(cardTitle, contentX, 326);

    if (cleanedNote) {
      // 柔和的手账水平信笺细线
      ctx.strokeStyle = ruleColor;
      ctx.lineWidth = 1;
      for (let y = 470; y <= 1070; y += 76) {
        ctx.beginPath();
        ctx.moveTo(contentX, y);
        ctx.lineTo(contentX + contentW, y);
        ctx.stroke();
      }

      ctx.font = '500 40px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = mainInk;
      drawWrappedLines(ctx, cleanedNote, contentX + 4, 456, contentW - 8, 76, 1120);
    } else {
      // 干净留白纸面：一枚克制居中的星标纹章，无任何缺失警告或假文案
      const cx = 540;
      const cy = 720;
      ctx.save();
      ctx.strokeStyle = ruleColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 136, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.setLineDash([6, 8]);
      ctx.arc(cx, cy, 114, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = '600 44px "PingFang SC", sans-serif';
      ctx.fillStyle = subInk;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✦', cx, cy - 18);

      ctx.font = '600 28px "PingFang SC", sans-serif';
      ctx.fillStyle = mutedInk;
      ctx.fillText('留白本身，也属于这一刻', cx, cy + 40);
      ctx.restore();
    }
  }

  // 底部收藏个人序号（如：我的第 001 张）
  if (personalSerialText) {
    ctx.save();
    ctx.font = '700 28px "Courier New", "PingFang SC", monospace, sans-serif';
    ctx.fillStyle = subInk;
    ctx.fillText(personalSerialText, contentX + 6, 1356);
    ctx.restore();
  }

  // 4. 右下角克制火漆印章
  const sealCenterX = contentX + contentW - 76;
  const sealCenterY = 1440 - 134;
  const sealRadius = 60;

  ctx.save();
  ctx.translate(sealCenterX, sealCenterY);
  ctx.rotate(-0.14);

  const sealFill = isAurora
    ? 'rgba(98, 179, 232, 0.16)'
    : isMidnight
    ? 'rgba(229, 179, 98, 0.16)'
    : 'rgba(196, 137, 46, 0.13)';
  const sealStroke = isAurora
    ? 'rgba(147, 197, 253, 0.78)'
    : isMidnight
    ? 'rgba(232, 197, 137, 0.82)'
    : 'rgba(168, 108, 32, 0.72)';
  const sealTextFill = isAurora ? '#93C5FD' : isMidnight ? '#E8C589' : '#9A631B';

  ctx.beginPath();
  ctx.arc(0, 0, sealRadius, 0, Math.PI * 2);
  ctx.fillStyle = sealFill;
  ctx.fill();
  ctx.strokeStyle = sealStroke;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, sealRadius - 8, 0, Math.PI * 2);
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = sealStroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.font = 'bold 17px "PingFang SC", sans-serif';
  ctx.fillStyle = sealTextFill;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(sealText, 0, 0);

  ctx.restore();

  return canvas.toDataURL('image/png', 0.94);
}
