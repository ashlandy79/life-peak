import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  CardDefinition,
  WeatherType,
  TimeSlotType,
  MoodType,
  LocationType,
  MobilityType,
  PressureFitType,
} from '../types/card';

export type ZodiacElement = 'fire' | 'earth' | 'air' | 'water';

export interface ZodiacInfo {
  sign: string;
  symbol: string;
  element: ZodiacElement;
  elementLabel: string;
  whisper: string;
}

export interface UserDrawContext {
  weather: WeatherType;
  timeSlot: TimeSlotType;
  mood: MoodType;
  location: LocationType;
  mbti: string;
  // 画像建档 & 动态状态扩展
  onboardingCompleted: boolean;
  birthMonth: number;
  birthDay: number;
  zodiacSign: string;
  zodiacElement: ZodiacElement;
  pressureLevel: number; // 0(电量告急求轻哄) ~ 50(麻木求破局) ~ 100(精力溢出求整活)
  mobility: MobilityType; // still(躺平) | nearby(下楼15min) | explore(出门撒野)
  socialBattery: number; // 0(独处充能) ~ 100(人群冒泡)
  lifeTheme: string; // 当前生活主旋律
  avoidStrangers: boolean; // 社恐保护：屏蔽陌生人互动卡
  zeroBudgetOnly: boolean; // 零消费模式：屏蔽需消费卡
  weeklyMoodHistory?: Record<string, number>; // 周一~周日心情数值 (0..100), key: Mon..Sun
  lastMoodTunedDate?: string; // YYYY-MM-DD，用于每日首次拆包自动轻弹拨盘
  aiEndpoint?: string;
  aiApiKey?: string;
  aiModel?: string;
}

export const WEEKDAY_KEYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export type WeekdayKey = (typeof WEEKDAY_KEYS)[number];

export function getTodayWeekdayKey(date = new Date()): WeekdayKey {
  const day = date.getDay(); // 0=Sun, 1=Mon..6=Sat
  return day === 0 ? 'Sun' : WEEKDAY_KEYS[day - 1];
}

