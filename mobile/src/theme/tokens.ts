/**
 * LIFE PACK V1.0 统一设计系统 Token（间距 / 圆角 / 排版 / 层级阴影 / 动效节奏 / 安全区）
 */

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  gridGap: 10,
  gridGapLg: 12,
  md: 12,
  base: 16,
  pagePadding: 20,
  lg: 20,
  xl: 24,
  xxl: 32,
  huge: 40,
};

export const radius = {
  xs: 6,
  sm: 10,
  cardSm: 12,
  cardMd: 16,
  cardLg: 18,
  panelSm: 18,
  panelMd: 22,
  panelLg: 24,
  sheet: 28,
  pillSm: 16,
  btnSecondary: 23,
  btnPrimary: 25,
  pill: 9999,
};

export const componentSizes = {
  // 按钮规范（全部保证 >= 44pt 触控安全高度）
  buttonPrimaryHeight: 50,
  buttonPrimaryRadius: 25,
  buttonSecondaryHeight: 46,
  buttonSecondaryRadius: 23,
  buttonPillHeight: 34,
  buttonPillRadius: 17,

  // 触控目标下限
  minTouchTarget: 44,
  iconButtonVisualSize: 40,
  iconButtonMinTouchArea: 44,

  // 页面与容器
  pageHorizontalPadding: 20,
  pageMaxWidth: 460,
  desktopMaxWidth: 1120,
  cardGridGap: 10,
  cardRadius: 16,
  panelRadius: 22,

  // 底部安全导航高度
  tabBarHeight: 62,
  tabBarBottomClearance: 108,
};

export const elevation = {
  none: {
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  low: {
    shadowColor: '#1F1B18',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  card: {
    shadowColor: '#1F1B18',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.09,
    shadowRadius: 14,
    elevation: 4,
  },
  overlay: {
    shadowColor: '#0E121C',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.22,
    shadowRadius: 24,
    elevation: 12,
  },
};

export const motion = {
  durationFast: 150,
  durationStandard: 260,
  durationFlip: 420,
  durationSheet: 550,
  durationCastLight: 720,
  reducedDuration: 80,
};

export const typography = {
  display: {
    fontSize: 28,
    fontWeight: '800' as const,
    lineHeight: 36,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '700' as const,
    lineHeight: 32,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600' as const,
    lineHeight: 26,
  },
  title: {
    fontSize: 16,
    fontWeight: '700' as const,
    lineHeight: 24,
  },
  body: {
    fontSize: 14,
    fontWeight: '400' as const,
    lineHeight: 22,
  },
  label: {
    fontSize: 13,
    fontWeight: '600' as const,
    lineHeight: 18,
  },
  caption: {
    fontSize: 12,
    fontWeight: '400' as const,
    lineHeight: 18,
  },

  sizes: {
    hero: 28,
    title1: 24,
    title2: 18,
    title3: 16,
    body: 14,
    caption: 12,
    tiny: 10,
  },
  weights: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    black: '900' as const,
  },
  lineHeights: {
    pageTitle: 32,
    sectionTitle: 26,
    body: 22,
    caption: 18,
  },
};
