import AsyncStorage from '@react-native-async-storage/async-storage';
import { CardDefinition, UserCardInstance } from '../types/card';
import { INITIAL_USER_INSTANCES } from '../data/mockCards';
import { CardRepository } from './CardRepository';
import {
  AchievementService,
  type UnsealSettlementResult,
} from './AchievementService';
import { PackRepository } from './PackRepository';
import { MemoryRepository } from './MemoryRepository';
import { TaskRepository } from './TaskRepository';
import type { CollectInstanceOptions, ICollectionRepository } from './contracts';

const INSTANCES_STORAGE_KEY = 'lifepack_user_card_instances_v1';

class CollectionRepositoryImpl implements ICollectionRepository {
  private instances: UserCardInstance[] = [];
  private initialized = false;
  private lastSettlement: UnsealSettlementResult | null = null;

  private normalizeInstances(): boolean {
    let mutated = false;
    let maxSerial = 0;

    for (const inst of this.instances) {
      if (
        typeof inst.personalSerialNumber === 'number' &&
        inst.personalSerialNumber > maxSerial
      ) {
        maxSerial = inst.personalSerialNumber;
      }
      if (!inst.cardVersion) {
        inst.cardVersion = 1;
        mutated = true;
      }
      if (!inst.drawnAt && inst.obtainedAt) {
        inst.drawnAt = inst.obtainedAt;
        mutated = true;
      }
      if (inst.status === 'COLLECTED' && !inst.collectedAt) {
        inst.collectedAt = inst.completedAt || inst.obtainedAt || new Date().toISOString();
        mutated = true;
      }
    }

    // 为历史已收藏实例按时间顺序稳定补齐 personalSerialNumber（绝不打乱已有序号）
    const unnumberedCollected = this.instances
      .filter((i) => i.status === 'COLLECTED' && !i.personalSerialNumber)
      .sort((a, b) => {
        const ta = a.collectedAt || a.completedAt || a.obtainedAt || '';
        const tb = b.collectedAt || b.completedAt || b.obtainedAt || '';
        return ta.localeCompare(tb);
      });

    for (const inst of unnumberedCollected) {
      maxSerial += 1;
      inst.personalSerialNumber = maxSerial;
      mutated = true;
    }

    return mutated;
  }

  private getNextSerialNumber(): number {
    let maxSerial = 0;
    for (const inst of this.instances) {
      if (
        typeof inst.personalSerialNumber === 'number' &&
        inst.personalSerialNumber > maxSerial
      ) {
        maxSerial = inst.personalSerialNumber;
      }
    }
    return maxSerial + 1;
  }

  private async init() {
    if (this.initialized) return;
    try {
      const stored = await AsyncStorage.getItem(INSTANCES_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        this.instances = Array.isArray(parsed)
          ? parsed
          : INITIAL_USER_INSTANCES.map((i) => ({ ...i }));
      } else {
        this.instances = INITIAL_USER_INSTANCES.map((i) => ({ ...i }));
      }
    } catch {
      this.instances = INITIAL_USER_INSTANCES.map((i) => ({ ...i }));
    }
    if (!Array.isArray(this.instances)) {
      this.instances = INITIAL_USER_INSTANCES.map((i) => ({ ...i }));
    }

    // 一次性幂等将历史实例上平铺的记忆字段迁入独立 MemoryRepository
    await MemoryRepository.migrateFromLegacyInstances(this.instances);

    const changed = this.normalizeInstances();
    this.initialized = true;
    if (changed) {
      await this.persist();
    }
  }

  async getUserCardInstances(): Promise<UserCardInstance[]> {
    await this.init();
    return this.instances.map((i) => ({ ...i }));
  }

  async getInstanceById(instanceId: string): Promise<UserCardInstance | undefined> {
    await this.init();
    const found = this.instances.find((i) => i.instanceId === instanceId);
    return found ? { ...found } : undefined;
  }

  /**
   * 幂等写入抽卡实例：同时按 instanceId 与 idempotencyKey 去重，绝不因连点/重放产生双份实例
   */
  async addInstance(instance: UserCardInstance): Promise<UserCardInstance> {
    await this.init();
    const existing = this.instances.find(
      (i) =>
        i.instanceId === instance.instanceId ||
        (Boolean(instance.idempotencyKey) &&
          i.idempotencyKey === instance.idempotencyKey)
    );

    if (existing) {
      return { ...existing };
    }

    const normalized: UserCardInstance = {
      ...instance,
      cardVersion: instance.cardVersion ?? 1,
      drawnAt: instance.drawnAt || instance.obtainedAt || new Date().toISOString(),
      obtainedAt: instance.obtainedAt || instance.drawnAt || new Date().toISOString(),
    };

    this.instances.unshift(normalized);
    await this.persist();
    return { ...normalized };
  }

