import AsyncStorage from '@react-native-async-storage/async-storage';
import type { MoodType, WeatherType } from '../types/card';
import type { IpCompanionId, LifeStickerId } from '../components/LifeStickerArt';
import { LIFE_STICKERS, IP_COMPANIONS } from '../components/LifeStickerArt';
import { ContextDrawEngine, getTodayIsoDate, mapScoreToMoodMeta } from './ContextDrawEngine';

export interface DailyJournalEntry {
  isoDate: string; // YYYY-MM-DD
  moodScore: number; // 0..100
  mood: MoodType;
  weather: WeatherType;
  companionId: IpCompanionId;
  stickerId: LifeStickerId;
  note: string;
  updatedAt: string;
  justFilled?: boolean;
}

const JOURNAL_STORAGE_KEY = 'lifepack_daily_journal_v1';

export function formatIsoDate(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map((n) => parseInt(n, 10));
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

export function formatChineseDateLabel(iso: string): {
  dayNum: string;
  monthDay: string;
  weekdayCn: string;
  weekdayEn: string;
  isToday: boolean;
} {
  const dt = parseIsoDate(iso);
  const weekCn = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const weekEn = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
  const day = dt.getDay();
  return {
    dayNum: String(dt.getDate()).padStart(2, '0'),
    monthDay: `${dt.getMonth() + 1}月${dt.getDate()}日`,
    weekdayCn: weekCn[day] || '周一',
    weekdayEn: weekEn[day] || 'MONDAY',
    isToday: iso === getTodayIsoDate(),
  };
}

function buildSeedEntries(): Record<string, DailyJournalEntry> {
  const today = new Date();
  const samples: Array<{
    offsetDays: number;
    moodScore: number;
    weather: WeatherType;
    companionId: IpCompanionId;
    stickerId: LifeStickerId;
    note: string;
  }> = [
    {
      offsetDays: 0,
      moodScore: 52,
      weather: 'cloudy',
      companionId: 'lanmei',
      stickerId: 'boba',
      note: '下班路上顺手绕去街角买了杯热饮，风有点凉，耳机里正好放着最喜欢的那首歌。',
    },
    {
      offsetDays: 1,
      moodScore: 86,
      weather: 'sunny',
      companionId: 'molo',
      stickerId: 'sunset',
      note: '故意多坐了一站地铁，结果撞见整片橘子汽水色的晚霞，超值！',
    },
    {
      offsetDays: 2,
      moodScore: 72,
      weather: 'sunny',
      companionId: 'yunmeng',
      stickerId: 'coffee',
      note: '午后在窗边发呆十分钟，把烦心事折叠成纸飞机丢进云里。',
    },
    {
      offsetDays: 4,
      moodScore: 34,
      weather: 'rainy',
      companionId: 'shuidi',
      stickerId: 'umbrella',
      note: '雨点敲在玻璃上像白噪音，给自己开了一张「委屈补偿券」。',
    },
    {
      offsetDays: 5,
      moodScore: 68,
      weather: 'cloudy',
      companionId: 'lanmei',
      stickerId: 'holopack',
      note: '撕开今日盲袋抽到一张稀有卡，晚上决定一个人去吃顿热腾腾的火锅。',
    },
    {
      offsetDays: 7,
      moodScore: 90,
      weather: 'sunny',
      companionId: 'molo',
      stickerId: 'clover',
      note: '公园草坪上晒了二十分钟太阳，感觉电量瞬间充回满格。',
    },
    {
      offsetDays: 8,
      moodScore: 55,
      weather: 'windy',
      companionId: 'yunmeng',
      stickerId: 'vinyl',
      note: '挑了一张老专辑循环播放，慢悠悠收拾完书桌。',
    },
    {
      offsetDays: 10,
      moodScore: 78,
      weather: 'sunny',
      companionId: 'lanmei',
      stickerId: 'polaroid',
      note: '随手拍下路边打盹的橘猫，收进今日的拍立得卡背。',
    },
    {
      offsetDays: 11,
      moodScore: 46,
      weather: 'rainy',
      companionId: 'shuidi',
      stickerId: 'lantern',
      note: '窗外下着小雨，点亮桌角暖灯安静看了半小时书。',
    },
    {
      offsetDays: 13,
      moodScore: 88,
      weather: 'sunny',
      companionId: 'molo',
      stickerId: 'icecream',
      note: '在便利店盲选了没吃过的限定口味，意外地很好吃。',
    },
    {
      offsetDays: 15,
      moodScore: 62,
      weather: 'cloudy',
      companionId: 'yunmeng',
      stickerId: 'notebook',
      note: '给一周后的自己留了一句小小暗号，希望那时候已经轻装上阵。',
    },
    {
      offsetDays: 17,
      moodScore: 82,
      weather: 'sunny',
      companionId: 'lanmei',
      stickerId: 'camping',
      note: '夜空难得通透，抬头数到了三颗最亮的星。',
    },
    {
      offsetDays: 19,
      moodScore: 50,
      weather: 'windy',
      companionId: 'shuidi',
      stickerId: 'coffee',
      note: '微风拂面的午后，买了一束小雏菊插在透明玻璃杯里。',
    },
    {
      offsetDays: 21,
      moodScore: 92,
      weather: 'sunny',
      companionId: 'molo',
      stickerId: 'boba',
      note: '和朋友碰头聊到打烊，把这一刻封存成今天最亮的卡片。',
    },
    {
      offsetDays: 24,
      moodScore: 58,
      weather: 'cloudy',
      companionId: 'yunmeng',
      stickerId: 'clover',
      note: '慢悠悠走完一条从没拐进去过的小巷，发现一家超可爱的文具店。',
    },
  ];

  const map: Record<string, DailyJournalEntry> = {};
  for (const s of samples) {
    const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - s.offsetDays);
    const iso = formatIsoDate(dt);
    const meta = mapScoreToMoodMeta(s.moodScore);
    map[iso] = {
      isoDate: iso,
      moodScore: s.moodScore,
      mood: meta.mood,
      weather: s.weather,
      companionId: s.companionId,
      stickerId: s.stickerId,
      note: s.note,
      updatedAt: dt.toISOString(),
    };
  }
  return map;
}

