import { CardRepository } from './CardRepository';
import { CollectionRepository } from './CollectionRepository';
import { PackRepository } from './PackRepository';
import {
  ContextDrawEngine,
  type UserDrawContext,
} from './ContextDrawEngine';
import { CardDefinition, UserCardInstance } from '../types/card';
import { PackDefinition } from '../types/pack';

export interface DrawResult {
  pack: PackDefinition;
  card: CardDefinition;
  instance: UserCardInstance;
  contextReason?: string;
  contextUsed?: UserDrawContext;
}

class DrawServiceImpl {
  async drawFromPack(
    packId: string,
    overrideContext?: Partial<UserDrawContext>
  ): Promise<DrawResult> {
    const pack =
      (await PackRepository.getPackById(packId)) ||
      (await PackRepository.getDailyPack());
    const cards = await CardRepository.getAllCards();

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

    const instance: UserCardInstance = {
      instanceId: `inst-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      cardId: chosenCard.id,
      status: 'SEALED',
      obtainedAt: new Date().toISOString(),
    };

    return {
      pack,
      card: chosenCard,
      instance,
      contextReason: whisper,
      contextUsed: activeCtx,
    };
  }

  async commitDraw(packId: string, instance: UserCardInstance): Promise<void> {
    await CollectionRepository.addInstance(instance);
    await ContextDrawEngine.pushRecentDrawnId(instance.cardId);
    await PackRepository.recordDailyDraw(packId, instance.instanceId);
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
    const cards = await CardRepository.getAllCards();

    const pool = cards.filter(
      (c) => c.seriesId === pack.seriesId || c.seriesId === pack.id
    );
    let remaining = pool.length >= count ? [...pool] : [...cards];

    const baseCtx = await ContextDrawEngine.getContext();
    const activeCtx: UserDrawContext = { ...baseCtx, ...(overrideContext || {}) };
    const recentIds = await ContextDrawEngine.getRecentDrawnIds();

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

      const instance: UserCardInstance = {
        instanceId: `inst-draft-${Date.now()}-${i}-${Math.floor(Math.random() * 10000)}`,
        cardId: chosenCard.id,
        status: 'SEALED',
        obtainedAt: new Date().toISOString(),
        sourceType: 'draft_pack',
      };

      results.push({
        pack,
        card: chosenCard,
        instance,
        contextReason: whisper,
        contextUsed: activeCtx,
      });
    }
    return results;
  }

  /**
   * 仅将选中的 1 张候选卡落盘，其余 2 张消散不入库
   */
  async commitDraftSelection(packId: string, chosen: DrawResult): Promise<void> {
    await CollectionRepository.addInstance({
      ...chosen.instance,
      status: 'SEALED',
      sourceType: 'draft_pack',
    });
    await ContextDrawEngine.pushRecentDrawnId(chosen.card.id);
    await PackRepository.consumePackDraw(packId);
  }
}

export const DrawService = new DrawServiceImpl();
