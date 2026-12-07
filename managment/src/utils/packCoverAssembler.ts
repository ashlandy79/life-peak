import type { CardDefinition } from '../core/lifepackTypes';

export interface PackCoverAuthoringOptions {
  coverImageUrl?: string | null;
  packCode: string;
  title: string;
  subtitle?: string;
  seriesLabel?: string;
  rarityBadge?: string;
  slogan?: string;
  foilTint?: string;
  darkText?: boolean;
  showTearLine?: boolean;
  showCrimpRidges?: boolean;
}

const OUT_W = 900;
const OUT_H = 1472; // 0.6114 aspect ratio matching lifepack_series01_front.png

function loadImageSafe(src?: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function buildPouchSilhouettePath(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  teethCount = 26
) {
  const padX = Math.round(w * 0.025);
  const left = padX;
  const right = w - padX;
  const topY = Math.round(h * 0.014);
  const botY = Math.round(h * 0.986);
  const toothH = Math.round(h * 0.011);
  const bodyW = right - left;
  const stepX = bodyW / teethCount;

  ctx.beginPath();
  ctx.moveTo(left, topY + toothH);
  // Top serrated foil teeth
  for (let i = 0; i < teethCount; i++) {
    const xMid = left + (i + 0.5) * stepX;
    const xEnd = left + (i + 1) * stepX;
    ctx.lineTo(xMid, topY);
    ctx.lineTo(xEnd, topY + toothH);
  }

  // Right foil waist slightly curving inwards near center
  ctx.bezierCurveTo(
    right - w * 0.008,
    h * 0.25,
    right - w * 0.01,
    h * 0.75,
    right,
    botY - toothH
  );

  // Bottom serrated foil teeth
  for (let i = teethCount - 1; i >= 0; i--) {
    const xMid = left + (i + 0.5) * stepX;
    const xStart = left + i * stepX;
    ctx.lineTo(xMid, botY);
    ctx.lineTo(xStart, botY - toothH);
  }

  // Left foil waist
  ctx.bezierCurveTo(
    left + w * 0.01,
    h * 0.75,
    left + w * 0.008,
    h * 0.25,
    left,
    topY + toothH
  );
  ctx.closePath();
}

function drawCrimpRidges(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  topBandH: number,
  botBandStartY: number
) {
  const step = Math.round(w / 44);
  // Top crimp seal ridges
  for (let x = 24; x < w - 24; x += step) {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x, 22, Math.max(2, step * 0.28), topBandH - 28);
    ctx.fillStyle = 'rgba(15,23,42,0.14)';
    ctx.fillRect(x + Math.max(2, step * 0.28), 22, Math.max(2, step * 0.22), topBandH - 28);
  }
  // Bottom crimp seal ridges
  for (let x = 24; x < w - 24; x += step) {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x, botBandStartY, Math.max(2, step * 0.28), h - botBandStartY - 22);
    ctx.fillStyle = 'rgba(15,23,42,0.14)';
    ctx.fillRect(
      x + Math.max(2, step * 0.28),
      botBandStartY,
      Math.max(2, step * 0.22),
      h - botBandStartY - 22
    );
  }

  // Horizontal crimp heat-seal line grooves
  ctx.fillStyle = 'rgba(15,23,42,0.18)';
  ctx.fillRect(0, topBandH, w, 3);
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(0, topBandH + 3, w, 2);

  ctx.fillStyle = 'rgba(15,23,42,0.18)';
  ctx.fillRect(0, botBandStartY - 3, w, 3);
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(0, botBandStartY, w, 2);
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export async function renderPackCoverFrontDataUrl(
  opts: PackCoverAuthoringOptions
): Promise<{ dataUrl: string; width: number; height: number }> {
  const canvas = document.createElement('canvas');
  canvas.width = OUT_W;
  canvas.height = OUT_H;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, OUT_W, OUT_H);

  const img = await loadImageSafe(opts.coverImageUrl);
  const foilTint = opts.foilTint || '#dce5f2';
  const darkText = opts.darkText ?? true;

  ctx.save();
  buildPouchSilhouettePath(ctx, OUT_W, OUT_H);
  ctx.clip();

  // 1. Base metallic foil fill
  const baseGrad = ctx.createLinearGradient(0, 0, OUT_W, OUT_H);
  baseGrad.addColorStop(0, foilTint);
  baseGrad.addColorStop(0.45, '#f8fafc');
  baseGrad.addColorStop(1, foilTint);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, OUT_W, OUT_H);

  // 2. Uploaded cover artwork (scaled cover-fit)
  if (img) {
    const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
    const boxRatio = OUT_W / OUT_H;
    let drawW = OUT_W;
    let drawH = OUT_H;
    let dx = 0;
    let dy = 0;
    if (imgRatio > boxRatio) {
      drawH = OUT_H;
      drawW = drawH * imgRatio;
      dx = (OUT_W - drawW) / 2;
    } else {
      drawW = OUT_W;
      drawH = drawW / Math.max(0.01, imgRatio);
      dy = (OUT_H - drawH) / 2;
    }
    ctx.drawImage(img, dx, dy, drawW, drawH);
  } else {
    // Subtle iridescent crystal shimmer fallback background
    const holoGrad = ctx.createLinearGradient(0, 0, OUT_W, OUT_H);
    holoGrad.addColorStop(0, 'rgba(103, 232, 249, 0.25)');
    holoGrad.addColorStop(0.5, 'rgba(244, 114, 182, 0.22)');
    holoGrad.addColorStop(1, 'rgba(253, 224, 71, 0.22)');
    ctx.fillStyle = holoGrad;
    ctx.fillRect(0, 0, OUT_W, OUT_H);
  }

  // 3. Foil specular edge bevels (left & right metallic pillow sheen)
  const sideSheen = ctx.createLinearGradient(0, 0, OUT_W, 0);
  sideSheen.addColorStop(0, 'rgba(255,255,255,0.42)');
  sideSheen.addColorStop(0.08, 'rgba(255,255,255,0.06)');
  sideSheen.addColorStop(0.16, 'rgba(0,0,0,0.08)');
  sideSheen.addColorStop(0.5, 'rgba(255,255,255,0.04)');
  sideSheen.addColorStop(0.84, 'rgba(0,0,0,0.08)');
  sideSheen.addColorStop(0.92, 'rgba(255,255,255,0.08)');
  sideSheen.addColorStop(1, 'rgba(255,255,255,0.42)');
  ctx.fillStyle = sideSheen;
  ctx.fillRect(0, 0, OUT_W, OUT_H);

  // 4. Heat-seal crimp ridges
  const topBandH = Math.round(OUT_H * 0.085);
  const botBandY = Math.round(OUT_H * 0.922);
  if (opts.showCrimpRidges !== false) {
    drawCrimpRidges(ctx, OUT_W, OUT_H, topBandH, botBandY);
  }

  // 5. Dotted Tear Line at ~11% (matches TEAR zone)
  const tearY = Math.round(OUT_H * 0.112);
  const fgColor = darkText ? 'rgba(15, 23, 42, 0.88)' : 'rgba(248, 250, 252, 0.95)';
  const subColor = darkText ? 'rgba(30, 41, 59, 0.72)' : 'rgba(226, 232, 240, 0.82)';

  if (opts.showTearLine !== false) {
    ctx.save();
    ctx.strokeStyle = darkText ? 'rgba(15,23,42,0.52)' : 'rgba(255,255,255,0.68)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 9]);
    ctx.beginPath();
    ctx.moveTo(46, tearY);
    ctx.lineTo(OUT_W - 46, tearY);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = subColor;
    ctx.font = '700 21px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TEAR HERE →', 64, tearY - 14);
  }

  // Top metadata header
  ctx.fillStyle = fgColor;
  ctx.font = '800 24px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(opts.seriesLabel || 'SERIES · LIFE PACK', 64, Math.round(OUT_H * 0.068));

  ctx.textAlign = 'right';
  ctx.fillText(opts.packCode || 'NO.01', OUT_W - 64, Math.round(OUT_H * 0.068));

  // Center-upper Title & Subtitle overlay (soft scrim behind text if dark artwork)
  if (opts.title?.trim()) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = fgColor;
    ctx.shadowColor = darkText ? 'rgba(255,255,255,0.65)' : 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 18;
    ctx.font = '900 92px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(opts.title.trim().slice(0, 14), OUT_W / 2, Math.round(OUT_H * 0.255));

    if (opts.subtitle?.trim()) {
      ctx.font = '600 32px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = subColor;
      ctx.fillText(opts.subtitle.trim().slice(0, 22), OUT_W / 2, Math.round(OUT_H * 0.302));
    }
    ctx.restore();
  }

  // Bottom badges
  ctx.fillStyle = fgColor;
  ctx.font = '800 24px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(opts.rarityBadge || 'RANDOM LIFE EVENT', 66, Math.round(OUT_H * 0.885));

  ctx.textAlign = 'right';
  ctx.font = '600 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = subColor;
  ctx.fillText(opts.slogan || '收集今天的小确幸 · LIFE PACK', OUT_W - 66, Math.round(OUT_H * 0.885));

  // Outer silhouette hairline
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  buildPouchSilhouettePath(ctx, OUT_W, OUT_H);
  ctx.stroke();

  ctx.restore();

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width: OUT_W,
    height: OUT_H,
  };
}

