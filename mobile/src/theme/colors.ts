/**
 * LIFE PACK 移动端设计规范 Token (路线 A：暗夜潮玩数字藏品展柜 + 白盒画廊)
 * 统一潮流藏品世界观：哑光碳黑展柜 (#08090D) 为默认主视觉，亮色为极简美术馆白盒画廊 (#F2F3F6)
 */

export interface ThemeColors {
  // 核心规范 Token
  bg: string;             // 主背景 (暗展柜 #08090D / 白盒画廊 #F2F3F6)
  surface: string;        // 内容表面 (暗展柜 #11131B / 白盒画廊 #FFFFFF)
  textPrimary: string;    // 主文字 (暗展柜 #F4F6FA / 白盒画廊 #0D1017)
  textSecondary: string;  // 次文字 (暗展柜 #8C95A8 / 白盒画廊 #646D7E)
  brand: string;          // 品牌核心色 (暗展柜 #1A1F2E / 白盒画廊 #11131B)
  gold: string;           // 强调香槟金 (暗展柜 #E6C98B / 白盒画廊 #B88A3B)
  holoPink: string;       // 虹彩粉 (暗展柜 #F0A8EC / 白盒画廊 #D98AD6)
  holoBlue: string;       // 棱镜青 (暗展柜 #7CE8FF / 白盒画廊 #0EA5E9)
  holoPurple: string;     // 棱镜紫 (暗展柜 #A78BFA / 白盒画廊 #7C3AED)
  border: string;         // 极细金属丝边框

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
  bg: '#F2F3F6',
  surface: '#FFFFFF',
  textPrimary: '#0D1017',
  textSecondary: '#646D7E',
  brand: '#11131B',
  gold: '#B88A3B',
  holoPink: '#D98AD6',
  holoBlue: '#0EA5E9',
  holoPurple: '#7C3AED',
  border: 'rgba(13, 16, 23, 0.11)',

  // 兼容别名
  surfaceSecondary: '#E9ECF2',
  paper: '#F2F3F6',
  paperDark: '#E2E6EE',
  paperWarm: '#FFFFFF',
  ink: '#0D1017',
  inkLight: '#2B3242',
  inkMuted: '#646D7E',
  mutedText: '#646D7E',
  subtleText: '#94A3B8',
  moss: '#11131B',
  mossDark: '#08090D',
  mossLight: '#E8ECF4',
  bronze: '#B88A3B',
  bronzeLight: '#F6EFE2',
  surfaceOpaque: 'rgba(255, 255, 255, 0.96)',
  surfaceTranslucent: 'rgba(255, 255, 255, 0.84)',
  doodle: '#0D1017',
  accentGreen: '#10B981',
  holoAccent: '#0EA5E9',
};

export const nightColors: ThemeColors = {
  bg: '#08090D',
  surface: '#11131B',
  textPrimary: '#F4F6FA',
  textSecondary: '#8C95A8',
  brand: '#1C2233',
  gold: '#E6C98B',
  holoPink: '#F0A8EC',
  holoBlue: '#7CE8FF',
  holoPurple: '#A78BFA',
  border: 'rgba(255, 255, 255, 0.11)',

  // 兼容别名
  surfaceSecondary: '#171B26',
  paper: '#08090D',
  paperDark: '#0D0F16',
  paperWarm: '#11131B',
  ink: '#F4F6FA',
  inkLight: '#D8DFEC',
  inkMuted: '#8C95A8',
  mutedText: '#8C95A8',
  subtleText: '#5C6578',
  moss: '#7CE8FF',
  mossDark: '#171B26',
  mossLight: '#1E2436',
  bronze: '#E6C98B',
  bronzeLight: '#231F16',
  surfaceOpaque: 'rgba(17, 19, 27, 0.94)',
  surfaceTranslucent: 'rgba(17, 19, 27, 0.80)',
  doodle: '#F4F6FA',
  accentGreen: '#34D399',
  holoAccent: '#7CE8FF',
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
export const colors = nightColors; // 默认暗夜藏品展柜
export type ColorTheme = typeof nightColors;
