import { CardDefinition, EventCategoryId, SeriesDefinition } from '../types/card';
import { V2_CURATED_CARDS, V2_CURATED_SERIES } from '../data/curatedCatalog';
import { getApiBaseUrl, resolveAssetUrl } from '../config/api';
import type { ICardRepository } from './contracts';

function inferEventCategory(raw?: any): EventCategoryId {
  const cat = String(raw?.eventCategory || raw?.primaryCategoryId || '').toLowerCase();
  if (cat.includes('food')) return 'food';
  if (cat.includes('travel')) return 'travel';
  if (cat.includes('night')) return 'night';
  if (cat.includes('social')) return 'social';
  if (cat.includes('emotion')) return 'emotion';
  if (cat.includes('self')) return 'self';
  return 'self';
}

/**
 * LIFE PACK V2.1 卡片与系列仓储：
 * - 本地默认直接加载 24 张 100% 全分层真图精选卡（4 套 6 张系列），彻底修复原 V1 50 卡全员 review 抽不到的 P0 Bug；
 * - 若本地制作台后端在线且有已发布新卡，则按卡号安全合并；下架卡仍对已收藏实例保持可读。
 */
class CardRepositoryImpl implements ICardRepository {
  private cards: CardDefinition[] = V2_CURATED_CARDS.map((c) => ({ ...c }));
  private series: SeriesDefinition[] = V2_CURATED_SERIES.map((s) => ({
    ...s,
    cardIds: [...s.cardIds],
  }));
  private hasFetchedRemote = false;

