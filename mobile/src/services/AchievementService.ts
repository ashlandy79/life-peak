import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ACHIEVEMENTS,
  XP_RULES,
  getExplorerLevelInfo,
  type AchievementDefinition,
  type ExplorerLevelInfo,
  type PolaroidThemeId,
} from '../config/achievements';
import { DESTINY_DRAFT_PACK_ID } from '../data/mockPacks';
import { INITIAL_USER_INSTANCES, MOCK_CARDS } from '../data/mockCards';
import type { CardDefinition, UserCardInstance } from '../types/card';
import { getCardDimensionScores, resolveCardIpIds } from '../utils/cardDimensions';
import { PackRepository } from './PackRepository';

const ACHIEVEMENT_STORAGE_KEY = 'lifepack_achievement_state_v1';

export type EquippedRimId = 'default' | 'gold' | 'rainbow';

export interface PersistedAchievementState {
  totalXp: number;
  unlockedAchievementIds: string[];
  claimedAchievementIds: string[];
  unlockedRims: EquippedRimId[];
  unlockedBackThemes: PolaroidThemeId[];
  equippedRim: EquippedRimId;
  equippedBackTheme: PolaroidThemeId;
  qrBonusAwardedShareIds: string[];
  localUnsealSeq: number;
}

export interface AchievementProgressItem {
  definition: AchievementDefinition;
  currentValue: number;
  targetValue: number;
  progressPercent: number;
  unlocked: boolean;
  claimed: boolean;
}

export interface AchievementSnapshot {
  state: PersistedAchievementState;
  levelInfo: ExplorerLevelInfo;
  achievements: AchievementProgressItem[];
  unclaimedCount: number;
}

export interface UnsealSettlementResult {
  instanceId: string;
  cardId: string;
  xpGained: number;
  newlyUnlocked: AchievementDefinition[];
  levelUp: boolean;
  levelInfo: ExplorerLevelInfo;
}

function createInitialState(): PersistedAchievementState {
  return {
    totalXp: 180,
    unlockedAchievementIds: ['ach-first-unseal'],
    claimedAchievementIds: [],
    unlockedRims: ['default'],
    unlockedBackThemes: ['classic'],
    equippedRim: 'default',
    equippedBackTheme: 'classic',
    qrBonusAwardedShareIds: [],
    localUnsealSeq: 0,
  };
}

class AchievementServiceImpl {
  private state: PersistedAchievementState = createInitialState();
  private initialized = false;
  private listeners: Array<() => void> = [];

  private async ensureInit(): Promise<void> {
    if (this.initialized) return;
    try {
      const raw = await AsyncStorage.getItem(ACHIEVEMENT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedAchievementState>;
        const base = createInitialState();
        this.state = {
          totalXp: typeof parsed.totalXp === 'number' ? parsed.totalXp : base.totalXp,
          unlockedAchievementIds: Array.isArray(parsed.unlockedAchievementIds)
            ? parsed.unlockedAchievementIds
            : base.unlockedAchievementIds,
          claimedAchievementIds: Array.isArray(parsed.claimedAchievementIds)
            ? parsed.claimedAchievementIds
            : [],
          unlockedRims: Array.isArray(parsed.unlockedRims) ? parsed.unlockedRims : ['default'],
          unlockedBackThemes: Array.isArray(parsed.unlockedBackThemes)
            ? parsed.unlockedBackThemes
            : ['classic'],
          equippedRim: parsed.equippedRim || 'default',
          equippedBackTheme: parsed.equippedBackTheme || 'classic',
          qrBonusAwardedShareIds: Array.isArray(parsed.qrBonusAwardedShareIds)
            ? parsed.qrBonusAwardedShareIds
            : [],
          localUnsealSeq: typeof parsed.localUnsealSeq === 'number' ? parsed.localUnsealSeq : 0,
        };
      } else {
        this.state = createInitialState();
        await this.persist();
      }
    } catch {
      this.state = createInitialState();
    }
    this.initialized = true;
  }

