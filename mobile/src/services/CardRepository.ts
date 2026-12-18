import { CardDefinition } from '../types/card';
import { V1_50_FEATURED_CARDS } from '../data/featured50Cards';
import { MOCK_CARDS } from '../data/mockCards';
import { getApiBaseUrl, resolveAssetUrl } from '../config/api';

function buildInitialLocalCatalog(): CardDefinition[] {
  const seenIds = new Set<string>();
  const seenCodes = new Set<string>();
  const result: CardDefinition[] = [];

  for (const card of V1_50_FEATURED_CARDS) {
    seenIds.add(card.id);
    seenCodes.add(card.cardCode.toUpperCase());
    result.push({ ...card });
  }
  for (const legacy of MOCK_CARDS) {
    const codeUpper = (legacy.cardCode || '').toUpperCase();
    if (!seenIds.has(legacy.id) && !seenCodes.has(codeUpper)) {
      seenIds.add(legacy.id);
      if (codeUpper) seenCodes.add(codeUpper);
      result.push({
        ...legacy,
        assetVersion: legacy.assetVersion ?? 1,
        editorialStatus: legacy.editorialStatus ?? 'approved',
      });
    }
  }
  return result;
}

class CardRepositoryImpl {
  private cards: CardDefinition[] = buildInitialLocalCatalog();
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
              fallbackPlan: rc.task?.fallbackPlan || rc.fallbackPlan || undefined,
              safetyNotes: rc.task?.safetyNotes || rc.safetyNotes || undefined,
              alternatives: Array.isArray(rc.alternatives)
                ? rc.alternatives.filter(Boolean)
                : Array.isArray(rc.task?.alternatives)
                ? rc.task.alternatives.filter(Boolean)
                : undefined,
              budgetLevel: rc.budgetLevel || undefined,
              indoorOutdoor: rc.indoorOutdoor || undefined,
              socialIntensity: rc.socialIntensity || undefined,
              energyLevel: rc.energyLevel || undefined,
              isCharacterFree: typeof rc.isCharacterFree === 'boolean' ? rc.isCharacterFree : undefined,
              assetVersion: Number(rc.assetVersion) || 1,
              manifestUrl: typeof rc.manifestUrl === 'string' ? rc.manifestUrl : undefined,
              editorialStatus: rc.editorialStatus || 'approved',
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
              midgroundImage: renderCfg.midgroundUrl ? { uri: resolveAssetUrl(renderCfg.midgroundUrl) } : undefined,
              subjectImage: subUrl ? { uri: subUrl } : require('../../assets/cards/link_subject.png'),
              structureImage: structUrl ? { uri: structUrl } : undefined,
              hasLayeredArt: Boolean(bgUrl && subUrl),
              backLiningImage: require('../../assets/packs/inner_lining_texture.png'),
              tier,
              rarityTag,
              contextMatch: rc.contextMatch,
            };
          });

          // 严格去重与安全合并：远端 > V1 50 精选卡 > 历史兼容演示卡
          const existingIds = new Set(mappedCards.map((c) => c.id));
          const existingCodes = new Set(mappedCards.map((c) => c.cardCode.toUpperCase()));

          const localFallback = buildInitialLocalCatalog().filter(
            (m) => !existingIds.has(m.id) && !existingCodes.has(m.cardCode.toUpperCase())
          );

          this.cards = [...mappedCards, ...localFallback];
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

  /**
   * 仅返回允许在卡包中新抽出的正式发布卡片（排除 deprecated/draft/review），
   * 下架卡片仍保留在 getAllCards / getCardById 中以保障已收藏用户持续可读。
   */
  async getDrawableCards(): Promise<CardDefinition[]> {
    const list = await this.getAllCards();
    const drawable = list.filter(
      (c) => !c.editorialStatus || c.editorialStatus === 'approved'
    );
    return drawable.length > 0 ? drawable : list;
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

  /**
   * 变更某张卡的审核/上下架状态（如设为 deprecated 下架），已收藏实例仍可通过 getCardById 正常读取
   */
  async setCardEditorialStatus(
    cardId: string,
    editorialStatus: CardDefinition['editorialStatus']
  ): Promise<CardDefinition | undefined> {
    await this.getAllCards();
    const target = this.cards.find((c) => c.id === cardId);
    if (target) {
      target.editorialStatus = editorialStatus;
      return { ...target };
    }
    return undefined;
  }
}

export const CardRepository = new CardRepositoryImpl();
