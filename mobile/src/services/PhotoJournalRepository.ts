import AsyncStorage from '@react-native-async-storage/async-storage';
import { getTodayIsoDate } from './PackRepository';

const STORAGE_KEY = 'lifepack_pico_photos_v4';

export interface PhotoJournalEntry {
  id: string;
  /** YYYY-MM-DD */
  dateKey: string;
  createdAt: string;
  timeLabel: string;
  photoUri: string;
  caption?: string;
  flashUsed?: boolean;
  flipped?: boolean;
}

function formatTimeLabel(date = new Date()): string {
  const h = date.getHours();
  const m = String(date.getMinutes()).padStart(2, '0');
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${m}${suffix}`;
}

class PhotoJournalRepositoryImpl {
  private entries: PhotoJournalEntry[] = [];
  private initialized = false;

  private async init(): Promise<void> {
    if (this.initialized) return;
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.entries = Array.isArray(parsed)
          ? parsed.filter((x) => x && typeof x.id === 'string' && typeof x.photoUri === 'string')
          : [];
      } else {
        this.entries = [];
      }
    } catch {
      this.entries = [];
    }
    this.initialized = true;
  }

  private async persist(): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(this.entries));
    } catch {
      // ignore quota limits gracefully
    }
  }

  async getAllEntries(): Promise<PhotoJournalEntry[]> {
    await this.init();
    return this.entries.map((e) => ({ ...e }));
  }

  async getEntriesByDate(dateKey: string): Promise<PhotoJournalEntry[]> {
    await this.init();
    return this.entries.filter((e) => e.dateKey === dateKey).map((e) => ({ ...e }));
  }

  async addPhoto(input: {
    photoUri: string;
    caption?: string;
    flashUsed?: boolean;
    flipped?: boolean;
    dateKey?: string;
  }): Promise<PhotoJournalEntry> {
    await this.init();
    const now = new Date();
    const entry: PhotoJournalEntry = {
      id: `pico-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      dateKey: input.dateKey || getTodayIsoDate(),
      createdAt: now.toISOString(),
      timeLabel: formatTimeLabel(now),
      photoUri: input.photoUri,
      caption: input.caption?.trim() || undefined,
      flashUsed: Boolean(input.flashUsed),
      flipped: Boolean(input.flipped),
    };
    this.entries.unshift(entry);
    await this.persist();
    return { ...entry };
  }

  async updateCaption(id: string, caption: string): Promise<PhotoJournalEntry | null> {
    await this.init();
    const found = this.entries.find((e) => e.id === id);
    if (!found) return null;
    found.caption = caption.trim() || undefined;
    await this.persist();
    return { ...found };
  }

  async deletePhoto(id: string): Promise<boolean> {
    await this.init();
    const before = this.entries.length;
    this.entries = this.entries.filter((e) => e.id !== id);
    if (this.entries.length !== before) {
      await this.persist();
      return true;
    }
    return false;
  }

  async resetAll(): Promise<void> {
    this.entries = [];
    this.initialized = true;
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

export const PhotoJournalRepository = new PhotoJournalRepositoryImpl();