  private async persist(): Promise<void> {
    try {
      await AsyncStorage.setItem(ACHIEVEMENT_STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // ignore
    }
    this.listeners.forEach((l) => l());
  }

  subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  evaluateAchievements(
    cards: CardDefinition[],
    instances: UserCardInstance[]
  ): AchievementProgressItem[] {
    const collectedInstances = instances.filter((i) => i && i.status === 'COLLECTED');
    const collectedCardIdSet = new Set(collectedInstances.map((i) => i.cardId));
    const cardById = new Map(cards.map((c) => [c.id, c]));

    return ACHIEVEMENTS.map((def) => {
      let current = 0;
      let target = def.targetValue;

      if (def.conditionType === 'total_unseal_count') {
        current = collectedCardIdSet.size;
      } else if (def.conditionType === 'series_complete' && def.targetSeriesName) {
        const seriesCards = cards.filter((c) => c.seriesName === def.targetSeriesName);
        target = Math.max(1, seriesCards.length);
        current = seriesCards.filter((c) => collectedCardIdSet.has(c.id)).length;
      } else if (def.conditionType === 'absurd_unseal_count') {
        current = Array.from(collectedCardIdSet).filter((cid) => {
          const card = cardById.get(cid);
          if (!card) return false;
          const scores = getCardDimensionScores(card);
          const hasTag = (card.tags || []).some((t) => /荒谬|抽象|离谱/.test(t));
          return hasTag || scores.absurdity >= 80;
        }).length;
      } else if (def.conditionType === 'night_food_unseal_count') {
        current = collectedInstances.filter((inst) => {
          const card = cardById.get(inst.cardId);
          if (!card) return false;
          const isFood = (card.tags || []).some((t) => /食|甜品|火锅|饮食/.test(t));
          if (!isFood) return false;
          const ts = inst.completedAt || inst.obtainedAt;
          if (!ts) return false;
          const hour = new Date(ts).getHours();
          return hour >= 20 || hour < 4;
        }).length;
      } else if (def.conditionType === 'ip_collection' && def.targetIpId) {
        current = Array.from(collectedCardIdSet).filter((cid) => {
          const card = cardById.get(cid);
          return card ? resolveCardIpIds(card).includes(def.targetIpId!) : false;
        }).length;
      }

      const conditionMet = current >= target;
      const unlocked = conditionMet || this.state.unlockedAchievementIds.includes(def.id);
      if (unlocked && !this.state.unlockedAchievementIds.includes(def.id)) {
        this.state.unlockedAchievementIds.push(def.id);
      }

      const claimed = this.state.claimedAchievementIds.includes(def.id);
      return {
        definition: def,
        currentValue: Math.min(current, target),
        targetValue: target,
        progressPercent: Math.min(100, Math.round((Math.min(current, target) / Math.max(1, target)) * 100)),
        unlocked,
        claimed,
      };
    });
  }

  async getSnapshot(
    cards: CardDefinition[] = MOCK_CARDS,
    instances: UserCardInstance[] = INITIAL_USER_INSTANCES
  ): Promise<AchievementSnapshot> {
    await this.ensureInit();
    const prevCount = this.state.unlockedAchievementIds.length;
    const achievements = this.evaluateAchievements(cards, instances);
    if (this.state.unlockedAchievementIds.length !== prevCount) {
      await this.persist();
    }
    const unclaimedCount = achievements.filter((a) => a.unlocked && !a.claimed).length;
    return {
      state: { ...this.state },
      levelInfo: getExplorerLevelInfo(this.state.totalXp),
      achievements,
      unclaimedCount,
    };
  }

  async settleCardUnseal(
    instance: UserCardInstance,
    card: CardDefinition | undefined,
    allCards: CardDefinition[],
    allInstances: UserCardInstance[]
  ): Promise<UnsealSettlementResult> {
    await this.ensureInit();

    const prevLevel = getExplorerLevelInfo(this.state.totalXp).level;
    const prevUnlockedSet = new Set(this.state.unlockedAchievementIds);

    const tier = card?.tier || 'common';
    const xpGained = instance.xpAwarded
      ? 0
      : tier === 'rare'
      ? XP_RULES.rare
      : tier === 'advanced'
      ? XP_RULES.advanced
      : XP_RULES.common;

    this.state.localUnsealSeq += 1;
    if (xpGained > 0) {
      this.state.totalXp += xpGained;
    }

    const updatedInst: UserCardInstance = {
      ...instance,
      status: 'COLLECTED',
      completedAt: instance.completedAt || new Date().toISOString(),
      xpAwarded: true,
    };

    const mergedInstances = allInstances.some((i) => i.instanceId === updatedInst.instanceId)
      ? allInstances.map((i) => (i.instanceId === updatedInst.instanceId ? updatedInst : i))
      : [updatedInst, ...allInstances];

    const evaluated = this.evaluateAchievements(allCards, mergedInstances);
    const newlyUnlocked = evaluated
      .filter((a) => a.unlocked && !prevUnlockedSet.has(a.definition.id))
      .map((a) => a.definition);

    await this.persist();

    const levelInfo = getExplorerLevelInfo(this.state.totalXp);
    return {
      instanceId: updatedInst.instanceId,
      cardId: updatedInst.cardId,
      xpGained,
      newlyUnlocked,
      levelUp: levelInfo.level > prevLevel,
      levelInfo,
    };
  }

  async awardQrShareScanBonus(shareId: string): Promise<{ awarded: boolean; xpGained: number }> {
    await this.ensureInit();
    if (!shareId || this.state.qrBonusAwardedShareIds.includes(shareId)) {
      return { awarded: false, xpGained: 0 };
    }
    this.state.qrBonusAwardedShareIds.push(shareId);
    this.state.totalXp += XP_RULES.first_qr_scan;
    await this.persist();
    return { awarded: true, xpGained: XP_RULES.first_qr_scan };
  }

  async claimReward(
    achievementId: string
  ): Promise<{ ok: boolean; rewardText?: string; rewardType?: string }> {
    await this.ensureInit();
    const def = ACHIEVEMENTS.find((a) => a.id === achievementId);
    if (!def) return { ok: false };
    if (!this.state.unlockedAchievementIds.includes(achievementId)) {
      return { ok: false };
    }
    if (this.state.claimedAchievementIds.includes(achievementId)) {
      return { ok: true, rewardText: def.rewardText, rewardType: def.rewardType };
    }

    this.state.claimedAchievementIds.push(achievementId);

    if (def.rewardType === 'destiny_draft_pack') {
      await PackRepository.grantPackDraws(def.rewardId || DESTINY_DRAFT_PACK_ID, 1);
    } else if (def.rewardType === 'rim_cosmetic' && (def.rewardId === 'gold' || def.rewardId === 'rainbow')) {
      if (!this.state.unlockedRims.includes(def.rewardId)) {
        this.state.unlockedRims.push(def.rewardId);
      }
      this.state.equippedRim = def.rewardId;
    } else if (
      def.rewardType === 'back_theme' &&
      (def.rewardId === 'midnight-warm' || def.rewardId === 'aurora-paper')
    ) {
      if (!this.state.unlockedBackThemes.includes(def.rewardId)) {
        this.state.unlockedBackThemes.push(def.rewardId);
      }
      this.state.equippedBackTheme = def.rewardId;
      if (def.id === 'ach-first-unseal') {
        this.state.totalXp += 30;
      }
    }

    await this.persist();
    return { ok: true, rewardText: def.rewardText, rewardType: def.rewardType };
  }

  async setEquippedCosmetics(opts: {
    rim?: EquippedRimId;
    backTheme?: PolaroidThemeId;
  }): Promise<void> {
    await this.ensureInit();
    if (opts.rim && this.state.unlockedRims.includes(opts.rim)) {
      this.state.equippedRim = opts.rim;
    }
    if (opts.backTheme && this.state.unlockedBackThemes.includes(opts.backTheme)) {
      this.state.equippedBackTheme = opts.backTheme;
    }
    await this.persist();
  }

  async getEquippedCosmetics(): Promise<{
    rim: EquippedRimId;
    backTheme: PolaroidThemeId;
  }> {
    await this.ensureInit();
    return {
      rim: this.state.equippedRim,
      backTheme: this.state.equippedBackTheme,
    };
  }

  async resetProgression(): Promise<void> {
    this.state = createInitialState();
    this.initialized = true;
    await this.persist();
  }
}

export const AchievementService = new AchievementServiceImpl();
