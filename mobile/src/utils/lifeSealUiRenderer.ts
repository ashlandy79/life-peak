import type { LifeSealCardMeta, RimColorType } from '../core/tcgTypes';
import {
  EVENT_MATERIAL_STYLES,
  SEASONAL_MATERIAL_STYLE,
} from '../types/card';
import { traceMindstoneArtWindowPath } from './mindstoneVectors';

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawConcaveFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  fill: string
) {
  const c = outerR * 0.24;
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  ctx.quadraticCurveTo(cx + c, cy - c, cx + outerR, cy);
  ctx.quadraticCurveTo(cx + c, cy + c, cx, cy + outerR);
  ctx.quadraticCurveTo(cx - c, cy + c, cx - outerR, cy);
  ctx.quadraticCurveTo(cx - c, cy - c, cx, cy - outerR);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCircularRingText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  color: string
) {
  const chars = Array.from(text);
  if (!chars.length) return;
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = '600 17px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const step = (Math.PI * 2) / chars.length;
  for (let i = 0; i < chars.length; i++) {
    const angle = -Math.PI / 2 + i * step;
    ctx.save();
    ctx.translate(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
    ctx.rotate(angle + Math.PI / 2);
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

/**
 * LIFE PACK V4.0 — 1:1 复刻 素材库/卡牌 (mymind MindStone) × 2.5D 分层 WebGL 卡面 UI 贴图
 * - 精准复刻白瓷外框 (#ffffff -> #f5f7fb -> #eef1f7) 与 #card-art-clip 左上圆弧凹口 + 底部微弧笑脸下缘；
 * - 中央画窗使用 evenodd 完整镂空透明，100% 透出下方 2.5D 三层视差原画与陀螺仪深度；
 * - 左上角微型环绕文字印章 ("LIFE PACK ARCHIVE • DREAM OR REALITY •") + 四芒凹星；
 * - 底部中央立体 3D 紫晶/事件灵珠 (mindstone-orb-bezel + caustic + specular)；
 * - 底部双行极简收藏元信息栏（左：斜切徽章 + 类型，右：序号 + 日轮徽，底：四颗四芒星 + 版权）。
 */
export async function renderLifeSealUiLayer(
  meta: LifeSealCardMeta,
  _rimColor: RimColorType,
  canvasSize: [number, number] = [1080, 1440]
): Promise<string> {
  if (typeof document === 'undefined') return '';
  const [W, H] = canvasSize;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, W, H);
  if (!meta.enableOverlay) {
    return canvas.toDataURL('image/png');
  }

  const isSeasonal = meta.editionType === 'seasonal';
  const isSealed = meta.showSealCrest || meta.sectorState === 'sealed';
  const catStyle =
    EVENT_MATERIAL_STYLES[meta.badgeCategory] || EVENT_MATERIAL_STYLES.self;

  const shellFill = isSeasonal ? '#14192E' : '#F6F8FC';
  const inkMeta = isSeasonal ? 'rgba(226, 232, 240, 0.78)' : '#6C7688';
  const inkCredit = isSeasonal ? 'rgba(203, 213, 225, 0.50)' : '#A1AAB8';
  const badgeBg = isSeasonal ? '#5A6EA8' : '#8C9CB5';

  // 日常卡保留素材库/卡牌经典紫晶紫与事件色融合；限定卡呈冰晶紫罗兰
  const orbCore = isSeasonal ? '#F0F9FF' : '#FFF8FF';
  const orbLight = isSeasonal ? '#BAE6FD' : '#F5B8FF';
  const orbMid = isSeasonal ? '#818CF8' : catStyle.accentHex || '#B517FF';
  const orbDeep = isSeasonal ? '#312E81' : '#7A00D4';

  const outerR = Math.round(W * 0.053);
  const pad = Math.round(W * 0.029);
  const artX = pad;
  const artY = pad;
  const artW = W - pad * 2;
  const artH = Math.round(H * 0.835);
  const artBottom = artY + artH;

  // 1. 卡片实体白瓷外壳（通过 evenodd 精确镂空 #card-art-clip 画窗，完整保留 2.5D 景深层）
  ctx.save();
  ctx.beginPath();
  roundRectPath(ctx, 0, 0, W, H, outerR);
  traceMindstoneArtWindowPath(ctx, artX, artY, artW, artH);

  const shellGrad = ctx.createLinearGradient(0, 0, W * 0.85, H);
  if (isSeasonal) {
    shellGrad.addColorStop(0, '#1D2442');
    shellGrad.addColorStop(0.58, '#14192E');
    shellGrad.addColorStop(1, '#1A1C38');
  } else {
    shellGrad.addColorStop(0, '#FFFFFF');
    shellGrad.addColorStop(0.58, '#F5F7FB');
    shellGrad.addColorStop(1, '#EEF1F7');
  }
  ctx.fillStyle = shellGrad;
  ctx.fill('evenodd');
  ctx.restore();

  // 2. 细腻边缘高光与右缘金属微缺口（.card-right-notch）
  ctx.save();
  roundRectPath(ctx, 3, 3, W - 6, H - 6, outerR - 2);
  if (isSeasonal) {
    const rimGrad = ctx.createLinearGradient(0, 0, W, H);
    rimGrad.addColorStop(0, 'rgba(186, 230, 253, 0.72)');
    rimGrad.addColorStop(0.5, 'rgba(196, 181, 253, 0.56)');
    rimGrad.addColorStop(1, 'rgba(147, 197, 253, 0.72)');
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 4.5;
  } else {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = 3.5;
  }
  ctx.stroke();

  // 右侧金属小缺口装饰
  const notchX = W - 11;
  const notchY = Math.round(H * 0.45);
  const notchH = 104;
  const notchGrad = ctx.createLinearGradient(notchX, notchY, notchX, notchY + notchH);
  notchGrad.addColorStop(0, 'rgba(185, 195, 210, 0)');
  notchGrad.addColorStop(0.5, isSeasonal ? 'rgba(186, 230, 253, 0.65)' : 'rgba(175, 186, 204, 0.75)');
  notchGrad.addColorStop(1, 'rgba(185, 195, 210, 0)');
  ctx.fillStyle = notchGrad;
  ctx.beginPath();
  ctx.roundRect(notchX, notchY, 6, notchH, 3);
  ctx.fill();
  ctx.restore();

  // 3. 左上角圆形微排版印章（对齐 卡牌/ .card-corner-seal）
  const sealCx = artX + Math.round(artW * 0.082);
  const sealCy = artY + Math.round(artH * 0.062);
  drawCircularRingText(
    ctx,
    'IS THIS A DREAM OR REALITY? • ',
    sealCx,
    sealCy,
    60,
    isSeasonal ? 'rgba(186, 230, 253, 0.72)' : '#98A2B2'
  );
  drawConcaveFourPointStar(
    ctx,
    sealCx,
    sealCy,
    25,
    isSeasonal ? '#BAE6FD' : '#939CAD'
  );

  // 4. 画窗内底部轻雾护底 + 居中衬线体大标题与双行诗意短句（对齐 "The Gardener"）
  ctx.save();
  ctx.beginPath();
  traceMindstoneArtWindowPath(ctx, artX, artY, artW, artH);
  ctx.clip();

  const vigH = Math.round(artH * 0.34);
  const vigGrad = ctx.createLinearGradient(0, artBottom - vigH, 0, artBottom);
  vigGrad.addColorStop(0, 'rgba(72, 62, 78, 0)');
  vigGrad.addColorStop(0.55, 'rgba(54, 46, 62, 0.24)');
  vigGrad.addColorStop(1, 'rgba(34, 28, 42, 0.56)');
  ctx.fillStyle = vigGrad;
  ctx.fillRect(artX, artBottom - vigH, artW, vigH);

  // 待启封极简胶囊
  if (isSealed) {
    const pillW = 184;
    const pillH = 48;
    const pillX = artX + artW - pillW - 26;
    const pillY = artY + 26;
    ctx.save();
    roundRectPath(ctx, pillX, pillY, pillW, pillH, 24);
    ctx.fillStyle = 'rgba(20, 24, 38, 0.46)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '600 21px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('待启封', pillX + pillW / 2, pillY + pillH / 2 + 1);
    ctx.restore();
  }

  const titleText = (meta.taskMainText || '今日生活小事').trim();
  const subText = (meta.taskSubText || '').trim();
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(42, 28, 38, 0.36)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 3;
  ctx.font = '500 84px "Cormorant Garamond", Georgia, "Songti SC", "STSong", serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(titleText, W / 2, artBottom - (subText ? 152 : 112), artW - 96);

  if (subText) {
    ctx.shadowBlur = 12;
    ctx.font = '400 28px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.fillText(subText, W / 2, artBottom - 98, artW - 128);
  }
  ctx.restore();
  ctx.restore(); // end art clip

  // 5. 底部正中立体 3D 灵珠（1:1 复刻 .mindstone-orb-bezel + 紫晶玻璃高光球）
  const gemCx = W / 2;
  const gemCy = artBottom - 8;
  const bezelR = Math.round(W * 0.068);
  const orbR = bezelR - 11;

  ctx.save();
  // 白色微隆起承托环
  ctx.shadowColor = isSeasonal ? 'rgba(99, 102, 241, 0.38)' : 'rgba(102, 22, 175, 0.34)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = shellFill;
  ctx.beginPath();
  ctx.arc(gemCx, gemCy, bezelR, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // 3D 晶体灵珠核心渐变
  const orbGrad = ctx.createRadialGradient(
    gemCx + orbR * 0.28,
    gemCy - orbR * 0.34,
    orbR * 0.08,
    gemCx - orbR * 0.14,
    gemCy + orbR * 0.22,
    orbR * 1.15
  );
  orbGrad.addColorStop(0, orbCore);
  orbGrad.addColorStop(0.22, orbLight);
  orbGrad.addColorStop(0.56, orbMid);
  orbGrad.addColorStop(1, orbDeep);
  ctx.fillStyle = orbGrad;
  ctx.beginPath();
  ctx.arc(gemCx, gemCy, orbR, 0, Math.PI * 2);
  ctx.fill();

  // 内部微光四角星印记
  drawConcaveFourPointStar(ctx, gemCx, gemCy + 2, orbR * 0.50, 'rgba(255, 255, 255, 0.92)');

  // 右上角玻璃镜面反光点（.mindstone-orb-specular）
  ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
  ctx.beginPath();
  ctx.ellipse(
    gemCx + orbR * 0.34,
    gemCy - orbR * 0.42,
    orbR * 0.26,
    orbR * 0.16,
    0.55,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.restore();

  // 6. 底部双行收藏元数据栏（对齐 卡牌/ .card-footer）
  const metaRowY = artBottom + Math.round((H - artBottom) * 0.43);
  const creditRowY = H - 34;

  // 左侧斜切徽章（D / S）+ 分类名
  ctx.save();
  const badgeW = 68;
  const badgeH = 52;
  const badgeX = artX + 10;
  const badgeY = metaRowY - badgeH / 2;
  ctx.save();
  ctx.translate(badgeX + badgeW / 2, badgeY + badgeH / 2);
  ctx.transform(1, 0, -0.17, 1, 0, 0);
  roundRectPath(ctx, -badgeW / 2, -badgeH / 2, badgeW, badgeH, 12);
  ctx.fillStyle = badgeBg;
  ctx.fill();
  ctx.font = '700 italic 34px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isSeasonal ? 'S' : (catStyle.enLabel || 'L').slice(0, 1), 0, 2);
  ctx.restore();

  ctx.font = '500 29px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillStyle = inkMeta;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const leftText = isSeasonal
    ? meta.seasonalLabel || SEASONAL_MATERIAL_STYLE.label
    : `${catStyle.label} · Milestone`;
  ctx.fillText(leftText, badgeX + badgeW + 18, metaRowY + 1, W * 0.32);

  // 右侧编号 + 日轮圆徽
  const sunR = 26;
  const sunCx = artX + artW - 10 - sunR;
  ctx.fillStyle = isSeasonal ? '#6378B8' : '#9CA8BE';
  ctx.beginPath();
  ctx.arc(sunCx, metaRowY, sunR, 0, Math.PI * 2);
  ctx.fill();
  drawConcaveFourPointStar(ctx, sunCx, metaRowY, 15, '#FFFFFF');

  ctx.font = '500 28px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
  ctx.fillStyle = inkMeta;
  ctx.textAlign = 'right';
  ctx.fillText(meta.cardNumber || 'LP-0001', sunCx - sunR - 16, metaRowY + 1);
  ctx.restore();

  // 底行：Art by LIFE PACK | 4 颗四芒凹星 | © LIFE PACK
  ctx.save();
  ctx.font = '400 23px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
  ctx.fillStyle = inkCredit;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillText('Art by LIFE PACK', artX + 12, creditRowY);
  ctx.textAlign = 'right';
  ctx.fillText('© LIFE PACK Archive', artX + artW - 12, creditRowY);

  const starCount = 4;
  const starGap = 28;
  const starStartX = W / 2 - ((starCount - 1) * starGap) / 2;
  const starColor = isSeasonal ? 'rgba(186, 230, 253, 0.72)' : '#5B6372';
  for (let i = 0; i < starCount; i++) {
    drawConcaveFourPointStar(ctx, starStartX + i * starGap, creditRowY - 8, 9, starColor);
  }
  ctx.restore();

  return canvas.toDataURL('image/png');
}
