/**
 * LIFE PACK V2.1 — 独立用户记忆模型（与 CardDefinition、UserCardInstance 严格解耦）
 * 规则：
 * 1. 每张卡片实例对应可选的私人 MemoryRecord（默认严格 PRIVATE）；
 * 2. 删除 MemoryRecord 绝不删除卡片实例与收藏序号；
 * 3. 不留文字、不传照片、不填地点同样属于合法完整收藏（MemoryStatus = 'NONE'）。
 */

export type MemoryStatus = 'NONE' | 'TEXT' | 'PHOTO' | 'TEXT_AND_PHOTO';

export interface MemoryRecord {
  id: string;
  instanceId: string;
  text?: string;
  photoUri?: string;
  photoAssetIds?: string[];
  locationText?: string; // V2.0 §4.3 自愿记录的地点（绝不强制采集 GPS）
  visibility: 'PRIVATE';
  createdAt: string;
  updatedAt: string;
}

export interface UpsertMemoryInput {
  text?: string;
  photoUri?: string;
  photoAssetIds?: string[];
  locationText?: string;
}

export function deriveMemoryStatus(record?: MemoryRecord | null): MemoryStatus {
  if (!record) return 'NONE';
  const hasText = Boolean(record.text && record.text.trim().length > 0);
  const hasPhoto = Boolean(
    (record.photoUri && record.photoUri.trim().length > 0) ||
      (Array.isArray(record.photoAssetIds) && record.photoAssetIds.length > 0)
  );
  if (hasText && hasPhoto) return 'TEXT_AND_PHOTO';
  if (hasPhoto) return 'PHOTO';
  if (hasText) return 'TEXT';
  return 'NONE';
}

export function formatPersonalSerial(serial?: number): string {
  if (!serial || serial < 1) return '';
  return `NO.${String(Math.floor(serial)).padStart(3, '0')}`;
}
