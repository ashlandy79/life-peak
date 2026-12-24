import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * LIFE PACK V2.1 隐私安全埋点与验证指标采集层（对齐 V2.0 §11.5 & §13.1–13.3）
 * 严格约束：
 * 1. 仅记录结构化行为事件与非敏感元数据（卡号/系列/事件类型/状态），严禁采集用户私人笔记明文、照片内容或精确定位；
 * 2. 完整覆盖 V2.0 七大核心指标与实体闪卡意向探针，未来 Phase B 可无损接入云端上报端点。
 */

export type AnalyticsEventName =
  | 'daily_draw_completed'
  | 'task_accepted'
  | 'task_deferred'
  | 'task_skipped'
  | 'task_completed'
  | 'memory_saved'
  | 'album_viewed'
  | 'card_detail_viewed'
  | 'card_flipped_to_back'
  | 'series_3d_unlocked'
  | 'series_3d_viewed'
  | 'physical_card_interest';

export interface AnalyticsEventRecord {
  id: string;
  name: AnalyticsEventName;
  timestamp: string;
  props: Record<string, string | number | boolean>;
}

const ANALYTICS_STORAGE_KEY = 'lifepack_analytics_events_v2';
const MAX_STORED_EVENTS = 400;

// 允许上报的白名单字段，从代码层杜绝误报用户私密文本或照片
const ALLOWED_PROP_KEYS = new Set([
  'cardId',
  'cardCode',
  'seriesId',
  'editionType',
  'eventCategory',
  'ipId',
  'memoryStatus',
  'interested',
  'skippedAnimation',
  'source',
  'collectedCount',
  'totalCount',
  'owned',
  'hasMemory',
  'unlocked',
]);

function sanitizeProps(
  raw?: Record<string, unknown>
): Record<string, string | number | boolean> {
  const clean: Record<string, string | number | boolean> = {};
  if (!raw) return clean;
  for (const [k, v] of Object.entries(raw)) {
    if (!ALLOWED_PROP_KEYS.has(k)) continue;
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
      clean[k] = v;
    }
  }
  return clean;
}

class AnalyticsServiceImpl {
  private events: AnalyticsEventRecord[] = [];
  private initialized = false;

  private async init(): Promise<void> {
    if (this.initialized) return;
    try {
      const raw = await AsyncStorage.getItem(ANALYTICS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          this.events = parsed.filter((e) => e && typeof e.name === 'string');
        }
      }
    } catch {
      this.events = [];
    }
    this.initialized = true;
  }

  async track(
    name: AnalyticsEventName,
    props?: Record<string, unknown>
  ): Promise<AnalyticsEventRecord> {
    await this.init();
    const record: AnalyticsEventRecord = {
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      timestamp: new Date().toISOString(),
      props: sanitizeProps(props),
    };
    this.events.push(record);
    if (this.events.length > MAX_STORED_EVENTS) {
      this.events = this.events.slice(-MAX_STORED_EVENTS);
    }
    try {
      await AsyncStorage.setItem(ANALYTICS_STORAGE_KEY, JSON.stringify(this.events));
    } catch {
      // ignore storage errors
    }
    return record;
  }

  async getEvents(): Promise<AnalyticsEventRecord[]> {
    await this.init();
    return this.events.map((e) => ({ ...e, props: { ...e.props } }));
  }

  async getMetricsSummary(): Promise<Record<AnalyticsEventName, number>> {
    await this.init();
    const summary: Record<AnalyticsEventName, number> = {
      daily_draw_completed: 0,
      task_accepted: 0,
      task_deferred: 0,
      task_skipped: 0,
      task_completed: 0,
      memory_saved: 0,
      album_viewed: 0,
      card_detail_viewed: 0,
      card_flipped_to_back: 0,
      series_3d_unlocked: 0,
      series_3d_viewed: 0,
      physical_card_interest: 0,
    };
    for (const evt of this.events) {
      if (evt.name in summary) {
        summary[evt.name] += 1;
      }
    }
    return summary;
  }

  async clearEvents(): Promise<void> {
    this.events = [];
    this.initialized = true;
    try {
      await AsyncStorage.removeItem(ANALYTICS_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

export const AnalyticsService = new AnalyticsServiceImpl();
