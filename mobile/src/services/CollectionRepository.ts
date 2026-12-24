import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  SeriesDefinition,
  UserCardInstance,
  normalizeUserCardStatus,
} from '../types/card';
import { deriveMemoryStatus } from '../types/memory';
import { CardRepository } from './CardRepository';
import { PackRepository, getTodayIsoDate } from './PackRepository';
import { MemoryRepository } from './MemoryRepository';
import { AnalyticsService } from './AnalyticsService';
import type {
  CollectInstanceOptions,
  ICollectionRepository,
  SeriesProgressSnapshot,
} from './contracts';

const INSTANCES_STORAGE_KEY = 'lifepack_user_card_instances_v2';

/**
 * LIFE PACK V2.1 个人卡牌实例仓储：
 * 1. 新用户 100% 干净零假数据起航（绝不预填 16 张伪造记忆）；
 * 2. 严格遵循 V2.0 §4.4 生命周期：SEALED -> ACTIVE -> UNLOCKED_MEMORY -> COLLECTED（及无惩罚 SKIPPED）；
 * 3. 移除所有 XP/等级/拼图耦合，新增「系列集齐解锁 3D 手办展台」实时检测与实体闪卡意向探针；
 * 4. 仅在设置页提供显式「加载演示合集」供内部预览完整卡册与 3D 奖励展台。
 */
class CollectionRepositoryImpl implements ICollectionRepository {
  private instances: UserCardInstance[] = [];
  private initialized = false;
  private newlyUnlockedSeriesQueue: SeriesDefinition[] = [];