export async function renderPackCoverBackDataUrl(
  opts: PackCoverAuthoringOptions,
  linkedCards: CardDefinition[]
): Promise<{ dataUrl: string; width: number; height: number }> {
  const canvas = document.createElement('canvas');
  canvas.width = OUT_W;
  canvas.height = OUT_H;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, OUT_W, OUT_H);

  const foilTint = opts.foilTint || '#dce5f2';

  ctx.save();
  buildPouchSilhouettePath(ctx, OUT_W, OUT_H);
  ctx.clip();

  // Back silver/tinted foil gradient
  const backGrad = ctx.createLinearGradient(0, 0, OUT_W, OUT_H);
  backGrad.addColorStop(0, foilTint);
  backGrad.addColorStop(0.35, '#f1f5f9');
  backGrad.addColorStop(0.7, foilTint);
  backGrad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = backGrad;
  ctx.fillRect(0, 0, OUT_W, OUT_H);

  // Subtle vertical foil back fin shading
  const finGrad = ctx.createLinearGradient(OUT_W * 0.44, 0, OUT_W * 0.56, 0);
  finGrad.addColorStop(0, 'rgba(15,23,42,0.03)');
  finGrad.addColorStop(0.5, 'rgba(255,255,255,0.55)');
  finGrad.addColorStop(1, 'rgba(15,23,42,0.06)');
  ctx.fillStyle = finGrad;
  ctx.fillRect(OUT_W * 0.44, 0, OUT_W * 0.12, OUT_H);

  drawCrimpRidges(ctx, OUT_W, OUT_H, Math.round(OUT_H * 0.085), Math.round(OUT_H * 0.922));

  // Header strip
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 32px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(opts.title || 'LIFE PACK', OUT_W / 2, Math.round(OUT_H * 0.145));

  ctx.fillStyle = '#475569';
  ctx.font = '600 21px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(
    `PACK LINEUP · 卡池收录一览 (${linkedCards.length} 张关联卡片)`,
    OUT_W / 2,
    Math.round(OUT_H * 0.175)
  );

  // Load up to 8 card artwork thumbnails cleanly
  const topCards = linkedCards.slice(0, 8);
  const thumbImages = await Promise.all(
    topCards.map((c) =>
      loadImageSafe(
        c.visual?.compositePreviewAssetId ||
          c.visual?.thumbnailAssetId ||
          c.visual?.sourceImageAssetId ||
          c.visual?.backgroundAssetId
      )
    )
  );

  const cols = 4;
  const rows = 2;
  const gridLeft = 86;
  const gridTop = Math.round(OUT_H * 0.22);
  const gapX = 28;
  const gapY = 34;
  const cellW = Math.floor((OUT_W - gridLeft * 2 - gapX * (cols - 1)) / cols);
  const cellH = Math.round(cellW * 1.4);

  for (let i = 0; i < cols * rows; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = gridLeft + col * (cellW + gapX);
    const y = gridTop + row * (cellH + gapY);
    const card = topCards[i];
    const thumb = thumbImages[i];

    ctx.save();
    drawRoundedRectPath(ctx, x, y, cellW, cellH, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.clip();

    if (thumb) {
      const ratio = thumb.naturalWidth / Math.max(1, thumb.naturalHeight);
      let dw = cellW;
      let dh = cellW / Math.max(0.01, ratio);
      if (dh < cellH) {
        dh = cellH;
        dw = cellH * ratio;
      }
      ctx.drawImage(thumb, x + (cellW - dw) / 2, y + (cellH - dh) / 2, dw, dh);
      // Bottom label band
      ctx.fillStyle = 'rgba(15,23,42,0.72)';
      ctx.fillRect(x, y + cellH - 34, cellW, 34);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText((card?.title || '').slice(0, 7), x + cellW / 2, y + cellH - 12);
    } else if (card) {
      ctx.fillStyle = '#1e293b';
      ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText((card.title || 'CARD').slice(0, 7), x + cellW / 2, y + cellH / 2);
      ctx.fillStyle = '#64748b';
      ctx.font = '600 14px monospace';
      ctx.fillText(card.cardCode || '#00', x + cellW / 2, y + cellH / 2 + 26);
    } else {
      ctx.fillStyle = 'rgba(148,163,184,0.28)';
      ctx.fillRect(x, y, cellW, cellH);
      ctx.fillStyle = '#64748b';
      ctx.font = '700 28px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✦', x + cellW / 2, y + cellH / 2 + 8);
    }
    ctx.restore();
  }

  // Footer barcode & collector caption
  const barcodeY = Math.round(OUT_H * 0.785);
  ctx.fillStyle = 'rgba(15,23,42,0.85)';
  let bx = Math.round(OUT_W * 0.34);
  for (let i = 0; i < 34; i++) {
    const bw = ((i * 7 + (opts.packCode?.charCodeAt(i % Math.max(1, opts.packCode.length)) || 5)) % 4) * 2 + 2;
    if (i % 2 === 0) {
      ctx.fillRect(bx, barcodeY, bw, 56);
    }
    bx += bw + 4;
  }

  ctx.fillStyle = '#334155';
  ctx.font = '600 19px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${opts.packCode || 'LP-01'} · HOLOGRAPHIC FOIL COLLECTIBLE`, OUT_W / 2, barcodeY + 86);

  ctx.fillStyle = '#475569';
  ctx.font = '500 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('1 Card Inside · Tear along dotted line to reveal & unseal', OUT_W / 2, barcodeY + 118);

  ctx.restore();

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width: OUT_W,
    height: OUT_H,
  };
}
