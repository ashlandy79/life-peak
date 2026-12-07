import { CardDefinition } from '../types/card';
import { MOCK_CARDS } from '../data/mockCards';
import { getApiBaseUrl, resolveAssetUrl } from '../config/api';

class CardRepositoryImpl {
  private cards: CardDefinition[] = [...MOCK_CARDS];
  private hasFetchedRemote = false;

  async initFromRemote(): Promise<CardDefinition[]> {
    try {
      const baseUrl = await getApiBaseUrl();
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);

      const res = await fetch(`${baseUrl}/api/cards`, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const remoteCards: any[] = await res.json();
        if (Array.isArray(remoteCards) && remoteCards.length > 0) {
          const looksLikeUrlOrPath = (val?: string | null): string | undefined => {
            if (!val || typeof val !== 'string') return undefined;
            if (val.startsWith('/') || val.startsWith('http://') || val.startsWith('https://') || val.startsWith('data:')) {
              return val;
            }
            return undefined;
          };

          const mappedCards: CardDefinition[] = remoteCards.map((rc, idx) => {
            const visual = rc.visual || {};
            const renderCfg = visual.renderConfig || {};
            const bgUrl = resolveAssetUrl(renderCfg.backgroundUrl || looksLikeUrlOrPath(visual.backgroundAssetId));
            const subUrl = resolveAssetUrl(renderCfg.subjectUrl || looksLikeUrlOrPath(visual.subjectAssetId));
            const structUrl = resolveAssetUrl(renderCfg.structureUrl || looksLikeUrlOrPath(visual.foregroundOccluderAssetId));
            const prevUrl = resolveAssetUrl(
              renderCfg.thumbnailUrl ||
                looksLikeUrlOrPath(visual.thumbnailAssetId) ||
                looksLikeUrlOrPath(visual.compositePreviewAssetId)
            );

            // 统一管理端与移动端稀有度契约 (common < advanced < rare)
            let rarityTag: 'UR' | 'SSR' | 'SR' | 'R' = 'SR';
            let tier: 'advanced' | 'rare' | 'common' = 'advanced';

            const rawRarity = String(rc.rarity || rc.rarityTag || '').toUpperCase();
            const metaTier = String(renderCfg.lifeSealMeta?.tier || '').toLowerCase();
            if (rawRarity === 'SECRET' || rawRarity === 'UR') {
              rarityTag = 'UR';
              tier = 'rare';
            } else if (rawRarity === 'SUPER_RARE' || rawRarity === 'SSR') {
              rarityTag = 'SSR';
              tier = 'rare';
            } else if (rawRarity === 'RARE' || rawRarity === 'SR') {
              rarityTag = 'SR';
              tier = 'advanced';
            } else if (rawRarity === 'NORMAL' || rawRarity === 'R' || rawRarity === 'COMMON') {
              rarityTag = 'R';
              tier = 'common';
            } else if (metaTier === 'rare') {
              rarityTag = 'SSR';
              tier = 'rare';
            } else if (metaTier === 'advanced') {
              rarityTag = 'SR';
              tier = 'advanced';
            } else if (metaTier === 'common') {
              rarityTag = 'R';
              tier = 'common';
            }

            const id = rc.id || `remote-card-${idx}`;
            const cardCode = rc.cardCode || `#${String(idx + 1).padStart(3, '0')}`;
            const title = rc.title || '今日生活奇遇';
            const rawCharacterIds = Array.isArray(rc.characterIds)
              ? rc.characterIds.filter(Boolean)
              : undefined;
            const ipId = rc.ipId || (rawCharacterIds && rawCharacterIds[0]) || undefined;

            return {
              id,
              cardCode,
              title,
              subtitle: rc.subtitle || rc.task?.description || '',
              seriesId: rc.seriesId || 'series-remote',
              seriesName: rc.seriesName || rc.internalName || '城市漫游 · 生活奇遇',
              quote: rc.quote || rc.flavorText || rc.description || '在琐碎日常里，打捞微小的闪光。',
              taskTitle: rc.task?.title || rc.taskTitle || rc.title || '生活微习惯',
              taskDescription: rc.task?.description || rc.taskDescription || rc.description || '放慢脚步，感知世界。',
              taskDurationMinutes: Number(rc.task?.estimatedMinutes || rc.taskDurationMinutes) || 15,
              recordPrompt: rc.task?.recordPrompt || rc.recordPrompt || undefined,
              resonanceHook: rc.contextMatch?.hotTopicSource || rc.task?.blessingTexts?.[0] || undefined,
              requiresPurchase: Boolean(rc.task?.requiresPurchase),
              requiresStrangerInteraction: Boolean(rc.task?.requiresStrangerInteraction),
              tags: Array.isArray(rc.tags) && rc.tags.length > 0 ? rc.tags : ['生活', '探索'],
              ipId,
              characterIds: rawCharacterIds,
              artCategory: rc.artCategory || 'daily_event',
              poolType: rc.poolType || 'official',
              dimensionScores: rc.dimensionScores,
              previewImage: prevUrl ? { uri: prevUrl } : bgUrl ? { uri: bgUrl } : require('../../assets/cards/link_subject.png'),
              backgroundImage: bgUrl ? { uri: bgUrl } : require('../../assets/cards/forest_bg.jpg'),
              subjectImage: subUrl ? { uri: subUrl } : require('../../assets/cards/link_subject.png'),
              structureImage: structUrl ? { uri: structUrl } : undefined,
              hasLayeredArt: Boolean(bgUrl && subUrl),
              backLiningImage: require('../../assets/packs/inner_lining_texture.png'),
              tier,
              rarityTag,
              contextMatch: rc.contextMatch,
            };
          });

          // 严格去重与安全合并：双重校验 id 与 cardCode，避免卡册与详情展示重复或错乱
          const existingIds = new Set(mappedCards.map((c) => c.id));
          const existingCodes = new Set(mappedCards.map((c) => c.cardCode));

          const uniqueMocks = MOCK_CARDS.filter(
            (m) => !existingIds.has(m.id) && !existingCodes.has(m.cardCode)
          );

          this.cards = [...mappedCards, ...uniqueMocks];
          this.hasFetchedRemote = true;
          return [...this.cards];
        }
      }
    } catch {
      // 远端离线或超时时安全降级至本地 Mock 卡片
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

  async getCardById(id: string): Promise<CardDefinition | undefined> {
    const list = await this.getAllCards();
    return list.find((c) => c.id === id);
  }

  async getCardByCode(code: string): Promise<CardDefinition | undefined> {
    const list = await this.getAllCards();
    return list.find((c) => c.cardCode === code);
  }
}

export const CardRepository = new CardRepositoryImpl();
