export type ThemeMode = 'system' | 'day' | 'night';

export type RenderQualityMode = 'auto' | 'high' | 'medium' | 'low';

export interface UserSettings {
  reduceMotion: boolean;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  themeMode: ThemeMode;
  renderQuality: RenderQualityMode;
  showDailyMicroTasks: boolean;
}

export interface UserProfile {
  userId: string;
  nickname: string;
  bio: string;
  avatar: any;
  joinedDate: string;
  totalCollectedCards: number;
  totalCompletedTasks: number;
  totalMemoryEntries: number;
  settings: UserSettings;
}
