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
}

class PackRepositoryImpl {
  private packs: PackDefinition[] = MOCK_PACKS.map((p) => ({ ...p }));
  private dailyState: DailyDrawState = {
    lastDrawnDate: null,
    todayInstanceId: null,
    drawsTodayCount: 0,
  };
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
      };
    }
    return { ...this.dailyState };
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

  async consumePackDraw(packId: string): Promise<void> {
    await this.init();
    const pack = this.packs.find((p) => p.id === packId);
    if (!pack) return;
    pack.availableDraws = Math.max(0, pack.availableDraws - 1);
    if (pack.packType === 'special_theme') {
      await this.persistSpecialCounts();
    }
  }

  async recordDailyDraw(packId: string, instanceId: string): Promise<void> {
    await this.init();
    const targetPack = this.packs.find((p) => p.id === packId);
    if (targetPack && targetPack.packType === 'special_theme') {
      targetPack.availableDraws = Math.max(0, targetPack.availableDraws - 1);
      await this.persistSpecialCounts();
      return;
    }

    const today = getTodayIsoDate();
    const prevCount = this.dailyState.lastDrawnDate === today ? this.dailyState.drawsTodayCount : 0;
    this.dailyState = {
      lastDrawnDate: today,
      todayInstanceId: instanceId,
      drawsTodayCount: prevCount + 1,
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
  }

  async decrementDrawCount(packId: string, instanceId?: string): Promise<void> {
    if (instanceId) {
      await this.recordDailyDraw(packId, instanceId);
      return;
    }
    await this.consumePackDraw(packId);
  }

  async resetProgression(): Promise<void> {
    this.packs = MOCK_PACKS.map((p) => ({ ...p }));
    this.dailyState = {
      lastDrawnDate: null,
      todayInstanceId: null,
      drawsTodayCount: 0,
    };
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
}

export const PackRepository = new PackRepositoryImpl();
