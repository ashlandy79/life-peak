/**
 * LIFE PACK V2.1 欧美极简画廊风设计 Token（Apple-grade Warm Gallery White + Calm Charcoal）
 * - Light（默认）：温润美术馆白 (#F6F4F0) + 极简纯白浮面 + 1px 细线边界 + 高对比墨黑字
 * - Dark：沉静哑光炭灰 (#0E1015) + 深石板浮面 (#161922) + 温润米白字，零刺眼霓虹
 */

export interface ThemeColors {
  bg: string;
  surface: string;
  surfaceElevated: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  brand: string;
  gold: string;
  accent: string;
  success: string;
  warning: string;
  holoPink: string;
  holoBlue: string;
  holoPurple: string;
  border: string;

  // 兼容语义别名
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
  bg: '#F6F4F0',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  textPrimary: '#18181B',
  textSecondary: '#63605B',
  textMuted: '#979189',
  brand: '#18181B',
  gold: '#B38544',
  accent: '#4F7EA0',
  success: '#4B8B6F',
  warning: '#C17D38',
  holoPink: '#B887A6',
  holoBlue: '#6495B4',
  holoPurple: '#7E74AA',
  border: 'rgba(24, 24, 27, 0.085)',

  surfaceSecondary: '#EFECE6',
  paper: '#F6F4F0',
  paperDark: '#E8E4DC',
  paperWarm: '#FFFFFF',
  ink: '#18181B',
  inkLight: '#3F3D3A',
  inkMuted: '#63605B',
  mutedText: '#63605B',
  subtleText: '#979189',
  moss: '#18181B',
  mossDark: '#09090B',
  mossLight: '#ECE8E0',
  bronze: '#B38544',
  bronzeLight: '#F7EFE2',
  surfaceOpaque: 'rgba(255, 255, 255, 0.92)',
  surfaceTranslucent: 'rgba(255, 255, 255, 0.78)',
  doodle: '#18181B',
  accentGreen: '#4B8B6F',
  holoAccent: '#6495B4',
};

export const nightColors: ThemeColors = {
  bg: '#0E1015',
  surface: '#161922',
  surfaceElevated: '#1E222E',
  textPrimary: '#F4F2EC',
  textSecondary: '#98A0B0',
  textMuted: '#676F80',
  brand: '#F4F2EC',
  gold: '#D2B172',
  accent: '#7EB4D4',
  success: '#63A586',
  warning: '#D29B56',
  holoPink: '#CCA0BE',
  holoBlue: '#7EB4D4',
  holoPurple: '#A49BD4',
  border: 'rgba(244, 242, 236, 0.10)',

  surfaceSecondary: '#1B1F2A',
  paper: '#0E1015',
  paperDark: '#090B0F',
  paperWarm: '#161922',
  ink: '#F4F2EC',
  inkLight: '#D8D5CE',
  inkMuted: '#98A0B0',
  mutedText: '#98A0B0',
  subtleText: '#676F80',
  moss: '#7EB4D4',
  mossDark: '#161922',
  mossLight: '#222736',
  bronze: '#D2B172',
  bronzeLight: '#252119',
  surfaceOpaque: 'rgba(22, 25, 34, 0.90)',
  surfaceTranslucent: 'rgba(22, 25, 34, 0.76)',
  doodle: '#F4F2EC',
  accentGreen: '#63A586',
  holoAccent: '#7EB4D4',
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

export const lightTheme = dayColors;
export const darkTheme = nightColors;
export const colors = dayColors;
export type ColorTheme = typeof dayColors;
