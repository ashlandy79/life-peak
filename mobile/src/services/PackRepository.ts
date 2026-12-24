import AsyncStorage from '@react-native-async-storage/async-storage';
import { PackDefinition } from '../types/pack';
import { DAILY_PACK_ID, MOCK_PACKS } from '../data/mockPacks';

const DAILY_DRAW_STATE_KEY = 'lifepack_daily_draw_state_v2';
const RECENT_CARDS_KEY = 'lifepack_recent_drawn_ids_v2';

export function getTodayIsoDate(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface DailyDrawState {
  lastDrawnDate: string | null;
  todayInstanceId: string | null;
  drawsTodayCount: number;
  committedDrawKeys: string[];
}

/**
 * LIFE PACK V2.1 严格每日一抽仓储：
 * 1. 每个自然日仅允许 1 次基础抽卡机会（无命运 3 选 1、无额外付费/成就刷抽）；
 * 2. 所有提交严格按 idempotencyKey 与自然日去重，并发/返回/连点均只扣 1 次。
 */
class PackRepositoryImpl {
  private dailyPack: PackDefinition = { ...MOCK_PACKS[0] };
  private dailyState: DailyDrawState = {
    lastDrawnDate: null,
    todayInstanceId: null,
    drawsTodayCount: 0,
    committedDrawKeys: [],
  };
  private initialized = false;

  private async init(): Promise<void> {
    if (this.initialized) return;
    try {
      const rawDaily = await AsyncStorage.getItem(DAILY_DRAW_STATE_KEY);
      if (rawDaily) {
        const parsed = JSON.parse(rawDaily) as Partial<DailyDrawState>;
        const today = getTodayIsoDate();
        if (parsed.lastDrawnDate === today) {
          this.dailyState = {
            lastDrawnDate: today,
            todayInstanceId: parsed.todayInstanceId || null,
            drawsTodayCount: Math.max(1, Number(parsed.drawsTodayCount) || 1),
            committedDrawKeys: Array.isArray(parsed.committedDrawKeys)
              ? parsed.committedDrawKeys.filter((k) => typeof k === 'string')
              : [],
          };
        }
      }
    } catch {
      // ignore storage read error
    }
    this.syncPackAvailability();
    this.initialized = true;
  }

  private syncPackAvailability(): void {
    const today = getTodayIsoDate();
    const usedToday =
      this.dailyState.lastDrawnDate === today && this.dailyState.drawsTodayCount >= 1;
    this.dailyPack = {
      ...this.dailyPack,
      availableDraws: usedToday ? 0 : 1,
    };
  }

  async getAllPacks(): Promise<PackDefinition[]> {
    await this.init();
    this.syncPackAvailability();
    return [{ ...this.dailyPack }];
  }

  async getDailyPack(): Promise<PackDefinition> {
    await this.init();
    this.syncPackAvailability();
    return { ...this.dailyPack };
  }

  async getPackById(id: string): Promise<PackDefinition | undefined> {
    await this.init();
    this.syncPackAvailability();
    if (!id || id === DAILY_PACK_ID || id === 'pack-series-01') {
      return { ...this.dailyPack };
    }
    return { ...this.dailyPack };
  }

  async getDailyDrawState(): Promise<DailyDrawState> {
    await this.init();
    const today = getTodayIsoDate();
    if (this.dailyState.lastDrawnDate !== today) {
      return {
        lastDrawnDate: null,
        todayInstanceId: null,
        drawsTodayCount: 0,
        committedDrawKeys: [],
      };
    }
    return {
      ...this.dailyState,
      committedDrawKeys: [...this.dailyState.committedDrawKeys],
    };
  }

  async canDrawToday(): Promise<boolean> {
    const state = await this.getDailyDrawState();
    return state.drawsTodayCount < 1;
  }

  /**
   * 严格每日一抽落盘锁：同一自然日仅允许 1 次有效提交，拒绝二次抽卡。
   */
  async recordDailyDraw(
    _packId: string,
    instanceId: string,
    idempotencyKey?: string
  ): Promise<boolean> {
    await this.init();
    const today = getTodayIsoDate();
    const dedupeKey = idempotencyKey || `${today}:${instanceId}`;
    const isSameDay = this.dailyState.lastDrawnDate === today;

    if (isSameDay) {
      if (
        this.dailyState.committedDrawKeys.includes(dedupeKey) ||
        this.dailyState.todayInstanceId === instanceId ||
        this.dailyState.drawsTodayCount >= 1
      ) {
        return false;
      }
    }

    this.dailyState = {
      lastDrawnDate: today,
      todayInstanceId: instanceId,
      drawsTodayCount: 1,
      committedDrawKeys: [dedupeKey],
    };
    this.syncPackAvailability();

    try {
      await AsyncStorage.setItem(DAILY_DRAW_STATE_KEY, JSON.stringify(this.dailyState));
    } catch {
      // ignore storage write error
    }
    return true;
  }

  async getRecentDrawnIds(): Promise<string[]> {
    try {
      const raw = await AsyncStorage.getItem(RECENT_CARDS_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.slice(0, 8) : [];
    } catch {
      return [];
    }
  }

  async pushRecentDrawnId(cardId: string): Promise<void> {
    const prev = await this.getRecentDrawnIds();
    const next = [cardId, ...prev.filter((id) => id !== cardId)].slice(0, 8);
    try {
      await AsyncStorage.setItem(RECENT_CARDS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  async resetProgression(): Promise<void> {
    this.dailyPack = { ...MOCK_PACKS[0], availableDraws: 1 };
    this.dailyState = {
      lastDrawnDate: null,
      todayInstanceId: null,
      drawsTodayCount: 0,
      committedDrawKeys: [],
    };
    this.initialized = true;
    try {
      await Promise.all([
        AsyncStorage.removeItem(DAILY_DRAW_STATE_KEY),
        AsyncStorage.removeItem(RECENT_CARDS_KEY),
        AsyncStorage.removeItem('lifepack_daily_draw_state_v1'),
        AsyncStorage.removeItem('lifepack_special_packs_v1'),
      ]);
    } catch {
      // ignore
    }
  }

  async reloadFromStorage(): Promise<void> {
    this.initialized = false;
    this.dailyPack = { ...MOCK_PACKS[0] };
    this.dailyState = {
      lastDrawnDate: null,
      todayInstanceId: null,
      drawsTodayCount: 0,
      committedDrawKeys: [],
    };
    await this.init();
  }
}

export const PackRepository = new PackRepositoryImpl();