export function getTodayIsoDate(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const MOOD_CANVAS_STOPS = [0, 25, 50, 75, 100] as const;
export const MOOD_CANVAS_COLORS = [
  '#D7716A', // 0: 雾珊瑚粉 (委屈炸毛 · 精准采样自实拍素材)
  '#7A91AA', // 25: 雾霾灰蓝 (疲惫没电 · 精准采样自实拍素材)
  '#88B098', // 50: 鼠尾草豆绿 (松弛平静 · 精准采样自实拍素材)
  '#978CC1', // 75: 奶油丁香紫 (好奇冒泡 · 精准采样自实拍素材)
  '#F4BD5C', // 100: 暖杏奶酪黄 (元气雀跃 · 精准采样自实拍素材)
] as const;

export function mapScoreToMoodMeta(score: number): {
  mood: MoodType;
  enLabel: string;
  label: string;
  sub: string;
  color: string;
  canvasBg: string;
  blobSecondary: string;
} {
  if (score <= 20) {
    return {
      mood: 'anxious',
      enLabel: 'Overwhelmed',
      label: '委屈炸毛',
      sub: '需要立刻降压与温柔安抚',
      color: '#D7716A',
      canvasBg: '#D7716A',
      blobSecondary: '#ED9F99',
    };
  }
  if (score <= 40) {
    return {
      mood: 'tired',
      enLabel: 'Drained',
      label: '疲惫没电',
      sub: '轻哄自己，允许低耗待机',
      color: '#7A91AA',
      canvasBg: '#7A91AA',
      blobSecondary: '#9CB4CE',
    };
  }
  if (score <= 60) {
    return {
      mood: 'calm',
      enLabel: 'Calm',
      label: '松弛平静',
      sub: '呼吸均匀，适合捕捉日常微光',
      color: '#88B098',
      canvasBg: '#88B098',
      blobSecondary: '#B0CFBC',
    };
  }
  if (score <= 80) {
    return {
      mood: 'curious',
      enLabel: 'Curious',
      label: '好奇冒泡',
      sub: '灵感在线，适合探索微奇遇',
      color: '#978CC1',
      canvasBg: '#978CC1',
      blobSecondary: '#BEB5E0',
    };
  }
  return {
    mood: 'happy',
    enLabel: 'Happy',
    label: '元气雀跃',
    sub: '状态拉满，今天适合搞点有意思的',
    color: '#F4BD5C',
    canvasBg: '#F4BD5C',
    blobSecondary: '#FBD98C',
  };
}

export function resolveZodiacInfo(month: number, day: number): ZodiacInfo {
  const md = month * 100 + day;
  if ((md >= 321 && md <= 419)) {
    return { sign: '白羊座', symbol: '♈', element: 'fire', elementLabel: '火象 · 冲动火花', whisper: '嘴上说躺平，遇到有趣的小事还是第一个冲出去。' };
  }
  if (md >= 420 && md <= 520) {
    return { sign: '金牛座', symbol: '♉', element: 'earth', elementLabel: '土象 · 感官藏家', whisper: '一口好吃的、一阵晚风，就能把你从疲惫里捞回来。' };
  }
  if (md >= 521 && md <= 621) {
    return { sign: '双子座', symbol: '♊', element: 'air', elementLabel: '风象 · 好奇游民', whisper: '最怕日子变成复制粘贴，需要每天塞进一点小荒诞。' };
  }
  if (md >= 622 && md <= 722) {
    return { sign: '巨蟹座', symbol: '♋', element: 'water', elementLabel: '水象 · 情绪灯塔', whisper: '壳很硬但心里很软，今天也记得给自己留一盏温柔的灯。' };
  }
  if (md >= 723 && md <= 822) {
    return { sign: '狮子座', symbol: '♌', element: 'fire', elementLabel: '火象 · 发光体', whisper: '再普通的星期三，也值得被你过成带高光的限定日。' };
  }
  if (md >= 823 && md <= 922) {
    return { sign: '处女座', symbol: '♍', element: 'earth', elementLabel: '土象 · 细节控', whisper: '脑子已经替别人操心一整天了，现在允许你干件没效率的小事。' };
  }
  if (md >= 923 && md <= 1023) {
    return { sign: '天秤座', symbol: '♎', element: 'air', elementLabel: '风象 · 审美平衡', whisper: '纠结的时候别做选择了，把今天的决定权交给盲袋吧。' };
  }
  if (md >= 1024 && md <= 1122) {
    return { sign: '天蝎座', symbol: '♏', element: 'water', elementLabel: '水象 · 深海洞察', whisper: '人群里保持安静，却总能在深夜捕捉到别人没看见的光。' };
  }
  if (md >= 1123 && md <= 1221) {
    return { sign: '射手座', symbol: '♐', element: 'fire', elementLabel: '火象 · 自由逃逸', whisper: '灵魂永远在买机票的路上，哪怕只是楼下拐个没走过的弯。' };
  }
  if (md >= 1222 || md <= 119) {
    return { sign: '摩羯座', symbol: '♑', element: 'earth', elementLabel: '土象 · 冷静攀登', whisper: '你已经当了太久靠谱的大人，今天合法批准你摸鱼十分钟。' };
  }
  if (md >= 120 && md <= 218) {
    return { sign: '水瓶座', symbol: '♒', element: 'air', elementLabel: '风象 · 异星电波', whisper: '常规路线太无聊，你天生适合收集离谱又浪漫的奇遇切片。' };
  }
  return { sign: '双鱼座', symbol: '♓', element: 'water', elementLabel: '水象 · 造梦旅人', whisper: '总能把一朵云、一首歌听成电影，今天也去打捞你的小奇迹。' };
}

export function resolvePressureBucket(pressureLevel: number): PressureFitType {
  if (pressureLevel <= 34) return 'low';
  if (pressureLevel <= 68) return 'numb';
  return 'high';
}

export function getPressureLabel(pressureLevel: number): string {
  if (pressureLevel <= 20) return '电量告急 · 求轻哄';
  if (pressureLevel <= 40) return '轻微疲惫 · 需充电';
  if (pressureLevel <= 65) return '日常麻木 · 求破局';
  if (pressureLevel <= 85) return '跃跃欲试 · 想探索';
  return '精力溢出 · 搞点抽象';
}

export const MOBILITY_LABELS: Record<MobilityType, string> = {
  still: '躺平不动',
  nearby: '下楼转转',
  explore: '出门撒野',
};

export interface ContextSelectionResult {
  card: CardDefinition;
  score: number;
  reasons: string[];
  summaryReason: string;
}

const CONTEXT_STORAGE_KEY = 'lifepack_draw_context_v1';
const RECENT_CARDS_KEY = 'lifepack_recent_drawn_ids_v1';

export function inferTimeSlotFromClock(date = new Date()): TimeSlotType {
  const hour = date.getHours();
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'late_night';
}

export const DEFAULT_USER_DRAW_CONTEXT: UserDrawContext = {
  weather: 'sunny',
  timeSlot: inferTimeSlotFromClock(),
  mood: 'curious',
  location: 'outdoor',
  mbti: 'INFP',
  onboardingCompleted: false,
  birthMonth: 10,
  birthDay: 24,
  zodiacSign: '天蝎座',
  zodiacElement: 'water',
  pressureLevel: 45,
  mobility: 'nearby',
  socialBattery: 40,
  lifeTheme: '日子进入复制粘贴',
  avoidStrangers: true,
  zeroBudgetOnly: false,
  weeklyMoodHistory: {
    Mon: 32,
    Tue: 58,
    Wed: 74,
  },
};

const WEATHER_LABELS: Record<WeatherType, string> = {
  sunny: '晴天微光',
  rainy: '雨落窗畔',
  cloudy: '多云柔和',
  snowy: '清雪微寒',
  windy: '微风拂面',
  any: '全天候',
};

const TIME_LABELS: Record<TimeSlotType, string> = {
  morning: '清晨唤醒',
  afternoon: '午后漫游',
  evening: '日暮微光',
  late_night: '深夜独处',
  any: '任意时段',
};

const MOOD_LABELS: Record<MoodType, string> = {
  happy: '元气雀跃',
  tired: '轻微疲惫',
  anxious: '需要安抚',
  bored: '寻找新鲜感',
  curious: '好奇探索',
  calm: '平静放空',
  any: '自在',
};

class ContextDrawEngineImpl {
  private cachedContext: UserDrawContext | null = null;
  private listeners = new Set<(ctx: UserDrawContext) => void>();

  async getContext(): Promise<UserDrawContext> {
    if (this.cachedContext) {
      return {
        ...this.cachedContext,
        timeSlot:
          this.cachedContext.timeSlot === 'any'
            ? inferTimeSlotFromClock()
            : this.cachedContext.timeSlot,
      };
    }
    try {
      const raw = await AsyncStorage.getItem(CONTEXT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<UserDrawContext>;
        const merged: UserDrawContext = {
          ...DEFAULT_USER_DRAW_CONTEXT,
          ...parsed,
          timeSlot: inferTimeSlotFromClock(),
        };
        this.cachedContext = merged;
        return { ...merged };
      }
    } catch {
      // ignore storage error
    }
    const fallback: UserDrawContext = {
      ...DEFAULT_USER_DRAW_CONTEXT,
      timeSlot: inferTimeSlotFromClock(),
    };
    this.cachedContext = fallback;
    return { ...fallback };
  }

  async updateContext(partial: Partial<UserDrawContext>): Promise<UserDrawContext> {
    const curr = await this.getContext();
    const next: UserDrawContext = { ...curr, ...partial };
    this.cachedContext = next;
    try {
      await AsyncStorage.setItem(CONTEXT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage error
    }
    for (const listener of this.listeners) {
      try {
        listener({ ...next });
      } catch {
        // ignore listener error
      }
    }
    return { ...next };
  }

  subscribe(listener: (ctx: UserDrawContext) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async getRecentDrawnIds(): Promise<string[]> {
    try {
      const raw = await AsyncStorage.getItem(RECENT_CARDS_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.slice(0, 6) : [];
    } catch {
      return [];
    }
  }

  async pushRecentDrawnId(cardId: string): Promise<void> {
    const prev = await this.getRecentDrawnIds();
    const next = [cardId, ...prev.filter((id) => id !== cardId)].slice(0, 6);
    try {
      await AsyncStorage.setItem(RECENT_CARDS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  /**
   * 混合 3 层上下文抽卡调度引擎：
   * Layer 1: 确定性硬过滤（天气/地点冲突规避 + 最近抽取去重冷却）
   * Layer 2: 多维度情境加权打分（天气 × 时段 × 心情 × 地点 × MBTI） + Top-K Softmax 随机采样
   * Layer 3: 可选轻量大模型短评润色（无 Key 时毫秒级本地生成共鸣导语，无需重型 RAG）
   */
  selectCard(
    pool: CardDefinition[],
    context: UserDrawContext,
    recentIds: string[] = []
  ): ContextSelectionResult {
    if (!pool.length) {
      throw new Error('Card pool is empty');
    }

    const recentSet = new Set(recentIds.slice(0, 3));

    // Layer 1: Deterministic Hard Rules
    let candidates = pool.filter((card) => !recentSet.has(card.id));
    if (candidates.length === 0) {
      candidates = [...pool];
    }

    const strictlyCompatible = candidates.filter((card) => {
      const text = `${card.title} ${card.taskTitle} ${card.tags.join(' ')}`;
      const explicitLoc = card.contextMatch?.locationType;
      const explicitWeather = card.contextMatch?.weatherSuitability;

      // 边界保护 1：社恐保护（屏蔽需陌生人互动卡片）
      if (context.avoidStrangers && card.requiresStrangerInteraction) {
        return false;
      }

      // 边界保护 2：零消费模式（屏蔽需消费卡片）
      if (context.zeroBudgetOnly && card.requiresPurchase) {
        return false;
      }

      // 边界保护 3：明确选择「躺平不动」时，优先过滤必须大幅外出的 explore 卡片
      if (context.mobility === 'still' && card.contextMatch?.mobility === 'explore') {
        return false;
      }

      // Avoid purely outdoor sunset/walk challenges if user explicitly marked home + rainy
      if (context.location === 'home' && context.weather === 'rainy') {
        if (explicitLoc && !explicitLoc.includes('home') && !explicitLoc.includes('indoor') && !explicitLoc.includes('any')) {
          return false;
        }
        if (/日落|海边|公园/.test(text) && explicitWeather && !explicitWeather.includes('rainy')) {
          return false;
        }
      }
      return true;
    });

    if (strictlyCompatible.length > 0) {
      candidates = strictlyCompatible;
    }

    // Layer 2: Multi-Dimensional Context Scoring
    const scored = candidates.map((card) => {
      let score = 10; // Baseline weight
      const reasons: string[] = [];
      const text = `${card.title} ${card.subtitle} ${card.taskTitle} ${card.taskDescription} ${card.tags.join(' ')}`;
      const cm = card.contextMatch;

      // 2.1 Weather Match (+28)
      if (cm?.weatherSuitability?.includes(context.weather)) {
        score += 28;
        reasons.push(`契合${WEATHER_LABELS[context.weather]}`);
      } else if (
        (context.weather === 'rainy' && /雨|咖啡|室内|声音|书|甜品|猫/.test(text)) ||
        (context.weather === 'sunny' && /阳光|日落|森林|公园|树|散步/.test(text)) ||
        (context.weather === 'cloudy' && /风|漫步|街角|云|慢/.test(text)) ||
        (context.weather === 'snowy' && /暖|热饮|甜|家|独处/.test(text))
      ) {
        score += 22;
        reasons.push(`契合${WEATHER_LABELS[context.weather]}`);
      }

      // 2.2 TimeSlot Match (+24)
      if (cm?.timeSlots?.includes(context.timeSlot)) {
        score += 24;
        reasons.push(`适合${TIME_LABELS[context.timeSlot]}`);
      } else if (
        (context.timeSlot === 'late_night' && /夜|星|月|安静|声音|独处/.test(text)) ||
        (context.timeSlot === 'evening' && /落日|晚风|夜|微光|漫步/.test(text)) ||
        (context.timeSlot === 'afternoon' && /午后|咖啡|阳光|公园|森林|甜品/.test(text)) ||
        (context.timeSlot === 'morning' && /早|醒|呼吸|散步|植物/.test(text))
      ) {
        score += 20;
        reasons.push(`适合${TIME_LABELS[context.timeSlot]}`);
      }

      // 2.3 Mood Match (+26)
      if (cm?.moodTags?.includes(context.mood)) {
        score += 26;
        reasons.push(`回应你的「${MOOD_LABELS[context.mood]}」`);
      } else if (
        ((context.mood === 'tired' || context.mood === 'anxious') &&
          /治愈|放空|安静|冥想|声音|慢|休息|树/.test(text)) ||
        ((context.mood === 'bored' || context.mood === 'curious') &&
          /奇遇|探索|拐弯|没喝过|便利店|惊喜/.test(text)) ||
        (context.mood === 'happy' && /庆祝|甜|冰淇淋|日落|星光/.test(text)) ||
        (context.mood === 'calm' && /阅读|观察|树叶|微风|自然/.test(text))
      ) {
        score += 20;
        reasons.push(`回应「${MOOD_LABELS[context.mood]}」心境`);
      }

      // 2.4 Location Match (+16)
      if (cm?.locationType?.includes(context.location)) {
        score += 16;
        reasons.push('当下场景可达');
      } else if (
        (context.location === 'home' && /室内|声音|甜品|家|猫/.test(text)) ||
        (context.location === 'outdoor' && /散步|森林|公园|日落|小巷|便利店/.test(text)) ||
        (context.location === 'cafe' && /饮|咖啡|甜品|观察/.test(text)) ||
        (context.location === 'commute' && /便利店|声音|天空|街道/.test(text))
      ) {
        score += 12;
      }

      // 2.5 MBTI Affinity (+14)
      const mbti = (context.mbti || '').toUpperCase();
      if (cm?.mbtiAffinity?.includes(mbti)) {
        score += 14;
        reasons.push(`${mbti} 性格偏爱`);
      } else if (mbti) {
        const isIntrovert = mbti.startsWith('I');
        const isNF = mbti.includes('NF');
        if (isIntrovert && /独处|安静|漫步|声音|星光|放空/.test(text)) {
          score += 10;
          reasons.push(`${mbti} 静谧频段共鸣`);
        } else if (!isIntrovert && /奇遇|街头|分享|探索|城市/.test(text)) {
          score += 10;
          reasons.push(`${mbti} 探索欲共鸣`);
        }
        if (isNF && /诗|星|风|落日|治愈|精灵/.test(text)) {
          score += 6;
        }
      }

      // 2.6 压力/电量频段匹配 (+26)
      const pressureBucket = resolvePressureBucket(context.pressureLevel ?? 50);
      if (cm?.pressureFit?.includes(pressureBucket)) {
        score += 26;
        reasons.push(`契合「${getPressureLabel(context.pressureLevel ?? 50)}」`);
      } else if (
        (pressureBucket === 'low' && /放空|安静|治愈|听|雨|睡|呼吸|发呆/.test(text)) ||
        (pressureBucket === 'numb' && /便利店|拐弯|没喝过|小巷|日落|散步/.test(text)) ||
        (pressureBucket === 'high' && /奇遇|荒谬|探索|甜品|庆祝|惊喜/.test(text))
      ) {
        score += 18;
        reasons.push(`匹配当前能量频段`);
      }

      // 2.7 行动半径匹配 (+18)
      if (cm?.mobility && cm.mobility === context.mobility) {
        score += 18;
        reasons.push(`${MOBILITY_LABELS[context.mobility]}可达`);
      }

      // 2.8 星座元素微共鸣 (+8)
      if (
        (context.zodiacElement === 'water' && /雨|夜|星|月|情绪|治愈|声音/.test(text)) ||
        (context.zodiacElement === 'fire' && /奇遇|探索|日落|甜|冒险|出发/.test(text)) ||
        (context.zodiacElement === 'air' && /风|云|拐弯|荒谬|便利店|书/.test(text)) ||
        (context.zodiacElement === 'earth' && /树|自然|森林|饮|甜品|散步/.test(text))
      ) {
        score += 8;
        if (context.zodiacSign) {
          reasons.push(`${context.zodiacSign}电波共振`);
        }
      }

      // Slight boost for rarity diversity without overpowering context
      if (card.rarityTag === 'UR') score += 4;
      else if (card.rarityTag === 'SSR') score += 3;

      return {
        card,
        score,
        reasons: reasons.length > 0 ? reasons : [`回应此刻的${TIME_LABELS[context.timeSlot]}`],
      };
    });

    // Top-K Weighted Random Sampling (Top 3 preserve surprise + high relevance)
    scored.sort((a, b) => b.score - a.score);
    const topK = scored.slice(0, Math.min(3, scored.length));
    const totalWeight = topK.reduce((acc, item) => acc + Math.max(1, item.score), 0);
    let r = Math.random() * totalWeight;
    let chosen = topK[0];
    for (const item of topK) {
      r -= Math.max(1, item.score);
      if (r <= 0) {
        chosen = item;
        break;
      }
    }

    const summaryReason = `${chosen.reasons.slice(0, 2).join(' · ')}（${context.zodiacSign || context.mbti} · ${MOBILITY_LABELS[context.mobility || 'nearby']}）`;

    return {
      card: chosen.card,
      score: chosen.score,
      reasons: chosen.reasons,
      summaryReason,
    };
  }

  /**
   * Layer 3: 可选轻量外部大模型个性寄语生成（若用户未填 Key，零延迟返回本地共鸣文案）
   */
  async buildOptionalAiWhisper(
    card: CardDefinition,
    context: UserDrawContext,
    fallbackReason: string
  ): Promise<string> {
    if (!context.aiEndpoint || !context.aiApiKey) {
      return fallbackReason;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`${context.aiEndpoint.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${context.aiApiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: context.aiModel || 'gpt-4o-mini',
          temperature: 0.75,
          max_tokens: 60,
          messages: [
            {
              role: 'system',
              content:
                '你是生活卡包 app 的温柔策展人。用不超过28个汉字写一句把用户当前状态与抽到的卡片联系起来的共鸣导语，温暖不鸡汤。',
            },
            {
              role: 'user',
              content: `天气:${context.weather}, 时段:${context.timeSlot}, 心情:${context.mood}, 地点:${context.location}, MBTI:${context.mbti}。抽中卡片:${card.title}(${card.taskTitle})`,
            },
          ],
        }),
      });
      clearTimeout(timer);
      if (!res.ok) return fallbackReason;
      const json = await res.json();
      const reply = json?.choices?.[0]?.message?.content?.trim();
      return reply || fallbackReason;
    } catch {
      return fallbackReason;
    }
  }
}

export const ContextDrawEngine = new ContextDrawEngineImpl();
