import { CardRepository } from './CardRepository';
import { CollectionRepository } from './CollectionRepository';
import { PackRepository, getTodayIsoDate } from './PackRepository';
import { SettingsRepository } from './SettingsRepository';
import { MoodService } from './MoodService';
import { AnalyticsService } from './AnalyticsService';
import { DAILY_PACK_ID } from '../data/mockPacks';
import { CardDefinition, UserCardInstance } from '../types/card';
import {
  cardMatchesMoodPool,
  type LingMoodId,
  type MoodIntensityLevel,
} from '../types/mood';
import { PackDefinition } from '../types/pack';
import type { IDrawService } from './contracts';

export interface DrawResult {
  pack: PackDefinition;
  card: CardDefinition;
  instance: UserCardInstance;
  idempotencyKey: string;
  alreadyDrawnToday: boolean;
}

function createCentralizedInstanceId(drawDate: string): string {
  const compactDate = drawDate.replace(/-/g, '');
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `LPI-${compactDate}-${rand}`;
}

/**
 * LIFE PACK V2.1 严格「每日一抽」随机引擎：
 * 1. 每个自然日仅允许产生 1 张未知生活卡，已抽过则直接返回当日实例，杜绝无限连抽与刷新重抽；
 * 2. 彻底移除星座/MBTI 权重与命运 3 选 1，回归纯粹未知惊喜；
 * 3. 仅尊重用户在设置中主动开启的安全护栏（零消费 / 避开陌生人互动），并规避近期连续重复与优先发现未收集卡片。
 */
class DrawServiceImpl implements IDrawService {
  private committedKeys = new Set<string>();
  private inFlightCommits = new Map<string, Promise<UserCardInstance>>();

  async drawDailyCard(
    packId: string = DAILY_PACK_ID,
    moodOptions?: { moodId?: LingMoodId; intensity?: MoodIntensityLevel }
  ): Promise<DrawResult> {
    const pack =
      (await PackRepository.getPackById(packId)) ||
      (await PackRepository.getDailyPack());
    const today = getTodayIsoDate();
    const dailyState = await PackRepository.getDailyDrawState();

    // 硬约束：若今日已抽过卡，直接返回今日既有实例，绝不生成第二张新卡
    if (dailyState.drawsTodayCount >= 1 && dailyState.todayInstanceId) {
      const existingInst = await CollectionRepository.getInstanceById(
        dailyState.todayInstanceId
      );
      if (existingInst) {
        const existingCard =
          (await CardRepository.getCardById(existingInst.cardId)) ||
          (await CardRepository.getDrawableCards())[0];
        return {
          pack,
          card: existingCard,
          instance: existingInst,
          idempotencyKey: existingInst.idempotencyKey || `daily-${today}`,
          alreadyDrawnToday: true,
        };
      }
    }

    const [allDrawable, settings, recentIds, instances, savedMood] = await Promise.all([
      CardRepository.getDrawableCards(),
      SettingsRepository.getSettings(),
      PackRepository.getRecentDrawnIds(),
      CollectionRepository.getUserCardInstances(),
      MoodService.getTodayMood(),
    ]);

    const activeMoodId = moodOptions?.moodId || savedMood.moodId;
    const activeIntensity =
      moodOptions?.intensity !== undefined ? moodOptions.intensity : savedMood.intensity;

    // 1. 先应用用户可选安全边界过滤
    let safePool = allDrawable.filter((card) => {
      if (settings.zeroBudgetOnly && card.requiresPurchase) return false;
      if (settings.avoidStrangers && card.requiresStrangerInteraction) return false;
      return true;
    });
    if (safePool.length === 0) {
      safePool = [...allDrawable];
    }

    // 2. 按「灵」当下心情决定今天抽取哪一池子的盲盒任务（保留时节限定卡的小概率惊喜相遇，池空则平滑回退全池）
    const moodMatched = safePool.filter(
      (card) =>
        cardMatchesMoodPool(card, activeMoodId, activeIntensity) ||
        (card.editionType === 'seasonal' && Math.random() < 0.25)
    );
    const pool = moodMatched.length > 0 ? moodMatched : safePool;

    // 2. 近期冷却去重 + 温和倾向未收集的新卡片（让小系列收集有自然的发现感，仍保持纯未知随机）
    const recentSet = new Set(recentIds.slice(0, 5));
    const collectedIds = new Set(
      instances.filter((i) => i.status === 'COLLECTED').map((i) => i.cardId)
    );

    const freshPool = pool.filter((c) => !recentSet.has(c.id));
    const candidatePool = freshPool.length > 0 ? freshPool : pool;

    const uncollected = candidatePool.filter((c) => !collectedIds.has(c.id));
    // 80% 概率从未遇见池中纯随机抽取，20% 概率全池纯随机，避免 100% 确定性同时加速首发体验
    const finalPool =
      uncollected.length > 0 && Math.random() < 0.85 ? uncollected : candidatePool;

    const chosenCard = finalPool[Math.floor(Math.random() * finalPool.length)];
    const now = new Date().toISOString();
    const idempotencyKey = `daily-${today}`;

    const instance: UserCardInstance = {
      instanceId: createCentralizedInstanceId(today),
      cardId: chosenCard.id,
      cardVersion: chosenCard.assetVersion ?? 1,
      idempotencyKey,
      drawDate: today,
      status: 'SEALED',
      obtainedAt: now,
      drawnAt: now,
      sourceType: 'daily_pack',
    };

    return {
      pack,
      card: chosenCard,
      instance,
      idempotencyKey,
      alreadyDrawnToday: false,
    };
  }

