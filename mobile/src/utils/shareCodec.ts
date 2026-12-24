import AsyncStorage from '@react-native-async-storage/async-storage';
import QRCode from 'qrcode';
import { Platform } from 'react-native';
import type { CardDefinition, UserCardInstance } from '../types/card';

const SHARE_SNAPSHOTS_KEY = 'lifepack_shared_snapshots_v2';

export interface ShareSnapshotPayload {
  shareId: string;
  cardId: string;
  cardCode: string;
  cardTitle: string;
  /** 仅当用户主动勾选「附带我的卡背寄语」时才会保存，默认为空字符串以保护隐私 */
  sharedNote: string;
  recordDate: string;
  createdAt: string;
}

function randomShareId(): string {
  return `lp${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function getShareWebOrigin(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'https://lifepack.app';
}

export async function createCardShareRecord(params: {
  card: CardDefinition;
  instance?: UserCardInstance | null;
  includePersonalNote: boolean;
  personalNote?: string;
  recordDate: string;
}): Promise<{
  shareId: string;
  shareUrl: string;
  routePath: string;
  snapshot: ShareSnapshotPayload;
}> {
  const { card, instance, includePersonalNote, personalNote, recordDate } = params;
  const shareId = instance?.shareId || randomShareId();
  const optedInNote =
    includePersonalNote && personalNote?.trim()
      ? personalNote.trim().slice(0, 140)
      : '';

  const snapshot: ShareSnapshotPayload = {
    shareId,
    cardId: card.id,
    cardCode: card.cardCode,
    cardTitle: card.title,
    sharedNote: optedInNote,
    recordDate,
    createdAt: new Date().toISOString(),
  };

  try {
    const raw = await AsyncStorage.getItem(SHARE_SNAPSHOTS_KEY);
    const map: Record<string, ShareSnapshotPayload> = raw ? JSON.parse(raw) : {};
    map[shareId] = snapshot;
    await AsyncStorage.setItem(SHARE_SNAPSHOTS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }

  const qs = new URLSearchParams();
  qs.set('c', card.id);
  qs.set('d', recordDate);
  // 严格隐私边界：默认绝不将私密文字拼入 URL，仅当用户显式开启开关才附带
  if (optedInNote) {
    qs.set('n', optedInNote);
  }

  const routePath = `/share/${shareId}?${qs.toString()}`;
  const shareUrl = `${getShareWebOrigin()}${routePath}`;
  return { shareId, shareUrl, routePath, snapshot };
}

export async function loadShareSnapshot(
  shareId: string
): Promise<ShareSnapshotPayload | null> {
  if (!shareId) return null;
  try {
    const raw = await AsyncStorage.getItem(SHARE_SNAPSHOTS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, ShareSnapshotPayload>;
    return map[shareId] || null;
  } catch {
    return null;
  }
}

export function drawQrMatrixOnCanvas(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  boxSize: number
): void {
  const qr = QRCode.create(text || 'https://lifepack.app', {
    errorCorrectionLevel: 'M',
  });
  const modules = qr.modules;
  const count = modules.size;
  const marginModules = 2;
  const totalModules = count + marginModules * 2;
  const cellSize = boxSize / totalModules;

  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(x, y, boxSize, boxSize, 12);
  ctx.fill();

  ctx.fillStyle = '#18181B';
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (modules.get(row, col)) {
        const px = x + (col + marginModules) * cellSize;
        const py = y + (row + marginModules) * cellSize;
        ctx.fillRect(px, py, Math.ceil(cellSize), Math.ceil(cellSize));
      }
    }
  }
  ctx.restore();
}