  /**
   * 接受生活奇遇：SEALED -> ACTIVE（已进入 COMPLETED / COLLECTED 时不回退）
   */
  async acceptTask(instanceId: string): Promise<UserCardInstance | undefined> {
    await this.init();
    const instance = this.instances.find((i) => i.instanceId === instanceId);
    if (!instance) return undefined;

    if (instance.status === 'SEALED') {
      instance.status = 'ACTIVE';
      instance.acceptedAt = instance.acceptedAt || new Date().toISOString();
      instance.deferredAt = undefined;
      await this.persist();
    } else if (instance.status === 'ACTIVE' && instance.deferredAt) {
      instance.deferredAt = undefined;
      await this.persist();
    }
    return { ...instance };
  }

  /**
   * 暂存 / 稍后再做：零惩罚、不回退状态，仅标记暂存时间便于安静退回
   */
  async deferTask(instanceId: string): Promise<UserCardInstance | undefined> {
    await this.init();
    const instance = this.instances.find((i) => i.instanceId === instanceId);
    if (!instance) return undefined;

    if (instance.status === 'SEALED' || instance.status === 'ACTIVE') {
      instance.deferredAt = new Date().toISOString();
      await this.persist();
    }
    return { ...instance };
  }

  /**
   * 安全换一个任务（仅对未收藏的 SEALED / ACTIVE 生效，零惩罚且锁定新卡版本号）
   */
  async swapInstanceCard(
    instanceId: string,
    nextCard: CardDefinition
  ): Promise<UserCardInstance | undefined> {
    await this.init();
    const instance = this.instances.find((i) => i.instanceId === instanceId);
    if (!instance) return undefined;
    if (instance.status === 'COLLECTED' || instance.status === 'COMPLETED') {
      return { ...instance };
    }

    instance.cardId = nextCard.id;
    instance.cardVersion = nextCard.assetVersion ?? 1;
    instance.status = 'SEALED';
    instance.acceptedAt = undefined;
    instance.deferredAt = undefined;
    await this.persist();
    return { ...instance };
  }

  /**
   * 标记任务已完成：SEALED | ACTIVE -> COMPLETED（等待可选记忆或直接收藏，绝不降级已收藏卡）
   */
  async markTaskCompleted(instanceId: string): Promise<UserCardInstance | undefined> {
    await this.init();
    const instance = this.instances.find((i) => i.instanceId === instanceId);
    if (!instance) return undefined;

    if (instance.status === 'SEALED' || instance.status === 'ACTIVE') {
      instance.status = 'COMPLETED';
      instance.completedAt = instance.completedAt || new Date().toISOString();
      instance.deferredAt = undefined;
      await this.persist();
    }
    return { ...instance };
  }

  consumeLastUnsealSettlement(): UnsealSettlementResult | null {
    const val = this.lastSettlement;
    this.lastSettlement = null;
    return val;
  }

  private async settleFirstTimeUnseal(instance: UserCardInstance): Promise<void> {
    if (instance.xpAwarded) return;
    try {
      const allCards = await CardRepository.getAllCards();
      const card = allCards.find((c) => c.id === instance.cardId);
      const settlement = await AchievementService.settleCardUnseal(
        instance,
        card,
        allCards,
        this.instances
      );
      instance.xpAwarded = true;
      this.lastSettlement = settlement;
    } catch {
      // 成就结算失败不应阻塞卡片收藏
      instance.xpAwarded = true;
    }
  }