  async initFromRemote(): Promise<CardDefinition[]> {
    if (this.hasFetchedRemote) {
      return [...this.cards];
    }
    this.hasFetchedRemote = true;
    // V2.1 单机客户端模式默认直接使用本地 24 张全分层真图精选库，仅在显式开启工作台同步时请求远端接口
    if (process.env.EXPO_PUBLIC_ENABLE_STUDIO_SYNC !== 'true') {
      return [...this.cards];
    }
    try {
      const baseUrl = await getApiBaseUrl();
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);

      const res = await fetch(`${baseUrl}/api/cards`, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const remoteCards: any[] = await res.json();
        if (Array.isArray(remoteCards) && remoteCards.length > 0) {
          const looksLikeUrl = (val?: string | null): string | undefined => {
            if (!val || typeof val !== 'string') return undefined;
            if (
              val.startsWith('/') ||
              val.startsWith('http://') ||
              val.startsWith('https://') ||
              val.startsWith('data:')
            ) {
              return val;
            }
            return undefined;
          };

          const curatedCodes = new Set(
            this.cards.map((c) => c.cardCode.toUpperCase())
          );

          const extraRemote: CardDefinition[] = [];
          for (let idx = 0; idx < remoteCards.length; idx++) {
            const rc = remoteCards[idx];
            const code = String(rc?.cardCode || '').toUpperCase();
            if (!code || curatedCodes.has(code)) continue;
            if (rc.editorialStatus && rc.editorialStatus !== 'approved') continue;

            const visual = rc.visual || {};
            const renderCfg = visual.renderConfig || {};
            const bgUrl = resolveAssetUrl(
              renderCfg.backgroundUrl || looksLikeUrl(visual.backgroundAssetId)
            );
            const subUrl = resolveAssetUrl(
              renderCfg.subjectUrl || looksLikeUrl(visual.subjectAssetId)
            );
            if (!bgUrl || !subUrl) continue; // 只吸纳具备真实分层图的远端卡，杜绝占位图污染

            const midUrl = resolveAssetUrl(
              renderCfg.midgroundUrl || looksLikeUrl(visual.midgroundAssetId)
            );
            const prevUrl = resolveAssetUrl(
              renderCfg.thumbnailUrl ||
                looksLikeUrl(visual.compositePreviewAssetId) ||
                bgUrl
            );

            extraRemote.push({
              id: rc.id || `remote-${code.toLowerCase()}`,
              cardCode: code,
              title: rc.title || '今日生活小事',
              subtitle: rc.subtitle || '生活收藏卡',
              seriesId: rc.seriesId || 'series-01-lanmei',
              seriesName: rc.seriesName || '蓝莓的冬夜日常',
              editionType: rc.editionType === 'seasonal' ? 'seasonal' : 'daily',
              eventCategory: inferEventCategory(rc),
              seasonalLabel: rc.seasonalLabel,
              taskTitle: rc.task?.title || rc.title || '认真做完一件生活小事。',
              roastSubtitle:
                rc.task?.blessingTexts?.[0] ||
                rc.quote ||
                '做好这一件小事，今天就已经够交代了。',
              completionEcho:
                rc.task?.completionMessage ||
                '已经稳稳做完啦，把这一刻收进卡册吧。',
              quote: rc.quote || '做好一件事就好。',
              taskDescription: rc.task?.description || '',
              taskDurationMinutes: Number(rc.task?.estimatedMinutes) || 15,
              fallbackPlan:
                rc.task?.fallbackPlan || '状态低电量时，挑最轻松的 3 分钟版本也算完成。',
              safetyNotes: rc.task?.safetyNotes,
              alternatives: Array.isArray(rc.task?.alternatives)
                ? rc.task.alternatives
                : undefined,
              budgetLevel: 'free',
              indoorOutdoor: 'either',
              socialIntensity: 'solo',
              energyLevel: 'low',
              requiresPurchase: Boolean(rc.task?.requiresPurchase),
              requiresStrangerInteraction: Boolean(rc.task?.requiresStrangerInteraction),
              tags: Array.isArray(rc.tags) ? rc.tags : ['生活'],
              ipId: rc.ipId || rc.characterIds?.[0] || 'lanmei',
              characterIds: Array.isArray(rc.characterIds)
                ? rc.characterIds
                : ['lanmei'],
              assetVersion: Number(rc.assetVersion) || 1,
              editorialStatus: 'approved',
              previewImage: { uri: prevUrl || bgUrl },
              backgroundImage: { uri: bgUrl },
              midgroundImage: midUrl ? { uri: midUrl } : undefined,
              subjectImage: { uri: subUrl },
              hasLayeredArt: true,
              backLiningImage: require('../../assets/cards/card_back.png'),
            });
          }

          if (extraRemote.length > 0) {
            this.cards = [...this.cards, ...extraRemote];
          }
        }
      }
    } catch {
      // 远端离线时静默使用本地 24 张全分层精选卡
    } finally {
      this.hasFetchedRemote = true;
    }
    return [...this.cards];
  }

  async getAllCards(): Promise<CardDefinition[]> {
    if (!this.hasFetchedRemote) {
      return this.initFromRemote();
    }
    return [...this.cards];
  }

  async getDrawableCards(): Promise<CardDefinition[]> {
    const list = await this.getAllCards();
    const drawable = list.filter((c) => c.editorialStatus === 'approved');
    return drawable.length > 0 ? drawable : list;
  }

  async getAllSeries(): Promise<SeriesDefinition[]> {
    return this.series.map((s) => ({ ...s, cardIds: [...s.cardIds] }));
  }

  async getSeriesById(seriesId: string): Promise<SeriesDefinition | undefined> {
    const found = this.series.find((s) => s.id === seriesId);
    return found ? { ...found, cardIds: [...found.cardIds] } : undefined;
  }

  async getCardById(id: string): Promise<CardDefinition | undefined> {
    const list = await this.getAllCards();
    return list.find((c) => c.id === id);
  }

  async getCardByCode(code: string): Promise<CardDefinition | undefined> {
    const list = await this.getAllCards();
    const upper = code.toUpperCase();
    return list.find((c) => c.cardCode.toUpperCase() === upper);
  }
}

export const CardRepository = new CardRepositoryImpl();
