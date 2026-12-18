import AsyncStorage from '@react-native-async-storage/async-storage';
import { PackDefinition } from '../types/pack';
import {
  DAILY_PACK_ID,
  DESTINY_DRAFT_PACK_ID,
  MOCK_PACKS,
} from '../data/mockPacks';
import { getTodayIsoDate } from './ContextDrawEngine';

const DAILY_DRAW_STATE_KEY = 'lifepack_daily_draw_state_v1';
const SPECIAL_PACK_COUNTS_KEY = 'lifepack_special_packs_v1';

export interface DailyDrawState {
  lastDrawnDate: string | null;
  todayInstanceId: string | null;
  drawsTodayCount: number;
  committedDrawKeys?: string[];
}

class PackRepositoryImpl {
  private packs: PackDefinition[] = MOCK_PACKS.map((p) => ({ ...p }));
  private dailyState: DailyDrawState = {
    lastDrawnDate: null,
    todayInstanceId: null,
    drawsTodayCount: 0,
    committedDrawKeys: [],
  };
  private committedSpecialKeys = new Set<string>();
  private initialized = false;

  private async init() {
    if (this.initialized) return;
    try {
      const [rawDaily, rawSpecial] = await Promise.all([
        AsyncStorage.getItem(DAILY_DRAW_STATE_KEY),
        AsyncStorage.getItem(SPECIAL_PACK_COUNTS_KEY),
      ]);

      if (rawDaily) {
        const parsed = JSON.parse(rawDaily) as Partial<DailyDrawState>;
        const today = getTodayIsoDate();
        if (parsed.lastDrawnDate === today) {
          this.dailyState = {
            lastDrawnDate: today,
            todayInstanceId: parsed.todayInstanceId || null,
            drawsTodayCount: Number(parsed.drawsTodayCount) || 1,
            committedDrawKeys: Array.isArray(parsed.committedDrawKeys)
              ? parsed.committedDrawKeys.filter((k) => typeof k === 'string')
              : [],
          };
          if (this.packs[0]) {
            this.packs[0] = {
              ...this.packs[0],
              availableDraws: Math.max(0, 1 - this.dailyState.drawsTodayCount),
            };
          }
        }
      }

      if (rawSpecial) {
        const counts = JSON.parse(rawSpecial) as Record<string, number>;
        if (counts && typeof counts === 'object') {
          this.packs = this.packs.map((p) =>
            p.packType === 'special_theme' && typeof counts[p.id] === 'number'
              ? { ...p, availableDraws: Math.max(0, Math.floor(counts[p.id])) }
              : p
          );
        }
      }
    } catch {
      // ignore storage read error
    }
    this.initialized = true;
  }

  private async persistSpecialCounts(): Promise<void> {
    const map: Record<string, number> = {};
    this.packs.forEach((p) => {
      if (p.packType === 'special_theme') {
        map[p.id] = Math.max(0, p.availableDraws);
      }
    });
    try {
      await AsyncStorage.setItem(SPECIAL_PACK_COUNTS_KEY, JSON.stringify(map));
    } catch {
      // ignore
    }
  }

  async getAllPacks(): Promise<PackDefinition[]> {
    await this.init();
    return this.packs.map((p) => ({ ...p }));
  }

  async getDailyPack(): Promise<PackDefinition> {
    await this.init();
    const found = this.packs.find((p) => p.id === DAILY_PACK_ID) || this.packs[0];
    return { ...found };
  }

