import { CardRepository } from './CardRepository';
import { CollectionRepository } from './CollectionRepository';
import { PackRepository } from './PackRepository';
import {
  ContextDrawEngine,
  type UserDrawContext,
} from './ContextDrawEngine';
import { CardDefinition, UserCardInstance } from '../types/card';
import { PackDefinition } from '../types/pack';
import type { IDrawService } from './contracts';

export interface DrawResult {
  pack: PackDefinition;
  card: CardDefinition;
  instance: UserCardInstance;
  idempotencyKey: string;
  contextReason?: string;
  contextUsed?: UserDrawContext;
}

function createIdempotencyKey(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

class DrawServiceImpl implements IDrawService {
  private committedKeys = new Set<string>();
  private inFlightCommits = new Map<string, Promise<UserCardInstance>>();

  async drawFromPack(
    packId: string,
    overrideContext?: Partial<UserDrawContext>
  ): Promise<DrawResult> {
    const pack =
      (await PackRepository.getPackById(packId)) ||
      (await PackRepository.getDailyPack());
    const cards = await CardRepository.getDrawableCards();

    const pool = cards.filter(
      (c) => c.seriesId === pack.seriesId || c.seriesId === pack.id
    );
    const finalPool = pool.length > 0 ? pool : cards;

    const baseCtx = await ContextDrawEngine.getContext();
    const activeCtx: UserDrawContext = { ...baseCtx, ...(overrideContext || {}) };
    const recentIds = await ContextDrawEngine.getRecentDrawnIds();

    const selected = ContextDrawEngine.selectCard(finalPool, activeCtx, recentIds);
    const chosenCard = selected.card;

    const whisper = await ContextDrawEngine.buildOptionalAiWhisper(
      chosenCard,
      activeCtx,
      selected.summaryReason
    );

    const now = new Date().toISOString();
    const idempotencyKey = createIdempotencyKey(`draw-${pack.id}`);
    const instance: UserCardInstance = {
      instanceId: `inst-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      cardId: chosenCard.id,
      cardVersion: chosenCard.assetVersion ?? 1,
      idempotencyKey,
      status: 'SEALED',
      obtainedAt: now,
      drawnAt: now,
      sourceType: 'pack',
    };

    return {
      pack,
      card: chosenCard,
      instance,
      idempotencyKey,
      contextReason: whisper,
      contextUsed: activeCtx,
    };
  }

  /**
   * 严格幂等的抽卡落盘：同一 idempotencyKey 或同实例并发/重复调用仅创建 1 条实例并扣减 1 次次数
   */
  async commitDraw(
    packId: string,
    instance: UserCardInstance,
    idempotencyKey?: string
  ): Promise<UserCardInstance> {
    const key = idempotencyKey || instance.idempotencyKey || instance.instanceId;

    const inFlight = this.inFlightCommits.get(key);
    if (inFlight) {
      return inFlight;
    }

    if (this.committedKeys.has(key)) {
      const existing = await CollectionRepository.getInstanceById(instance.instanceId);
      if (existing) return existing;
    }

    const work = (async (): Promise<UserCardInstance> => {
      const normalized: UserCardInstance = {
        ...instance,
        idempotencyKey: key,
        cardVersion: instance.cardVersion ?? 1,
        drawnAt: instance.drawnAt || instance.obtainedAt || new Date().toISOString(),
        status: instance.status || 'SEALED',
      };

      const saved = await CollectionRepository.addInstance(normalized);
      const recorded = await PackRepository.recordDailyDraw(
        packId,
        saved.instanceId,
        key
      );
      if (recorded) {
        await ContextDrawEngine.pushRecentDrawnId(saved.cardId);
      }
      this.committedKeys.add(key);
      return saved;
    })();

    this.inFlightCommits.set(key, work);
    try {
      return await work;
    } finally {
      this.inFlightCommits.delete(key);
    }
  }

  /**
   * 无惩罚换一张更合适的卡片奇遇（V1.0 §2.3 / §4.1 安全边界退路）：
   * 仅替换尚未完成的 SEALED / ACTIVE 实例，不消耗额外抽包次数、不惩罚用户。
   */
  async swapPendingQuest(
    instanceId: string,
    currentCardId: string,
    options?: { preferSoloOrIndoor?: boolean }
  ): Promise<{ instance: UserCardInstance; card: CardDefinition } | null> {
    const currentInst = await CollectionRepository.getInstanceById(instanceId);
    if (
      !currentInst ||
      currentInst.status === 'COLLECTED' ||
      currentInst.status === 'COMPLETED'
    ) {
      return null;
    }

    const allCards = await CardRepository.getDrawableCards();
    const candidates = allCards.filter((c) => c.id !== currentCardId);
    if (candidates.length === 0) return null;

    let pool = candidates;
    if (options?.preferSoloOrIndoor) {
      const gentlePool = candidates.filter(
        (c) =>
          !c.requiresStrangerInteraction &&
          !c.requiresPurchase &&
          (c.indoorOutdoor === 'indoor' ||
            c.indoorOutdoor === 'either' ||
            c.contextMatch?.mobility === 'still' ||
            c.contextMatch?.mobility === 'nearby')
      );
      if (gentlePool.length > 0) {
        pool = gentlePool;
      }
    }

    const baseCtx = await ContextDrawEngine.getContext();
    const recentIds = await ContextDrawEngine.getRecentDrawnIds();
    const selected = ContextDrawEngine.selectCard(
      pool,
      baseCtx,
      [...recentIds, currentCardId]
    );
    const nextCard = selected.card;

    const updated = await CollectionRepository.swapInstanceCard(instanceId, nextCard);
    if (!updated) return null;

    await ContextDrawEngine.pushRecentDrawnId(nextCard.id);
    return { instance: updated, card: nextCard };
  }

  /**
   * 「命运 3 选 1」模式：抽取 3 张互不重复的候选封印卡（不提前写入 CollectionRepository）
   */
  async drawDraftCandidates(
    packId: string,
    count: number = 3,
    overrideContext?: Partial<UserDrawContext>
  ): Promise<DrawResult[]> {
    const pack =
      (await PackRepository.getPackById(packId)) ||
      (await PackRepository.getDailyPack());
    const cards = await CardRepository.getDrawableCards();

    const pool = cards.filter(
      (c) => c.seriesId === pack.seriesId || c.seriesId === pack.id
    );
    let remaining = pool.length >= count ? [...pool] : [...cards];

    const baseCtx = await ContextDrawEngine.getContext();
    const activeCtx: UserDrawContext = { ...baseCtx, ...(overrideContext || {}) };
    const recentIds = await ContextDrawEngine.getRecentDrawnIds();

    const sessionKey = createIdempotencyKey(`draft-${pack.id}`);
    const results: DrawResult[] = [];
    for (let i = 0; i < count && remaining.length > 0; i++) {
      const selected = ContextDrawEngine.selectCard(remaining, activeCtx, recentIds);
      const chosenCard = selected.card;
      remaining = remaining.filter((c) => c.id !== chosenCard.id);

      const whisper = await ContextDrawEngine.buildOptionalAiWhisper(
        chosenCard,
        activeCtx,
        selected.summaryReason
      );

      const now = new Date().toISOString();
      const instance: UserCardInstance = {
        instanceId: `inst-draft-${Date.now()}-${i}-${Math.floor(Math.random() * 10000)}`,
        cardId: chosenCard.id,
        cardVersion: chosenCard.assetVersion ?? 1,
        idempotencyKey: sessionKey,
        status: 'SEALED',
        obtainedAt: now,
        drawnAt: now,
        sourceType: 'draft_pack',
      };

      results.push({
        pack,
        card: chosenCard,
        instance,
        idempotencyKey: sessionKey,
        contextReason: whisper,
        contextUsed: activeCtx,
      });
    }
    return results;
  }

  /**
   * 仅将选中的 1 张候选卡幂等落盘，其余 2 张消散不入库
   */
  async commitDraftSelection(
    packId: string,
    chosen: DrawResult
  ): Promise<UserCardInstance> {
    const key = chosen.idempotencyKey || chosen.instance.idempotencyKey || chosen.instance.instanceId;
    const saved = await CollectionRepository.addInstance({
      ...chosen.instance,
      idempotencyKey: key,
      cardVersion: chosen.card.assetVersion ?? chosen.instance.cardVersion ?? 1,
      status: 'SEALED',
      sourceType: 'draft_pack',
    });
    const consumed = await PackRepository.consumePackDraw(packId, key);
    if (consumed) {
      await ContextDrawEngine.pushRecentDrawnId(chosen.card.id);
    }
    this.committedKeys.add(key);
    return saved;
  }

  resetSessionGuardsForTest(): void {
    this.committedKeys.clear();
    this.inFlightCommits.clear();
  }
}

export const DrawService = new DrawServiceImpl();
