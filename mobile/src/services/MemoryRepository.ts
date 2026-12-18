import AsyncStorage from '@react-native-async-storage/async-storage';
import { MemoryRecord, UpsertMemoryInput } from '../types/memory';
import type { UserCardInstance } from '../types/card';
import type { IMemoryRepository } from './contracts';

const MEMORY_RECORDS_STORAGE_KEY = 'lifepack_memory_records_v1';

class MemoryRepositoryImpl implements IMemoryRepository {
  private records: MemoryRecord[] = [];
  private initialized = false;

  private async init(): Promise<void> {
    if (this.initialized) return;
    try {
      const raw = await AsyncStorage.getItem(MEMORY_RECORDS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.records = Array.isArray(parsed)
          ? parsed.filter((r) => r && typeof r.instanceId === 'string')
          : [];
      } else {
        this.records = [];
      }
    } catch {
      this.records = [];
    }
    this.initialized = true;
  }

  private async persist(): Promise<void> {
    try {
      await AsyncStorage.setItem(
        MEMORY_RECORDS_STORAGE_KEY,
        JSON.stringify(this.records)
      );
    } catch {
      // ignore storage failure gracefully
    }
  }

  /**
   * 一次性幂等迁移：将历史平铺在 UserCardInstance 上的 memoryText/memoryPhotoUri 迁入独立仓储
   */
  async migrateFromLegacyInstances(instances: UserCardInstance[]): Promise<void> {
    await this.init();
    let changed = false;
    for (const inst of instances || []) {
      if (!inst?.instanceId) continue;
      const legacyText =
        typeof inst.memoryText === 'string' ? inst.memoryText.trim() : '';
      const legacyPhoto =
        typeof inst.memoryPhotoUri === 'string' ? inst.memoryPhotoUri.trim() : '';
      if (!legacyText && !legacyPhoto) continue;

      const exists = this.records.some((r) => r.instanceId === inst.instanceId);
      if (!exists) {
        const ts = inst.completedAt || inst.collectedAt || inst.obtainedAt || new Date().toISOString();
        this.records.push({
          id: `mem-${inst.instanceId}`,
          instanceId: inst.instanceId,
          text: legacyText || undefined,
          photoUri: legacyPhoto || undefined,
          visibility: 'PRIVATE',
          createdAt: ts,
          updatedAt: ts,
        });
        changed = true;
      }
    }
    if (changed) {
      await this.persist();
    }
  }

  async getAllMemories(): Promise<MemoryRecord[]> {
    await this.init();
    return this.records.map((r) => ({ ...r }));
  }

  async getMemoryByInstanceId(
    instanceId: string
  ): Promise<MemoryRecord | undefined> {
    await this.init();
    const found = this.records.find((r) => r.instanceId === instanceId);
    return found ? { ...found } : undefined;
  }

  /**
   * 幂等写入/更新：每个 instanceId 始终保持唯一一条记录；
   * 若 text 与 photo 均被清空，则删除记录并返回 null（不保留空壳记录）。
   */
  async upsertMemory(
    instanceId: string,
    input: UpsertMemoryInput
  ): Promise<MemoryRecord | null> {
    await this.init();
    const cleanedText =
      typeof input.text === 'string' ? input.text.trim() : undefined;
    const cleanedPhoto =
      typeof input.photoUri === 'string' ? input.photoUri.trim() : undefined;
    const cleanedAssetIds =
      Array.isArray(input.photoAssetIds) && input.photoAssetIds.length > 0
        ? input.photoAssetIds.filter(Boolean)
        : undefined;

    const existingIdx = this.records.findIndex(
      (r) => r.instanceId === instanceId
    );
    const existing = existingIdx >= 0 ? this.records[existingIdx] : undefined;

    const nextText =
      input.text !== undefined ? cleanedText || undefined : existing?.text;
    const nextPhoto =
      input.photoUri !== undefined
        ? cleanedPhoto || undefined
        : existing?.photoUri;
    const nextAssets =
      input.photoAssetIds !== undefined
        ? cleanedAssetIds
        : existing?.photoAssetIds;

    if (!nextText && !nextPhoto && (!nextAssets || nextAssets.length === 0)) {
      if (existingIdx >= 0) {
        this.records.splice(existingIdx, 1);
        await this.persist();
      }
      return null;
    }

    const now = new Date().toISOString();
    if (existingIdx >= 0 && existing) {
      const updated: MemoryRecord = {
        ...existing,
        text: nextText,
        photoUri: nextPhoto,
        photoAssetIds: nextAssets,
        visibility: 'PRIVATE',
        updatedAt: now,
      };
      this.records[existingIdx] = updated;
      await this.persist();
      return { ...updated };
    }

    const created: MemoryRecord = {
      id: `mem-${instanceId}-${Date.now()}`,
      instanceId,
      text: nextText,
      photoUri: nextPhoto,
      photoAssetIds: nextAssets,
      visibility: 'PRIVATE',
      createdAt: now,
      updatedAt: now,
    };
    this.records.unshift(created);
    await this.persist();
    return { ...created };
  }

  /**
   * 独立删除单张卡的记忆：只移除 MemoryRecord，绝不影响 UserCardInstance 与 CardDefinition。
   */
  async deleteMemory(instanceId: string): Promise<boolean> {
    await this.init();
    const before = this.records.length;
    this.records = this.records.filter((r) => r.instanceId !== instanceId);
    if (this.records.length !== before) {
      await this.persist();
      return true;
    }
    return false;
  }

  async exportMemoriesJson(): Promise<string> {
    await this.init();
    return JSON.stringify(
      {
        schema: 'lifepack.memories.v1',
        exportedAt: new Date().toISOString(),
        count: this.records.length,
        records: this.records,
      },
      null,
      2
    );
  }

  async resetAll(): Promise<void> {
    this.records = [];
    this.initialized = true;
    try {
      await AsyncStorage.removeItem(MEMORY_RECORDS_STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  /**
   * 仅供自动化测试验证冷启动持久化恢复使用
   */
  async reloadFromStorage(): Promise<void> {
    this.initialized = false;
    this.records = [];
    await this.init();
  }
}

export const MemoryRepository = new MemoryRepositoryImpl();
