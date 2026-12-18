/**
 * LIFE PACK V1.0 移动端设计规范 Token（暖纸白手账 Light 默认 + 柔和炭灰墨蓝 Dark）
 * - Light（默认）：温暖、松弛、纸张触感、低饱和珍珠虹彩点缀
 * - Dark：深墨蓝/炭灰基底（禁止纯黑大面积霓虹），暖米白文字、柔和珍珠虹彩
 */

export interface ThemeColors {
  // 核心规范 Token (V1.0 §3.2)
  bg: string;               // 主背景 (Light #F6F3EC / Dark #121622)
  surface: string;          // 卡片表面 (Light #FFFDF9 / Dark #1A202F)
  surfaceElevated: string;  // 高层级浮面 (Light #FFFFFF / Dark #232A3C)
  textPrimary: string;      // 主文字 (Light #1F1B18 / Dark #F2EFE9)
  textSecondary: string;    // 次文字 (Light #6F665D / Dark #98A2B8)
  brand: string;            // 品牌主色 (Light #1F1B18 / Dark #2A3248)
  gold: string;             // 温暖琥珀/香槟金
  accent: string;           // 柔和珍珠主强调色
  success: string;          // 低饱和薄荷/灰绿
  warning: string;          // 柔和琥珀提示色
  holoPink: string;         // 低饱和珍珠粉
  holoBlue: string;         // 低饱和珍珠青
  holoPurple: string;       // 低饱和珍珠紫
  border: string;           // 细线边界

  // 兼容语义别名（保障既有组件平滑兼容）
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
  bg: '#F6F3EC',
  surface: '#FFFDF9',
  surfaceElevated: '#FFFFFF',
  textPrimary: '#1F1B18',
  textSecondary: '#6F665D',
  brand: '#1F1B18',
  gold: '#B4843E',
  accent: '#5C8EA6',
  success: '#5B9A7D',
  warning: '#C98A3A',
  holoPink: '#C98FB4',
  holoBlue: '#5C9BB5',
  holoPurple: '#8678B8',
  border: 'rgba(31, 27, 24, 0.10)',

  // 兼容别名
  surfaceSecondary: '#EFEAE0',
  paper: '#F6F3EC',
  paperDark: '#E9E2D5',
  paperWarm: '#FFFDF9',
  ink: '#1F1B18',
  inkLight: '#3D352E',
  inkMuted: '#6F665D',
  mutedText: '#6F665D',
  subtleText: '#9A8F84',
  moss: '#1F1B18',
  mossDark: '#14110F',
  mossLight: '#ECE6DA',
  bronze: '#B4843E',
  bronzeLight: '#F7EFE0',
  surfaceOpaque: 'rgba(255, 253, 249, 0.96)',
  surfaceTranslucent: 'rgba(255, 253, 249, 0.86)',
  doodle: '#1F1B18',
  accentGreen: '#5B9A7D',
  holoAccent: '#5C9BB5',
};

export const nightColors: ThemeColors = {
  bg: '#121622',
  surface: '#1A202F',
  surfaceElevated: '#232A3C',
  textPrimary: '#F2EFE9',
  textSecondary: '#98A2B8',
  brand: '#27314A',
  gold: '#D4B475',
  accent: '#7EC4D9',
  success: '#6BA98E',
  warning: '#D4A159',
  holoPink: '#D8A2C9',
  holoBlue: '#7EC4D9',
  holoPurple: '#AE9EDE',
  border: 'rgba(242, 239, 233, 0.11)',

  // 兼容别名
  surfaceSecondary: '#202738',
  paper: '#121622',
  paperDark: '#0E121C',
  paperWarm: '#1A202F',
  ink: '#F2EFE9',
  inkLight: '#D9D5CE',
  inkMuted: '#98A2B8',
  mutedText: '#98A2B8',
  subtleText: '#6C758B',
  moss: '#7EC4D9',
  mossDark: '#1A202F',
  mossLight: '#252E42',
  bronze: '#D4B475',
  bronzeLight: '#28241C',
  surfaceOpaque: 'rgba(26, 32, 47, 0.95)',
  surfaceTranslucent: 'rgba(26, 32, 47, 0.84)',
  doodle: '#F2EFE9',
  accentGreen: '#6BA98E',
  holoAccent: '#7EC4D9',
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

// 兼容导出（默认指向 V1.0 Light 暖纸白主题）
export const lightTheme = dayColors;
export const darkTheme = nightColors;
export const colors = dayColors;
export type ColorTheme = typeof dayColors;