  /**
   * 正式收进卡册（幂等）：
   * - 状态流转至 COLLECTED；
   * - 首次收藏分配个人唯一序号 personalSerialNumber；
   * - 可选记忆写入独立 MemoryRepository（无文字无图同样合法）；
   * - 首次收藏自动点亮下一块拼图碎片并结算成就经验，重复调用零副作用。
   */
  async collectInstance(
    instanceId: string,
    options?: CollectInstanceOptions
  ): Promise<UserCardInstance | undefined> {
    await this.init();
    const instance = this.instances.find((i) => i.instanceId === instanceId);
    if (!instance) return undefined;

    const now = new Date().toISOString();
    const wasAlreadyCollected = instance.status === 'COLLECTED';

    instance.status = 'COLLECTED';
    instance.completedAt = instance.completedAt || now;
    instance.collectedAt = instance.collectedAt || now;
    instance.deferredAt = undefined;

    if (!instance.personalSerialNumber) {
      instance.personalSerialNumber = this.getNextSerialNumber();
    }

    // 可选写入独立 MemoryRepository（绝不写入假默认文案）
    if (
      options &&
      (options.memoryText !== undefined || options.memoryPhotoUri !== undefined)
    ) {
      await MemoryRepository.upsertMemory(instance.instanceId, {
        text: options.memoryText,
        photoUri: options.memoryPhotoUri,
      });
    }

    // 首次收藏点亮拼图碎片（V1.0 §2.8 & C4）
    if (!instance.puzzleAwarded) {
      instance.puzzleAwarded = true;
      try {
        await TaskRepository.awardNextPuzzlePiece();
      } catch {
        // ignore puzzle storage failure
      }
    }

    if (!wasAlreadyCollected || !instance.xpAwarded) {
      await this.settleFirstTimeUnseal(instance);
    }

    await this.persist();
    return { ...instance };
  }

  async completeTask(
    instanceId: string,
    memoryText?: string,
    memoryPhotoUri?: string
  ): Promise<UserCardInstance | undefined> {
    const hasMemoryInput =
      memoryText !== undefined || memoryPhotoUri !== undefined;
    return this.collectInstance(
      instanceId,
      hasMemoryInput
        ? {
            memoryText,
            memoryPhotoUri,
          }
        : undefined
    );
  }

  async getLatestSealedOrActiveInstance(): Promise<UserCardInstance | undefined> {
    await this.init();
    const found = this.instances.find(
      (i) =>
        i.status === 'SEALED' ||
        i.status === 'ACTIVE' ||
        i.status === 'COMPLETED'
    );
    return found ? { ...found } : undefined;
  }

  /**
   * 获取首页展柜应当展示的今日焦点卡片（无论处于 SEALED / ACTIVE / COMPLETED / COLLECTED 均保持驻留）
   */
  async getTodayShowcaseInstance(
    todayInstanceId?: string | null,
    todayIsoDate?: string
  ): Promise<UserCardInstance | undefined> {
    await this.init();
    if (todayInstanceId) {
      const exact = this.instances.find((i) => i.instanceId === todayInstanceId);
      if (exact) return { ...exact };
    }
    if (todayIsoDate) {
      const drawnToday = this.instances.find((i) => {
        const ts = i.drawnAt || i.obtainedAt;
        return typeof ts === 'string' && ts.slice(0, 10) === todayIsoDate;
      });
      if (drawnToday) return { ...drawnToday };
    }
    const pending = this.instances.find(
      (i) =>
        i.status === 'SEALED' ||
        i.status === 'ACTIVE' ||
        i.status === 'COMPLETED'
    );
    return pending ? { ...pending } : undefined;
  }

  async getActiveTaskInstance(): Promise<UserCardInstance | undefined> {
    return this.getLatestSealedOrActiveInstance();
  }

  async unsealInstance(
    instanceId: string,
    _memoryOption?: string,
    memoryText?: string
  ): Promise<UserCardInstance | undefined> {
    return this.collectInstance(
      instanceId,
      memoryText !== undefined ? { memoryText } : undefined
    );
  }

  async toggleFavorite(instanceId: string): Promise<UserCardInstance | undefined> {
    await this.init();
    const instance = this.instances.find((i) => i.instanceId === instanceId);
    if (instance) {
      instance.isFavorite = !instance.isFavorite;
      await this.persist();
      return { ...instance };
    }
    return undefined;
  }

  /**
   * 安全重置用户收集卡片状态（清空实例与独立记忆，恢复初始演示状态，绝不抹除用户系统偏好）
   */
  async resetProgression(): Promise<void> {
    this.instances = INITIAL_USER_INSTANCES.map((i) => ({ ...i }));
    this.lastSettlement = null;
    await MemoryRepository.resetAll();
    await MemoryRepository.migrateFromLegacyInstances(this.instances);
    this.normalizeInstances();
    this.initialized = true;
    await this.persist();
    await Promise.all([
      AchievementService.resetProgression(),
      PackRepository.resetProgression(),
    ]);
  }

  async reloadFromStorage(): Promise<void> {
    this.initialized = false;
    this.instances = [];
    await this.init();
  }

  private async persist() {
    try {
      await AsyncStorage.setItem(INSTANCES_STORAGE_KEY, JSON.stringify(this.instances));
    } catch {
      // ignore
    }
  }
}

export const CollectionRepository = new CollectionRepositoryImpl();
