/**
 * LIFE PACK 视觉规范 Token
 * 严格依据《移动端双主题背景与视觉规范实施要求》定义尺寸、间距、圆角与排版规范
 */

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  gridGap: 10,       // 卡片网格间距规范 (10–12 px)
  gridGapLg: 12,
  md: 12,
  base: 16,
  pagePadding: 20,   // 页面左右内边距规范 (20 px)
  lg: 20,
  xl: 24,
  xxl: 32,
  huge: 40,
};

export const radius = {
  xs: 6,
  sm: 10,
  cardSm: 12,        // 卡片圆角规范 (12–18 px)
  cardMd: 16,
  cardLg: 18,
  panelSm: 18,       // 大面板圆角规范 (18–24 px)
  panelMd: 22,
  panelLg: 24,
  pillSm: 16,        // 小型胶囊圆角 (高度 30-34px / 2)
  btnSecondary: 23,  // 次按钮圆角 (高度 46px / 2)
  btnPrimary: 25,    // 主按钮圆角 (高度 50px / 2)
  pill: 9999,
};

export const componentSizes = {
  // 按钮规范
  buttonPrimaryHeight: 50,      // 主按钮高度 50 px，圆角 25 px
  buttonPrimaryRadius: 25,
  buttonSecondaryHeight: 46,    // 次按钮高度 46 px，圆角 23 px
  buttonSecondaryRadius: 23,
  buttonPillHeight: 32,         // 小型胶囊按钮高度 30–34 px
  buttonPillRadius: 16,

  // 图标按钮
  iconButtonVisualSize: 40,     // 视觉尺寸 40–44 px
  iconButtonMinTouchArea: 44,   // 触控区域不得小于 44 × 44 px

  // 面板与边距
  pageHorizontalPadding: 20,    // 页面左右内边距 20 px
  cardGridGap: 10,              // 卡片网格间距 10–12 px
  cardRadius: 16,               // 卡片圆角 12–18 px
  panelRadius: 22,              // 大面板圆角 18–24 px
};

export const typography = {
  // 严格依规范定义的 4 大排版层级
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
  body: {
    fontSize: 14,
    fontWeight: '400' as const,
    lineHeight: 22,
  },
  caption: {
    fontSize: 12,
    fontWeight: '400' as const,
    lineHeight: 18,
  },

  // 辅助别名与常用尺寸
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
