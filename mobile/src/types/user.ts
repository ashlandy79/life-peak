export type ThemeMode = 'system' | 'day' | 'night';

export type RenderQualityMode = 'auto' | 'high' | 'medium' | 'low';

export interface UserSettings {
  reduceMotion: boolean;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  themeMode: ThemeMode;
  renderQuality: RenderQualityMode;
  /** 可选安全护栏：开启后抽卡避开需要消费的事件（默认关闭） */
  zeroBudgetOnly: boolean;
  /** 可选安全护栏：开启后抽卡避开需要陌生人互动的事件（默认关闭） */
  avoidStrangers: boolean;
}

export interface UserProfile {
  userId: string;
  nickname: string;
  bio: string;
  avatar: any;
  joinedDate: string;
}