  async getPackById(id: string): Promise<PackDefinition | undefined> {
    await this.init();
    const found = this.packs.find((p) => p.id === id);
    return found ? { ...found } : undefined;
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
      committedDrawKeys: [...(this.dailyState.committedDrawKeys || [])],
    };
  }

  async grantPackDraws(
    packId: string = DESTINY_DRAFT_PACK_ID,
    addCount: number = 1
  ): Promise<PackDefinition | undefined> {
    await this.init();
    const pack = this.packs.find((p) => p.id === packId);
    if (!pack) return undefined;
    pack.availableDraws = Math.max(0, pack.availableDraws + Math.max(0, Math.floor(addCount)));
    if (pack.packType === 'special_theme') {
      await this.persistSpecialCounts();
    }
    return { ...pack };
  }

  async consumePackDraw(packId: string, idempotencyKey?: string): Promise<boolean> {
    await this.init();
    if (idempotencyKey && this.committedSpecialKeys.has(idempotencyKey)) {
      return false;
    }
    const pack = this.packs.find((p) => p.id === packId);
    if (!pack) return false;
    pack.availableDraws = Math.max(0, pack.availableDraws - 1);
    if (idempotencyKey) {
      this.committedSpecialKeys.add(idempotencyKey);
    }
    if (pack.packType === 'special_theme') {
      await this.persistSpecialCounts();
    }
    return true;
  }

  /**
   * 幂等记录一次抽包消费：相同的 idempotencyKey 或同实例重复提交不会重复扣次数或重复累计 drawsTodayCount
   */
  async recordDailyDraw(
    packId: string,
    instanceId: string,
    idempotencyKey?: string
  ): Promise<boolean> {
    await this.init();
    const dedupeKey = idempotencyKey || `${packId}:${instanceId}`;
    const targetPack = this.packs.find((p) => p.id === packId);
    if (targetPack && targetPack.packType === 'special_theme') {
      if (this.committedSpecialKeys.has(dedupeKey)) {
        return false;
      }
      this.committedSpecialKeys.add(dedupeKey);
      targetPack.availableDraws = Math.max(0, targetPack.availableDraws - 1);
      await this.persistSpecialCounts();
      return true;
    }

    const today = getTodayIsoDate();
    const isSameDay = this.dailyState.lastDrawnDate === today;
    const prevKeys = isSameDay ? [...(this.dailyState.committedDrawKeys || [])] : [];
    if (
      prevKeys.includes(dedupeKey) ||
      (isSameDay && this.dailyState.todayInstanceId === instanceId)
    ) {
      return false;
    }

    const prevCount = isSameDay ? this.dailyState.drawsTodayCount : 0;
    this.dailyState = {
      lastDrawnDate: today,
      todayInstanceId: instanceId,
      drawsTodayCount: prevCount + 1,
      committedDrawKeys: [...prevKeys, dedupeKey].slice(-50),
    };

    const pack = this.packs.find((p) => p.id === packId);
    if (pack && pack.availableDraws > 0) {
      pack.availableDraws = Math.max(0, pack.availableDraws - 1);
    }

    try {
      await AsyncStorage.setItem(DAILY_DRAW_STATE_KEY, JSON.stringify(this.dailyState));
    } catch {
      // ignore storage write error
    }
    return true;
  }

  async decrementDrawCount(
    packId: string,
    instanceId?: string,
    idempotencyKey?: string
  ): Promise<void> {
    if (instanceId) {
      await this.recordDailyDraw(packId, instanceId, idempotencyKey);
      return;
    }
    await this.consumePackDraw(packId, idempotencyKey);
  }

  async resetProgression(): Promise<void> {
    this.packs = MOCK_PACKS.map((p) => ({ ...p }));
    this.dailyState = {
      lastDrawnDate: null,
      todayInstanceId: null,
      drawsTodayCount: 0,
      committedDrawKeys: [],
    };
    this.committedSpecialKeys.clear();
    this.initialized = true;
    try {
      await Promise.all([
        AsyncStorage.removeItem(DAILY_DRAW_STATE_KEY),
        AsyncStorage.removeItem(SPECIAL_PACK_COUNTS_KEY),
      ]);
    } catch {
      // ignore
    }
  }

  async reloadFromStorage(): Promise<void> {
    this.initialized = false;
    this.packs = MOCK_PACKS.map((p) => ({ ...p }));
    this.dailyState = {
      lastDrawnDate: null,
      todayInstanceId: null,
      drawsTodayCount: 0,
      committedDrawKeys: [],
    };
    this.committedSpecialKeys.clear();
    await this.init();
  }
}

export const PackRepository = new PackRepositoryImpl();
