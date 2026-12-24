import AsyncStorage from '@react-native-async-storage/async-storage';
import { getTodayIsoDate } from './PackRepository';
import type { LingMoodId, LingMoodState, MoodIntensityLevel } from '../types/mood';

const MOOD_STORAGE_KEY = 'lifepack_ling_mood_v3';

type MoodListener = (state: LingMoodState) => void;

function createDefaultMoodState(): LingMoodState {
  return {
    moodId: 'calm',
    intensity: 1,
    date: getTodayIsoDate(),
    updatedAt: new Date().toISOString(),
  };
}

class MoodServiceImpl {
  private current: LingMoodState = createDefaultMoodState();
  private initialized = false;
  private listeners = new Set<MoodListener>();

  private notify(): void {
    const snapshot = { ...this.current };
    for (const cb of this.listeners) {
      try {
        cb(snapshot);
      } catch {
        // ignore listener error
      }
    }
  }

  private async init(): Promise<void> {
    if (this.initialized) return;
    try {
      const raw = await AsyncStorage.getItem(MOOD_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LingMoodState>;
        const today = getTodayIsoDate();
        if (
          parsed &&
          parsed.date === today &&
          (parsed.moodId === 'calm' ||
            parsed.moodId === 'bright' ||
            parsed.moodId === 'tired' ||
            parsed.moodId === 'tender')
        ) {
          this.current = {
            moodId: parsed.moodId,
            intensity:
              parsed.intensity === 0 || parsed.intensity === 1 || parsed.intensity === 2
                ? parsed.intensity
                : 1,
            date: today,
            updatedAt: parsed.updatedAt || new Date().toISOString(),
          };
        }
      }
    } catch {
      this.current = createDefaultMoodState();
    }
    this.initialized = true;
  }

  async getTodayMood(): Promise<LingMoodState> {
    await this.init();
    const today = getTodayIsoDate();
    if (this.current.date !== today) {
      this.current = createDefaultMoodState();
    }
    return { ...this.current };
  }

  async setTodayMood(
    moodId: LingMoodId,
    intensity?: MoodIntensityLevel
  ): Promise<LingMoodState> {
    await this.init();
    this.current = {
      moodId,
      intensity: intensity !== undefined ? intensity : this.current.intensity,
      date: getTodayIsoDate(),
      updatedAt: new Date().toISOString(),
    };
    try {
      await AsyncStorage.setItem(MOOD_STORAGE_KEY, JSON.stringify(this.current));
    } catch {
      // ignore
    }
    this.notify();
    return { ...this.current };
  }

  subscribe(listener: MoodListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async resetForTest(): Promise<void> {
    this.current = createDefaultMoodState();
    this.initialized = true;
    try {
      await AsyncStorage.removeItem(MOOD_STORAGE_KEY);
    } catch {
      // ignore
    }
    this.notify();
  }
}

export const MoodService = new MoodServiceImpl();