type JournalListener = (entries: Record<string, DailyJournalEntry>) => void;

class DailyJournalServiceImpl {
  private cache: Record<string, DailyJournalEntry> | null = null;
  private listeners = new Set<JournalListener>();

  private notify() {
    if (!this.cache) return;
    const snapshot = { ...this.cache };
    this.listeners.forEach((fn) => {
      try {
        fn(snapshot);
      } catch {
        // ignore
      }
    });
  }

  async getEntries(): Promise<Record<string, DailyJournalEntry>> {
    if (this.cache) return { ...this.cache };
    try {
      const raw = await AsyncStorage.getItem(JOURNAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
          this.cache = parsed as Record<string, DailyJournalEntry>;
          return { ...this.cache };
        }
      }
    } catch {
      // ignore storage read error
    }
    this.cache = buildSeedEntries();
    try {
      await AsyncStorage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(this.cache));
    } catch {
      // ignore
    }
    return { ...this.cache };
  }

  subscribe(listener: JournalListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async upsertEntry(
    isoDate: string,
    patch: Partial<Omit<DailyJournalEntry, 'isoDate'>>
  ): Promise<DailyJournalEntry> {
    const all = await this.getEntries();
    const prev = all[isoDate];
    const nextScore =
      typeof patch.moodScore === 'number'
        ? patch.moodScore
        : prev?.moodScore ?? 55;
    const moodMeta = mapScoreToMoodMeta(nextScore);

    const nextEntry: DailyJournalEntry = {
      isoDate,
      moodScore: nextScore,
      mood: patch.mood ?? moodMeta.mood,
      weather: patch.weather ?? prev?.weather ?? 'cloudy',
      companionId: patch.companionId ?? prev?.companionId ?? 'lanmei',
      stickerId: patch.stickerId ?? prev?.stickerId ?? 'boba',
      note: typeof patch.note === 'string' ? patch.note : prev?.note ?? '',
      updatedAt: new Date().toISOString(),
      justFilled: patch.justFilled,
    };

    all[isoDate] = nextEntry;
    this.cache = all;
    try {
      await AsyncStorage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(all));
    } catch {
      // ignore
    }

    // 若编辑的是今天，实时同步到抽卡上下文引擎，使三行大标题与抽卡权重即时响应
    if (isoDate === getTodayIsoDate()) {
      await ContextDrawEngine.updateContext({
        weather: nextEntry.weather,
        mood: nextEntry.mood,
        pressureLevel: nextEntry.moodScore,
        lastMoodTunedDate: isoDate,
      });
    }

    this.notify();
    return nextEntry;
  }

  /**
   * 参考视频 04 · Fill the Gap：点击空日期立刻新建一条默认记录并返回，驱动圆心填色动效
   */
  async fillGapDate(isoDate: string): Promise<DailyJournalEntry> {
    const all = await this.getEntries();
    if (all[isoDate]) {
      return all[isoDate];
    }
    const seedNum = isoDate.split('-').reduce((acc, s) => acc + parseInt(s, 10), 0);
    const sticker = LIFE_STICKERS[seedNum % LIFE_STICKERS.length];
    const companion = IP_COMPANIONS[seedNum % IP_COMPANIONS.length];
    return this.upsertEntry(isoDate, {
      moodScore: 58,
      weather: 'sunny',
      companionId: companion.id,
      stickerId: sticker.id,
      note: '',
      justFilled: true,
    });
  }

  computeStats(entries: Record<string, DailyJournalEntry>): {
    totalDays: number;
    streakDays: number;
  } {
    const keys = Object.keys(entries || {});
    const totalDays = keys.length;
    let streak = 0;
    const today = new Date();
    for (let i = 0; i < 60; i++) {
      const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      const iso = formatIsoDate(dt);
      if (entries[iso]) {
        streak += 1;
      } else if (i > 0) {
        break;
      }
    }
    return { totalDays, streakDays: Math.max(streak, totalDays > 0 ? 1 : 0) };
  }
}

export const DailyJournalService = new DailyJournalServiceImpl();
