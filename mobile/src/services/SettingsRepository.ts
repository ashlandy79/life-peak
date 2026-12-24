import AsyncStorage from '@react-native-async-storage/async-storage';
import { UserSettings } from '../types/user';

const SETTINGS_STORAGE_KEY = 'lifepack_user_settings_v2';

export const DEFAULT_USER_SETTINGS: UserSettings = {
  reduceMotion: false,
  soundEnabled: true,
  hapticsEnabled: true,
  themeMode: 'day', // V2.1 欧美画廊暖白纸感默认，支持柔和暗色与跟随系统
  renderQuality: 'auto',
  zeroBudgetOnly: false,
  avoidStrangers: false,
};

type SettingsListener = (settings: UserSettings) => void;

class SettingsRepositoryImpl {
  private currentSettings: UserSettings = { ...DEFAULT_USER_SETTINGS };
  private initialized = false;
  private listeners: Set<SettingsListener> = new Set();

  private async init(): Promise<void> {
    if (this.initialized) return;
    try {
      const stored =
        (await AsyncStorage.getItem(SETTINGS_STORAGE_KEY)) ||
        (await AsyncStorage.getItem('lifepack_user_settings_v1'));
      if (stored) {
        const parsed = JSON.parse(stored);
        if (typeof parsed === 'object' && parsed !== null) {
          this.currentSettings = {
            ...DEFAULT_USER_SETTINGS,
            reduceMotion: Boolean(parsed.reduceMotion),
            soundEnabled: parsed.soundEnabled !== false,
            hapticsEnabled: parsed.hapticsEnabled !== false,
            themeMode:
              parsed.themeMode === 'night' || parsed.themeMode === 'system'
                ? parsed.themeMode
                : 'day',
            renderQuality:
              parsed.renderQuality === 'high' ||
              parsed.renderQuality === 'medium' ||
              parsed.renderQuality === 'low'
                ? parsed.renderQuality
                : 'auto',
            zeroBudgetOnly: Boolean(parsed.zeroBudgetOnly),
            avoidStrangers: Boolean(parsed.avoidStrangers),
          };
        }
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
