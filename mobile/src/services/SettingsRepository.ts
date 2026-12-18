import AsyncStorage from '@react-native-async-storage/async-storage';
import { UserSettings } from '../types/user';

const SETTINGS_STORAGE_KEY = 'lifepack_user_settings_v1';

export const DEFAULT_USER_SETTINGS: UserSettings = {
  reduceMotion: false,
  soundEnabled: true,
  hapticsEnabled: true,
  themeMode: 'day', // V1.0 C1：默认暖纸白 Light 主题，可在设置中切换 Dark 或跟随系统
  renderQuality: 'auto',
  showDailyMicroTasks: false, // V1.0 C4：每日轻小事默认收起，不与当前卡片奇遇争抢焦点
};

type SettingsListener = (settings: UserSettings) => void;

class SettingsRepositoryImpl {
  private currentSettings: UserSettings = { ...DEFAULT_USER_SETTINGS };
  private initialized = false;
  private listeners: Set<SettingsListener> = new Set();

  private async init(): Promise<void> {
    if (this.initialized) return;
    try {
      const stored = await AsyncStorage.getItem(SETTINGS_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        this.currentSettings = {
          ...DEFAULT_USER_SETTINGS,
          ...(typeof parsed === 'object' && parsed !== null ? parsed : {}),
        };
      }
    } catch {
      this.currentSettings = { ...DEFAULT_USER_SETTINGS };
    }
    this.initialized = true;
  }

  async getSettings(): Promise<UserSettings> {
    await this.init();
    return { ...this.currentSettings };
  }

  async updateSettings(partial: Partial<UserSettings>): Promise<UserSettings> {
    await this.init();
    this.currentSettings = {
      ...this.currentSettings,
      ...partial,
    };
    try {
      await AsyncStorage.setItem(
        SETTINGS_STORAGE_KEY,
        JSON.stringify(this.currentSettings)
      );
    } catch (err) {
      console.warn('[SettingsRepository] Failed to persist settings:', err);
    }
    this.notify();
    return { ...this.currentSettings };
  }

  async resetSettings(): Promise<UserSettings> {
    this.currentSettings = { ...DEFAULT_USER_SETTINGS };
    try {
      await AsyncStorage.setItem(
        SETTINGS_STORAGE_KEY,
        JSON.stringify(this.currentSettings)
      );
    } catch (err) {
      console.warn('[SettingsRepository] Failed to reset settings:', err);
    }
    this.notify();
    return { ...this.currentSettings };
  }

  subscribe(listener: SettingsListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const snapshot = { ...this.currentSettings };
    for (const listener of this.listeners) {
      try {
        listener(snapshot);
      } catch (e) {
        console.error('[SettingsRepository] Listener error:', e);
      }
    }
  }
}

export const SettingsRepository = new SettingsRepositoryImpl();
