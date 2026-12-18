/**
 * LIFE PACK V1.0 — 独立用户记忆模型（与 CardDefinition、UserCardInstance 严格解耦）
 * 规则：
 * 1. 每张卡片实例最多对应一条可选的私人 MemoryRecord；
 * 2. 删除 MemoryRecord 绝不删除卡片实例与收藏状态；
 * 3. 不留文字也不传照片同样属于合法完整状态（MemoryStatus = 'NONE'）。
 */

export type MemoryStatus = 'NONE' | 'TEXT' | 'PHOTO' | 'TEXT_AND_PHOTO';

export interface MemoryRecord {
  id: string;
  instanceId: string;
  text?: string;
  photoUri?: string;
  photoAssetIds?: string[];
  visibility: 'PRIVATE';
  createdAt: string;
  updatedAt: string;
}

export interface UpsertMemoryInput {
  text?: string;
  photoUri?: string;
  photoAssetIds?: string[];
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
  return `我的第 ${String(Math.floor(serial)).padStart(3, '0')} 张`;
}