  /**
   * 严格幂等的每日抽卡落盘：同一自然日或同一 idempotencyKey 仅写入 1 条实例。
   */
  async commitDraw(
    packId: string,
    instance: UserCardInstance,
    idempotencyKey?: string
  ): Promise<UserCardInstance> {
    const today = instance.drawDate || getTodayIsoDate();
    const key = idempotencyKey || instance.idempotencyKey || `daily-${today}`;

    const inFlight = this.inFlightCommits.get(key);
    if (inFlight) {
      return inFlight;
    }

    const dailyState = await PackRepository.getDailyDrawState();
    if (dailyState.drawsTodayCount >= 1 && dailyState.todayInstanceId) {
      const existing = await CollectionRepository.getInstanceById(
        dailyState.todayInstanceId
      );
      if (existing) {
        this.committedKeys.add(key);
        return existing;
      }
    }

    if (this.committedKeys.has(key)) {
      const existing = await CollectionRepository.getInstanceById(instance.instanceId);
      if (existing) return existing;
    }

    const work = (async (): Promise<UserCardInstance> => {
      const normalized: UserCardInstance = {
        ...instance,
        idempotencyKey: key,
        drawDate: today,
        cardVersion: instance.cardVersion ?? 1,
        drawnAt: instance.drawnAt || instance.obtainedAt || new Date().toISOString(),
        obtainedAt: instance.obtainedAt || instance.drawnAt || new Date().toISOString(),
        status: instance.status || 'SEALED',
      };

      const saved = await CollectionRepository.addInstance(normalized);
      const recorded = await PackRepository.recordDailyDraw(
        packId,
        saved.instanceId,
        key
      );
      if (recorded) {
        await PackRepository.pushRecentDrawnId(saved.cardId);
        const cardDef = await CardRepository.getCardById(saved.cardId);
        await AnalyticsService.track('daily_draw_completed', {
          cardId: saved.cardId,
          cardCode: cardDef?.cardCode || '',
          seriesId: cardDef?.seriesId || '',
          editionType: cardDef?.editionType || 'daily',
          eventCategory: cardDef?.eventCategory || 'self',
          ipId: cardDef?.ipId || 'none',
        });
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

  resetSessionGuardsForTest(): void {
    this.committedKeys.clear();
    this.inFlightCommits.clear();
  }
}

export const DrawService = new DrawServiceImpl();