  private normalizeInstances(): boolean {
    let mutated = false;
    let maxSerial = 0;

    for (const inst of this.instances) {
      const normalizedStatus = normalizeUserCardStatus(inst.status);
      if (inst.status !== normalizedStatus) {
        inst.status = normalizedStatus;
        mutated = true;
      }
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
      if (!inst.drawDate && (inst.drawnAt || inst.obtainedAt)) {
        inst.drawDate = (inst.drawnAt || inst.obtainedAt).slice(0, 10);
        mutated = true;
      }
      if (inst.status === 'COLLECTED' && !inst.collectedAt) {
        inst.collectedAt =
          inst.completedAt || inst.obtainedAt || new Date().toISOString();
        mutated = true;
      }
    }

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

  private async init(): Promise<void> {
    if (this.initialized) return;
    try {
      const stored = await AsyncStorage.getItem(INSTANCES_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        this.instances = Array.isArray(parsed) ? parsed : [];
      } else {
        // 新用户完全干净起航，不灌入伪造历史藏卡
        this.instances = [];
      }
    } catch {
      this.instances = [];
    }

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

    const now = new Date().toISOString();
    const normalized: UserCardInstance = {
      ...instance,
      status: normalizeUserCardStatus(instance.status),
      cardVersion: instance.cardVersion ?? 1,
      drawnAt: instance.drawnAt || instance.obtainedAt || now,
      obtainedAt: instance.obtainedAt || instance.drawnAt || now,
      drawDate: instance.drawDate || (instance.drawnAt || now).slice(0, 10),
    };

    this.instances.unshift(normalized);
    await this.persist();
    return { ...normalized };
  }

  /** SEALED -> ACTIVE（接受今日小事） */
  async acceptTask(instanceId: string): Promise<UserCardInstance | undefined> {
    await this.init();
    const instance = this.instances.find((i) => i.instanceId === instanceId);
    if (!instance) return undefined;

    if (instance.status === 'SEALED') {
      instance.status = 'ACTIVE';
      instance.acceptedAt = instance.acceptedAt || new Date().toISOString();
      instance.deferredAt = undefined;
      await this.persist();
      const card = await CardRepository.getCardById(instance.cardId);
      await AnalyticsService.track('task_accepted', {
        cardId: instance.cardId,
        cardCode: card?.cardCode || '',
        seriesId: card?.seriesId || '',
        eventCategory: card?.eventCategory || 'self',
      });
    } else if (instance.status === 'ACTIVE' && instance.deferredAt) {
      instance.deferredAt = undefined;
      await this.persist();
    }
    return { ...instance };
  }

  /** 暂时搁置（零惩罚，保留待办随时回来） */
  async deferTask(instanceId: string): Promise<UserCardInstance | undefined> {
    await this.init();
    const instance = this.instances.find((i) => i.instanceId === instanceId);
    if (!instance) return undefined;

    if (instance.status === 'SEALED' || instance.status === 'ACTIVE') {
      instance.deferredAt = new Date().toISOString();
      await this.persist();
      const card = await CardRepository.getCardById(instance.cardId);
      await AnalyticsService.track('task_deferred', {
        cardId: instance.cardId,
        cardCode: card?.cardCode || '',
        seriesId: card?.seriesId || '',
      });
    }
    return { ...instance };
  }

  /** 无惩罚跳过今日小事（不扣分、不重抽换卡、明天再开启新的一抽） */
  async skipTask(instanceId: string): Promise<UserCardInstance | undefined> {
    await this.init();
    const instance = this.instances.find((i) => i.instanceId === instanceId);
    if (!instance) return undefined;

    if (instance.status === 'SEALED' || instance.status === 'ACTIVE') {
      instance.status = 'SKIPPED';
      instance.skippedAt = new Date().toISOString();
      instance.deferredAt = undefined;
      await this.persist();
      const card = await CardRepository.getCardById(instance.cardId);
      await AnalyticsService.track('task_skipped', {
        cardId: instance.cardId,
        cardCode: card?.cardCode || '',
        seriesId: card?.seriesId || '',
      });
    }
    return { ...instance };
  }

  /** SEALED | ACTIVE -> UNLOCKED_MEMORY（完成体验，进入可选记忆阶段） */
  async unlockMemory(instanceId: string): Promise<UserCardInstance | undefined> {
    await this.init();
    const instance = this.instances.find((i) => i.instanceId === instanceId);
    if (!instance) return undefined;

    if (instance.status === 'SEALED' || instance.status === 'ACTIVE') {
      const now = new Date().toISOString();
      instance.status = 'UNLOCKED_MEMORY';
      instance.unlockedMemoryAt = instance.unlockedMemoryAt || now;
      instance.completedAt = instance.completedAt || now;
      instance.deferredAt = undefined;
      await this.persist();
      const card = await CardRepository.getCardById(instance.cardId);
      await AnalyticsService.track('task_completed', {
        cardId: instance.cardId,
        cardCode: card?.cardCode || '',
        seriesId: card?.seriesId || '',
        eventCategory: card?.eventCategory || 'self',
      });
    }
    return { ...instance };
  }

  /** 兼容旧方法别名 */
  async markTaskCompleted(instanceId: string): Promise<UserCardInstance | undefined> {
    return this.unlockMemory(instanceId);
  }

  consumeNewlyUnlockedSeries(): SeriesDefinition | null {
    return this.newlyUnlockedSeriesQueue.shift() || null;
  }

  /**
   * 正式收进卡册（严格幂等）：
   * - 流转至 COLLECTED 并分配个人序号；
   * - 可选记忆写入独立 MemoryRepository（无图无字同样完整入册）；
   * - 自动检测是否刚好集齐某 6 张小系列，从而解锁专属 3D 手办展台奖励！
   */
  async collectInstance(
    instanceId: string,
    options?: CollectInstanceOptions
  ): Promise<UserCardInstance | undefined> {
    await this.init();
    const instance = this.instances.find((i) => i.instanceId === instanceId);
    if (!instance) return undefined;

    const allSeries = await CardRepository.getAllSeries();
    const cardDef = await CardRepository.getCardById(instance.cardId);
    const prevUnlockedIds = new Set(
      (await this.getSeriesProgressList(allSeries))
        .filter((s) => s.isUnlocked3D)
        .map((s) => s.series.id)
    );

    const now = new Date().toISOString();
    const wasAlreadyCollected = instance.status === 'COLLECTED';

    instance.status = 'COLLECTED';
    instance.unlockedMemoryAt = instance.unlockedMemoryAt || now;
    instance.completedAt = instance.completedAt || now;
    instance.collectedAt = instance.collectedAt || now;
    instance.deferredAt = undefined;

    if (!instance.personalSerialNumber) {
      instance.personalSerialNumber = this.getNextSerialNumber();
    }

    if (
      options &&
      (options.memoryText !== undefined ||
        options.memoryPhotoUri !== undefined ||
        options.locationText !== undefined)
    ) {
      const savedMem = await MemoryRepository.upsertMemory(instance.instanceId, {
        text: options.memoryText,
        photoUri: options.memoryPhotoUri,
        locationText: options.locationText,
      });
      await AnalyticsService.track('memory_saved', {
        cardId: instance.cardId,
        cardCode: cardDef?.cardCode || '',
        memoryStatus: deriveMemoryStatus(savedMem),
      });
    } else if (!wasAlreadyCollected) {
      await AnalyticsService.track('memory_saved', {
        cardId: instance.cardId,
        cardCode: cardDef?.cardCode || '',
        memoryStatus: 'NONE',
      });
    }

    await this.persist();

    // 检测是否触发系列毕业（集齐 6 张解锁专属 3D 手办展台）
    if (!wasAlreadyCollected) {
      const nextProgress = await this.getSeriesProgressList(allSeries);
      for (const snap of nextProgress) {
        if (snap.isUnlocked3D && !prevUnlockedIds.has(snap.series.id)) {
          this.newlyUnlockedSeriesQueue.push(snap.series);
          await AnalyticsService.track('series_3d_unlocked', {
            seriesId: snap.series.id,
            collectedCount: snap.collectedCount,
            totalCount: snap.totalCount,
          });
        }
      }
    }

    return { ...instance };
  }

  /**
   * 实体闪卡意向探针（V2.0 §13.4 低成本验证实体付费意愿）
   */
  async togglePhysicalCardInterest(
    instanceId: string
  ): Promise<UserCardInstance | undefined> {
    await this.init();
    const instance = this.instances.find((i) => i.instanceId === instanceId);
    if (!instance) return undefined;
    instance.physicalCardInterested = !instance.physicalCardInterested;
    await this.persist();
    const card = await CardRepository.getCardById(instance.cardId);
    await AnalyticsService.track('physical_card_interest', {
      cardId: instance.cardId,
      cardCode: card?.cardCode || '',
      editionType: card?.editionType || 'daily',
      ipId: card?.ipId || 'none',
      interested: Boolean(instance.physicalCardInterested),
    });
    return { ...instance };
  }

  async toggleFavorite(instanceId: string): Promise<UserCardInstance | undefined> {
    await this.init();
    const instance = this.instances.find((i) => i.instanceId === instanceId);
    if (!instance) return undefined;
    instance.isFavorite = !instance.isFavorite;
    await this.persist();
    return { ...instance };
  }

  async getSeriesProgressList(
    seriesList: SeriesDefinition[]
  ): Promise<SeriesProgressSnapshot[]> {
    await this.init();
    const collectedCardIds = new Set(
      this.instances
        .filter((i) => i.status === 'COLLECTED')
        .map((i) => i.cardId)
    );
    return seriesList.map((series) => {
      const matched = series.cardIds.filter((cid) => collectedCardIds.has(cid));
      const total = Math.max(1, series.cardIds.length);
      return {
        series,
        collectedCardIds: matched,
        collectedCount: matched.length,
        totalCount: series.cardIds.length,
        progressRatio: Math.min(1, matched.length / total),
        isUnlocked3D: series.cardIds.length > 0 && matched.length >= series.cardIds.length,
      };
    });
  }

  /**
   * 获取首页展台今日焦点实例：
   * 1. 若今日已抽卡，优先返回今日那张卡（无论处于 SEALED / ACTIVE / UNLOCKED_MEMORY / COLLECTED / SKIPPED）；
   * 2. 若今日尚未抽卡，返回 undefined（首页呈现未拆今日卡包，允许自然日每日一抽）。
   */
  async getTodayInstance(
    todayInstanceId?: string | null,
    todayIsoDate: string = getTodayIsoDate()
  ): Promise<UserCardInstance | undefined> {
    await this.init();
    if (todayInstanceId) {
      const exact = this.instances.find((i) => i.instanceId === todayInstanceId);
      if (exact) return { ...exact };
    }
    const drawnToday = this.instances.find((i) => {
      const d = i.drawDate || (i.drawnAt || i.obtainedAt || '').slice(0, 10);
      return d === todayIsoDate;
    });
    return drawnToday ? { ...drawnToday } : undefined;
  }

  /** 获取之前搁置未完成的历史待体验实例（供今日页次级轻提示查看，不阻断今日新抽） */
  async getPendingInstances(excludeInstanceId?: string): Promise<UserCardInstance[]> {
    await this.init();
    return this.instances
      .filter(
        (i) =>
          i.instanceId !== excludeInstanceId &&
          (i.status === 'SEALED' ||
            i.status === 'ACTIVE' ||
            i.status === 'UNLOCKED_MEMORY')
      )
      .map((i) => ({ ...i }));
  }

  /**
   * 仅由设置页显式触发的演示模式：载入 1 个完整集齐的 6 张 Series 01 蓝莓系列 + 2 张其他系列藏卡，
   * 方便评审卡册、翻背记忆与 3D 蓝莓手办毕业奖励展台（不消耗今日抽卡机会）。
   */
  async loadDemoShowcaseSnapshot(): Promise<void> {
    await this.init();
    const seriesList = await CardRepository.getAllSeries();
    const s1 = seriesList[0];
    const s2 = seriesList[1];
    if (!s1) return;

    await this.resetProgression();
    const demoNotes = [
      '关掉台灯听完整首歌，居然把拖了两周的计划写完了开头。',
      '泡了杯热乌龙拉伸三分钟，肩颈终于不像一块铁板。',
      '克制住没反驳对方，先说了句你说得对，气氛意外轻松很多。',
      '在窗边站了五分钟，对面楼居然还有七盏灯亮着。',
      '给自己买了一支一直舍不得买的钢笔，今天也算好好照顾老己。',
      '放下手机纯发呆十分钟，脑子像重启过一样清爽。',
    ];

    const demoIds = [...s1.cardIds, ...(s2 ? s2.cardIds.slice(0, 2) : [])];
    const now = Date.now();
    const created: UserCardInstance[] = [];

    for (let i = 0; i < demoIds.length; i++) {
      const cardId = demoIds[i];
      const dt = new Date(now - (demoIds.length - i + 1) * 86400000);
      const iso = dt.toISOString();
      const dateStr = iso.slice(0, 10);
      const instId = `LPI-DEMO-${String(i + 1).padStart(3, '0')}`;
      created.unshift({
        instanceId: instId,
        cardId,
        cardVersion: 1,
        drawDate: dateStr,
        status: 'COLLECTED',
        obtainedAt: iso,
        drawnAt: iso,
        acceptedAt: iso,
        unlockedMemoryAt: iso,
        completedAt: iso,
        collectedAt: iso,
        personalSerialNumber: i + 1,
        sourceType: 'demo_seed',
      });
      if (demoNotes[i]) {
        await MemoryRepository.upsertMemory(instId, {
          text: demoNotes[i],
          locationText: i === 0 ? '书桌台灯下' : i === 3 ? '窗边' : undefined,
        });
      }
    }

    this.instances = created;
    this.initialized = true;
    await this.persist();
  }

  async resetProgression(): Promise<void> {
    this.instances = [];
    this.newlyUnlockedSeriesQueue = [];
    this.initialized = true;
    await MemoryRepository.resetAll();
    await PackRepository.resetProgression();
    try {
      await Promise.all([
        AsyncStorage.removeItem(INSTANCES_STORAGE_KEY),
        AsyncStorage.removeItem('lifepack_user_card_instances_v1'),
      ]);
    } catch {
      // ignore
    }
  }

  async reloadFromStorage(): Promise<void> {
    this.initialized = false;
    this.instances = [];
    await this.init();
  }

  private async persist(): Promise<void> {
    try {
      await AsyncStorage.setItem(
        INSTANCES_STORAGE_KEY,
        JSON.stringify(this.instances)
      );
    } catch {
      // ignore
    }
  }
}

export const CollectionRepository = new CollectionRepositoryImpl();
