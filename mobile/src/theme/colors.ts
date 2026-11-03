/**
 * LIFE PACK 移动端双主题设计规范 Token
 * 严格依据《移动端双主题背景与视觉规范实施要求》整理定义
 */

export interface ThemeColors {
  // 规范 Token
  bg: string;             // 主背景 (白天 #F8F2E8 / 黑夜 #061326)
  surface: string;        // 内容表面 (白天 #FFFDF7 / 黑夜 #102640)
  textPrimary: string;    // 主文字 (白天 #26384A / 黑夜 #F4F1E9)
  textSecondary: string;  // 次文字 (白天 #77766D / 黑夜 #A9B9CC)
  brand: string;          // 品牌深蓝 / 品牌蓝 (白天 #24445C / 黑夜 #163E70)
  gold: string;           // 强调金色 (白天 #D6AE72 / 黑夜 #E5C27D)
  holoPink: string;       // 虹彩粉 (白天 #E9B9CB / 黑夜 #D9A8DB)
  holoBlue: string;       // 虹彩蓝 (白天 #A9D4E2 / 黑夜 #65BDF2)
  holoPurple: string;     // 虹彩紫 (白天 #C5B5E8 / 黑夜 #9274D9)
  border: string;         // 边框 (白天 #D9CBB7 / 黑夜 #28425F)

  // 扩展与兼容语义别名（保障已有代码平滑兼容）
  surfaceSecondary: string;
  paper: string;
  paperDark: string;
  paperWarm: string;
  ink: string;
  inkLight: string;
  inkMuted: string;
  mutedText: string;
  subtleText: string;
  moss: string;
  mossDark: string;
  mossLight: string;
  bronze: string;
  bronzeLight: string;
  surfaceOpaque: string;
  surfaceTranslucent: string;
  doodle: string;
  accentGreen: string;
  holoAccent: string;
}

export interface ThemeConfig {
  id: 'day' | 'night';
  isDark: boolean;
  colors: ThemeColors;
  bgImage: any;
  statusBarStyle: 'dark' | 'light';
}

export const dayColors: ThemeColors = {
  bg: '#F8F2E8',
  surface: '#FFFDF7',
  textPrimary: '#26384A',
  textSecondary: '#77766D',
  brand: '#24445C',
  gold: '#D6AE72',
  holoPink: '#E9B9CB',
  holoBlue: '#A9D4E2',
  holoPurple: '#C5B5E8',
  border: '#D9CBB7',

  // 兼容别名
  surfaceSecondary: '#F3EDE2',
  paper: '#F8F2E8',
  paperDark: '#EAE2D5',
  paperWarm: '#FFFDF7',
  ink: '#26384A',
  inkLight: '#3D546B',
  inkMuted: '#77766D',
  mutedText: '#77766D',
  subtleText: '#9E9D93',
  moss: '#24445C',
  mossDark: '#193042',
  mossLight: '#E8F3F7',
  bronze: '#D6AE72',
  bronzeLight: '#FAF3E8',
  surfaceOpaque: 'rgba(255, 253, 247, 0.96)',
  surfaceTranslucent: 'rgba(255, 253, 247, 0.85)',
  doodle: '#26384A',
  accentGreen: '#A8B39B',
  holoAccent: '#A9D4E2',
};

export const nightColors: ThemeColors = {
  bg: '#061326',
  surface: '#102640',
  textPrimary: '#F4F1E9',
  textSecondary: '#A9B9CC',
  brand: '#163E70',
  gold: '#E5C27D',
  holoPink: '#D9A8DB',
  holoBlue: '#65BDF2',
  holoPurple: '#9274D9',
  border: '#28425F',

  // 兼容别名
  surfaceSecondary: '#163456',
  paper: '#061326',
  paperDark: '#0A1C35',
  paperWarm: '#102640',
  ink: '#F4F1E9',
  inkLight: '#DDE5EE',
  inkMuted: '#A9B9CC',
  mutedText: '#A9B9CC',
  subtleText: '#6D829B',
  moss: '#65BDF2',
  mossDark: '#163E70',
  mossLight: '#163E70',
  bronze: '#E5C27D',
  bronzeLight: '#2C2B22',
  surfaceOpaque: 'rgba(16, 38, 64, 0.94)',
  surfaceTranslucent: 'rgba(16, 38, 64, 0.82)',
  doodle: '#F4F1E9',
  accentGreen: '#65BDF2',
  holoAccent: '#65BDF2',
};

export const dayTheme: ThemeConfig = {
  id: 'day',
  isDark: false,
  colors: dayColors,
  bgImage: require('../../assets/day.png'),
  statusBarStyle: 'dark',
};

export const nightTheme: ThemeConfig = {
  id: 'night',
  isDark: true,
  colors: nightColors,
  bgImage: require('../../assets/night.png'),
  statusBarStyle: 'light',
};

// 兼容导出
export const lightTheme = dayColors;
export const darkTheme = nightColors;
export const colors = nightColors; // 默认导出黑夜
export type ColorTheme = typeof nightColors;
