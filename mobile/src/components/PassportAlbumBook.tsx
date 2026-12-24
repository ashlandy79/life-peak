import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  RadialGradient,
  Stop,
  Circle,
  Ellipse,
  Path,
  Rect,
  Line,
  G,
} from 'react-native-svg';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withSpring,
  runOnJS,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import type { SeriesProgressSnapshot } from '../services/contracts';
import type { CardDefinition, UserCardInstance } from '../types/card';
import { getIpProfile } from '../utils/cardDimensions';
import { StaticCardView } from './StaticCardView';
import { MicroSound } from '../services/MicroSoundService';

interface PassportPageModel {
  key: string;
  pageNumber: number;
  seriesSnapshot: SeriesProgressSnapshot;
  isUvDarkPage: boolean;
  pageRole: 'quad' | 'duo_stamp';
  cards: CardDefinition[];
}

interface PassportAlbumBookProps {
  seriesProgress: SeriesProgressSnapshot[];
  cardMap: Map<string, CardDefinition>;
  collectedByCardId: Map<string, UserCardInstance>;
  totalCards: number;
  totalCollected: number;
  onPressCard: (card: CardDefinition) => void;
  onPress3DStamp: (snapshot: SeriesProgressSnapshot) => void;
  onUvModeChange?: (isUvMode: boolean) => void;
}

/**
 * LIFE PACK V3.0 — 《生活护照》实体卡册（对齐图 1 Flighty 封面 + 护照设计.mp4 翻页 + 方案 A）
 * - 合上态：占屏 ~78% 深靛蓝亚麻烫金实体护照封面，点击或左滑做 3D 书脊翻页开启；
 * - 方案 A 内页（每 6 张系列占 2 页，共 8 页）：
 *   · 奇数页：2×2 精致四卡卡槽页；
 *   · 偶数页：上部 1×2 两张卡 + 下部「护照 3D 手办毕业签章区」（集齐点亮直达 360° 3D 手办）；
 * - 纸质反差：日常系列为温润棉纸防伪底纹页，翻入时节限定系列自动切入深靛 UV 全息暗页！
 */
export const PassportAlbumBook: React.FC<PassportAlbumBookProps> = ({
  seriesProgress,
  cardMap,
  collectedByCardId,
  totalCards,
  totalCollected,
  onPressCard,
  onPress3DStamp,
  onUvModeChange,
}) => {
  const { width: winW, height: winH } = useWindowDimensions();
  const safeW = Math.max(320, winW || 390);
  const safeH = Math.max(660, winH || 844);

  const bookW = Math.min(safeW - 32, 372);
  const bookH = Math.min(Math.max(safeH - 184, 480), 596);

  const [isOpen, setIsOpen] = useState(false);
  const [pageIdx, setPageIdx] = useState(0);

  const flipRotateY = useSharedValue(0);
  const pageOpacity = useSharedValue(1);
  const dragX = useSharedValue(0);

  const pages = useMemo<PassportPageModel[]>(() => {
    const out: PassportPageModel[] = [];
    let num = 1;
    for (const snap of seriesProgress) {
      const seriesCards = snap.series.cardIds
        .map((id) => cardMap.get(id))
        .filter((c): c is CardDefinition => Boolean(c));
      const isUv = snap.series.editionType === 'seasonal';
      out.push({
        key: `${snap.series.id}-p1`,
        pageNumber: num++,
        seriesSnapshot: snap,
        isUvDarkPage: isUv,
        pageRole: 'quad',
        cards: seriesCards.slice(0, 4),
      });
      out.push({
        key: `${snap.series.id}-p2`,
        pageNumber: num++,
        seriesSnapshot: snap,
        isUvDarkPage: isUv,
        pageRole: 'duo_stamp',
        cards: seriesCards.slice(4, 6),
      });
    }
    return out;
  }, [seriesProgress, cardMap]);

  const hapticLight = () => {
    MicroSound.tick();
    if (Platform.OS !== 'web') {
      try {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {}
    }
  };

  const animateFlipTransition = (direction: 1 | -1, onMidpoint: () => void) => {
    hapticLight();
    flipRotateY.value = withSequence(
      withTiming(direction * -16, { duration: 150, easing: Easing.out(Easing.quad) }),
      withSpring(0, { damping: 18, stiffness: 200 })
    );
    pageOpacity.value = withSequence(
      withTiming(0.28, { duration: 130 }),
      withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) })
    );
    setTimeout(onMidpoint, 125);
  };

  const handleOpenCover = () => {
    if (pages.length === 0) return;
    animateFlipTransition(1, () => {
      setPageIdx(0);
      setIsOpen(true);
    });
  };

  const handleCloseCover = () => {
    animateFlipTransition(-1, () => {
      setIsOpen(false);
    });
  };

  const goToPage = (target: number) => {
    if (target < 0) {
      handleCloseCover();
      return;
    }
    if (target >= pages.length) return;
    const dir: 1 | -1 = target > pageIdx ? 1 : -1;
    animateFlipTransition(dir, () => {
      setPageIdx(target);
    });
  };

  const handleSwipeCommit = (dx: number) => {
    if (!isOpen) {
      if (dx < -38) handleOpenCover();
      return;
    }
    if (dx < -40) {
      goToPage(pageIdx + 1);
    } else if (dx > 40) {
      goToPage(pageIdx - 1);
    }
  };

  const panGesture = Gesture.Pan()
    .activeOffsetX([-20, 20])
    .failOffsetY([-18, 18])
    .onUpdate((e) => {
      dragX.value = Math.max(-32, Math.min(32, e.translationX * 0.22));
    })
    .onEnd((e) => {
      dragX.value = withSpring(0, { damping: 18, stiffness: 220 });
      runOnJS(handleSwipeCommit)(e.translationX);
    });

  const bookAnimStyle = useAnimatedStyle(() => ({
    opacity: pageOpacity.value,
    transform: [
      { perspective: 1400 },
      { translateX: dragX.value },
      { rotateY: `${flipRotateY.value}deg` },
    ],
  }));

  const currentPage = pages[Math.min(pageIdx, Math.max(0, pages.length - 1))] || null;
  const activeUvMode = Boolean(isOpen && currentPage?.isUvDarkPage);
  React.useEffect(() => {
    onUvModeChange?.(activeUvMode);
  }, [activeUvMode, onUvModeChange]);
  const slotW = Math.floor((bookW - 44) / 2);
  const slotH = Math.min(
    Math.round(slotW * (4 / 3)),
    Math.floor((bookH - 134) / 2)
  );
  const fittedSlotW = Math.round(slotH * (3 / 4));

  return (
    <View style={styles.container}>
      {/* 顶部 Story 风格页码细条（打开护照时显示） */}
      {isOpen && pages.length > 0 && (
        <View style={[styles.storyBarWrap, { width: bookW }]}>
          <View style={styles.storyBarsRow}>
            {pages.map((p, idx) => {
              const active = idx === pageIdx;
              const visited = idx < pageIdx;
              return (
                <TouchableOpacity
                  key={p.key}
                  style={styles.storyBarHit}
                  onPress={() => goToPage(idx)}
                  activeOpacity={0.8}
                >
                  <View
                    style={[
                      styles.storyBarTrack,
                      {
                        backgroundColor: currentPage?.isUvDarkPage
                          ? active
                            ? '#BAE6FD'
                            : visited
                            ? 'rgba(186,230,253,0.45)'
                            : 'rgba(255,255,255,0.16)'
                          : active
                          ? '#18181B'
                          : visited
                          ? 'rgba(24,24,27,0.34)'
                          : 'rgba(24,24,27,0.14)',
                      },
                    ]}
                  />
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.openSubHeader}>
            <Text
              style={[
                styles.openHeaderMeta,
                {
                  color: currentPage?.isUvDarkPage
                    ? 'rgba(224,242,254,0.8)'
                    : 'rgba(24,24,27,0.62)',
                },
              ]}
            >
              {currentPage?.seriesSnapshot.series.code} ·{' '}
              {currentPage?.seriesSnapshot.series.title}
            </Text>
            <TouchableOpacity onPress={handleCloseCover} activeOpacity={0.75}>
              <Text
                style={[
                  styles.closeCoverText,
                  {
                    color: currentPage?.isUvDarkPage ? '#BAE6FD' : '#18181B',
                  },
                ]}
              >
                合上封面
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* 护照实体主体（合上封面 或 翻开内页） */}
      <GestureDetector gesture={panGesture}>
        <Animated.View style={[styles.bookShellWrap, bookAnimStyle]}>
          {!isOpen ? (
            /* === 图 1 同款：深靛蓝烫金实体护照封面（占据 78% 视野） === */
            <TouchableOpacity
              activeOpacity={0.94}
              onPress={handleOpenCover}
              style={[styles.passportCover, { width: bookW, height: bookH }]}
              accessibilityLabel="翻开 LIFE PACK 生活护照"
            >
              {/* 右侧微露叠层书页白边 */}
              <View style={styles.pageThicknessEdge} pointerEvents="none" />
              {/* 左侧压纹书脊折痕 */}
              <View style={styles.coverSpineCrease} pointerEvents="none" />

              {/* 烫金星轨地球与「灵」星芒压纹底图 */}
              <Svg
                width={bookW}
                height={bookH}
                viewBox="0 0 360 540"
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
              >
                <Defs>
                  <SvgLinearGradient id="navyLeather" x1="0%" y1="0%" x2="100%" y2="100%">
                    <Stop offset="0%" stopColor="#1B234A" />
                    <Stop offset="55%" stopColor="#121836" />
                    <Stop offset="100%" stopColor="#0E132B" />
                  </SvgLinearGradient>
                  <RadialGradient id="goldSheen" cx="38%" cy="32%" r="65%">
                    <Stop offset="0%" stopColor="#F5E6C4" stopOpacity="0.10" />
                    <Stop offset="100%" stopColor="#121836" stopOpacity="0" />
                  </RadialGradient>
                </Defs>
                <Rect x="0" y="0" width="360" height="540" fill="url(#navyLeather)" />
                <Rect x="0" y="0" width="360" height="540" fill="url(#goldSheen)" />

                {/* 极淡地理等高线压纹背景 */}
                <Circle
                  cx="180"
                  cy="298"
                  r="142"
                  fill="none"
                  stroke="rgba(215,194,152,0.08)"
                  strokeWidth="1.2"
                />
                <Circle
                  cx="180"
                  cy="298"
                  r="168"
                  fill="none"
                  stroke="rgba(215,194,152,0.05)"
                  strokeWidth="1"
                  strokeDasharray="4 6"
                />

                {/* 居中烫金经纬地球与斜向星轨（致敬图 1 Flighty Passport） */}
                <G stroke="#D4BF92" fill="none" strokeWidth="1.75" opacity="0.92">
                  <Circle cx="180" cy="286" r="76" />
                  <Ellipse cx="180" cy="286" rx="40" ry="76" />
                  <Ellipse cx="180" cy="286" rx="76" ry="30" />
                  <Line x1="180" y1="196" x2="180" y2="376" />
                  <Line x1="90" y1="286" x2="270" y2="286" />
                  {/* 虚线星轨椭圆 */}
                  <Ellipse
                    cx="180"
                    cy="286"
                    rx="98"
                    ry="34"
                    strokeDasharray="6 6"
                    transform="rotate(-32 180 286)"
                  />
                </G>

                {/* 中央「灵」金色四角星芒徽记 */}
                <Path
                  d="M 180 256 L 187.5 278.5 L 210 286 L 187.5 293.5 L 180 316 L 172.5 293.5 L 150 286 L 172.5 278.5 Z"
                  fill="#DFCA9D"
                />

                {/* 底部电子护照标准微标 */}
                <G stroke="#D4BF92" fill="none" strokeWidth="1.5" opacity="0.88">
                  <Rect x="164" y="458" width="32" height="19" rx="2.5" />
                  <Line x1="164" y1="467.5" x2="174" y2="467.5" />
                  <Line x1="186" y1="467.5" x2="196" y2="467.5" />
                  <Circle cx="180" cy="467.5" r="5.5" />
                </G>
              </Svg>

              {/* 烫金封面字标 */}
              <View style={styles.coverTopTypography}>
                <Text style={styles.coverBrandEyebrow}>LIFE PACK</Text>
                <Text style={styles.coverMainTitle}>PASSPORT</Text>
              </View>

              <View style={styles.coverBottomMeta}>
                <Text style={styles.coverYearText}>2026</Text>
                <View style={styles.coverOpenPill}>
                  <Text style={styles.coverOpenPillText}>
                    轻触或左滑翻开 · 已收藏 {totalCollected}/{totalCards}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          ) : currentPage ? (
            /* === 翻开内页：方案 A（奇数页 2×2 四卡 / 偶数页 2 卡 + 3D 手办签章） === */
            <View
              style={[
                styles.openPageSheet,
                {
                  width: bookW,
                  height: bookH,
                  backgroundColor: currentPage.isUvDarkPage ? '#15122C' : '#F8F5EE',
                  borderColor: currentPage.isUvDarkPage
                    ? 'rgba(186, 230, 253, 0.24)'
                    : 'rgba(24, 24, 27, 0.10)',
                },
              ]}
            >
              {/* 左侧书脊真实装订阴影 */}
              <View
                style={[
                  styles.innerSpineShadow,
                  {
                    backgroundColor: currentPage.isUvDarkPage
                      ? 'rgba(0,0,0,0.42)'
                      : 'rgba(24,24,27,0.06)',
                  },
                ]}
                pointerEvents="none"
              />

              {/* 防伪棉纸底纹 / 限定 UV 等高线底纹（呼应 护照设计.mp4 00:04-00:06） */}
              <Svg
                width={bookW}
                height={bookH}
                viewBox="0 0 360 540"
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
              >
                {currentPage.isUvDarkPage ? (
                  <G fill="none" opacity="0.34">
                    <Path
                      d="M -20 90 C 80 40 240 160 380 80"
                      stroke="#7DD3FC"
                      strokeWidth="1.2"
                    />
                    <Path
                      d="M -20 120 C 90 70 230 190 380 110"
                      stroke="#C084FC"
                      strokeWidth="1.2"
                    />
                    <Path
                      d="M -20 420 C 120 350 250 470 380 390"
                      stroke="#F59E0B"
                      strokeWidth="1.2"
                    />
                    <Path
                      d="M -20 448 C 120 378 250 498 380 418"
                      stroke="#7DD3FC"
                      strokeWidth="1"
                    />
                  </G>
                ) : (
                  <G fill="none" stroke="rgba(180,158,124,0.16)" strokeWidth="1">
                    <Circle cx="310" cy="70" r="90" />
                    <Circle cx="310" cy="70" r="64" strokeDasharray="3 5" />
                    <Path d="M 16 490 Q 180 462 344 490" />
                  </G>
                )}
              </Svg>

              {/* 内页抬头 */}
              <View style={styles.pageHeaderRow}>
                <View>
                  <Text
                    style={[
                      styles.pageSeriesCode,
                      {
                        color: currentPage.isUvDarkPage
                          ? '#7DD3FC'
                          : currentPage.seriesSnapshot.series.accentColor,
                      },
                    ]}
                  >
                    {currentPage.seriesSnapshot.series.code} ·{' '}
                    {currentPage.isUvDarkPage ? 'UV SEASONAL' : 'DAILY ARCHIVE'}
                  </Text>
                  <Text
                    style={[
                      styles.pageSeriesTitle,
                      { color: currentPage.isUvDarkPage ? '#FFFFFF' : '#18181B' },
                    ]}
                  >
                    {currentPage.seriesSnapshot.series.title}
                  </Text>
                </View>

                <View
                  style={[
                    styles.pageNumStamp,
                    {
                      borderColor: currentPage.isUvDarkPage
                        ? 'rgba(186,230,253,0.35)'
                        : 'rgba(24,24,27,0.16)',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.pageNumText,
                      { color: currentPage.isUvDarkPage ? '#BAE6FD' : '#57534E' },
                    ]}
                  >
                    P.0{currentPage.pageNumber}
                  </Text>
                </View>
              </View>

              {/* 内页核心排布：方案 A */}
              {currentPage.pageRole === 'quad' ? (
                <View style={styles.quadGrid}>
                  {currentPage.cards.map((card) => {
                    const owned = collectedByCardId.has(card.id);
                    return (
                      <TouchableOpacity
                        key={card.id}
                        style={[
                          styles.cardSleeve,
                          {
                            width: fittedSlotW,
                            height: slotH,
                          },
                        ]}
                        onPress={() => onPressCard(card)}
                        activeOpacity={0.86}
                      >
                        <StaticCardView
                          card={card}
                          width={fittedSlotW}
                          height={slotH}
                          isMysteryPlaceholder={!owned}
                          compact={true}
                        />
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : (
                <View style={styles.duoStampLayout}>
                  <View style={styles.duoTopRow}>
                    {currentPage.cards.map((card) => {
                      const owned = collectedByCardId.has(card.id);
                      return (
                        <TouchableOpacity
                          key={card.id}
                          style={[
                            styles.cardSleeve,
                            { width: fittedSlotW, height: slotH },
                          ]}
                          onPress={() => onPressCard(card)}
                          activeOpacity={0.86}
                        >
                          <StaticCardView
                            card={card}
                            width={fittedSlotW}
                            height={slotH}
                            isMysteryPlaceholder={!owned}
                            compact={true}
                          />
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* 护照毕业签章区（集齐 6 张解锁 3D 潮玩手办） */}
                  {(() => {
                    const snap = currentPage.seriesSnapshot;
                    const ip = getIpProfile(snap.series.featuredIpId);
                    const unlocked = snap.isUnlocked3D;
                    return (
                      <TouchableOpacity
                        style={[
                          styles.visaStampBox,
                          {
                            borderColor: unlocked
                              ? currentPage.isUvDarkPage
                                ? '#7DD3FC'
                                : snap.series.accentColor
                              : currentPage.isUvDarkPage
                              ? 'rgba(255,255,255,0.2)'
                              : 'rgba(24,24,27,0.16)',
                            backgroundColor: unlocked
                              ? currentPage.isUvDarkPage
                                ? 'rgba(125,211,252,0.12)'
                                : `${snap.series.accentColor}12`
                              : currentPage.isUvDarkPage
                              ? 'rgba(255,255,255,0.04)'
                              : 'rgba(24,24,27,0.03)',
                          },
                        ]}
                        onPress={() => onPress3DStamp(snap)}
                        activeOpacity={0.82}
                      >
                        <View style={styles.visaStampLeft}>
                          {ip?.stickerAsset && (
                            <Image
                              source={ip.stickerAsset}
                              style={[
                                styles.visaIpSticker,
                                !unlocked && { opacity: 0.35 },
                              ]}
                              contentFit="contain"
                            />
                          )}
                        </View>
                        <View style={styles.visaStampBody}>
                          <Text
                            style={[
                              styles.visaStampEyebrow,
                              {
                                color: unlocked
                                  ? currentPage.isUvDarkPage
                                    ? '#BAE6FD'
                                    : snap.series.accentColor
                                  : currentPage.isUvDarkPage
                                  ? 'rgba(255,255,255,0.5)'
                                  : '#78716C',
                              },
                            ]}
                          >
                            {unlocked
                              ? '✦ GRADUATION STAMP UNLOCKED'
                              : `VISA STAMP · ${snap.collectedCount} / ${snap.totalCount}`}
                          </Text>
                          <Text
                            style={[
                              styles.visaStampTitle,
                              {
                                color: currentPage.isUvDarkPage
                                  ? '#FFFFFF'
                                  : '#18181B',
                              },
                            ]}
                          >
                            {snap.series.reward3dTitle}
                          </Text>
                          <Text
                            style={[
                              styles.visaStampCta,
                              {
                                color: unlocked
                                  ? currentPage.isUvDarkPage
                                    ? '#7DD3FC'
                                    : snap.series.accentColor
                                  : currentPage.isUvDarkPage
                                  ? 'rgba(255,255,255,0.56)'
                                  : '#78716C',
                              },
                            ]}
                          >
                            {unlocked
                              ? '点击 360° 赏玩 3D 潮玩手办 ›'
                              : `集齐本系列 ${snap.totalCount} 张卡即可点亮 3D 手办 ›`}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })()}
                </View>
              )}

              {/* 护照底部水印 + 轻巧翻页控键 */}
              <View style={styles.pageFooterRow}>
                <TouchableOpacity
                  onPress={() => goToPage(pageIdx - 1)}
                  style={styles.pageNavBtn}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.pageNavText,
                      {
                        color: currentPage.isUvDarkPage
                          ? 'rgba(224,242,254,0.78)'
                          : 'rgba(24,24,27,0.58)',
                      },
                    ]}
                  >
                    ‹ {pageIdx === 0 ? '封面' : '上一页'}
                  </Text>
                </TouchableOpacity>

                <Text
                  style={[
                    styles.pageWatermark,
                    {
                      color: currentPage.isUvDarkPage
                        ? 'rgba(186,230,253,0.28)'
                        : 'rgba(24,24,27,0.16)',
                    },
                  ]}
                >
                  LIFE PACK
                </Text>

                <TouchableOpacity
                  onPress={() => goToPage(pageIdx + 1)}
                  disabled={pageIdx >= pages.length - 1}
                  style={styles.pageNavBtn}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.pageNavText,
                      {
                        color:
                          pageIdx >= pages.length - 1
                            ? 'transparent'
                            : currentPage.isUvDarkPage
                            ? 'rgba(224,242,254,0.78)'
                            : 'rgba(24,24,27,0.58)',
                      },
                    ]}
                  >
                    下一页 ›
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
        </Animated.View>
      </GestureDetector>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  storyBarWrap: {
    gap: 6,
  },
  storyBarsRow: {
    flexDirection: 'row',
    gap: 5,
  },
  storyBarHit: {
    flex: 1,
    paddingVertical: 4,
  },
  storyBarTrack: {
    height: 3,
    borderRadius: 2,
  },
  openSubHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  openHeaderMeta: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  closeCoverText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  bookShellWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  passportCover: {
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
    borderTopRightRadius: 26,
    borderBottomRightRadius: 26,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'space-between',
    paddingVertical: 42,
    paddingHorizontal: 28,
    shadowColor: '#0A0D1C',
    shadowOffset: { width: 8, height: 18 },
    shadowOpacity: 0.34,
    shadowRadius: 30,
    elevation: 16,
  },
  pageThicknessEdge: {
    position: 'absolute',
    right: 0,
    top: 10,
    bottom: 10,
    width: 6,
    backgroundColor: '#EDE8DC',
    borderTopRightRadius: 20,
    borderBottomRightRadius: 20,
    opacity: 0.72,
    zIndex: 4,
  },
  coverSpineCrease: {
    position: 'absolute',
    left: 14,
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: 'rgba(0,0,0,0.28)',
    zIndex: 4,
  },
  coverTopTypography: {
    alignItems: 'center',
    gap: 4,
    zIndex: 5,
  },
  coverBrandEyebrow: {
    color: '#D4BF92',
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 3.4,
    opacity: 0.9,
  },
  coverMainTitle: {
    color: '#DFCA9D',
    fontSize: 38,
    fontWeight: '700',
    letterSpacing: 4.5,
    fontFamily: Platform.OS === 'web' ? 'Georgia, "Times New Roman", serif' : undefined,
  },
  coverBottomMeta: {
    alignItems: 'center',
    gap: 28,
    zIndex: 5,
  },
  coverYearText: {
    color: '#DFCA9D',
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 2.2,
    marginBottom: 14,
  },
  coverOpenPill: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(212, 191, 146, 0.32)',
  },
  coverOpenPillText: {
    color: '#F5E6C4',
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  openPageSheet: {
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
    borderTopRightRadius: 24,
    borderBottomRightRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    justifyContent: 'space-between',
    shadowColor: '#0E1018',
    shadowOffset: { width: 4, height: 14 },
    shadowOpacity: 0.16,
    shadowRadius: 26,
    elevation: 12,
  },
  innerSpineShadow: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 14,
  },
  pageHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 6,
  },
  pageSeriesCode: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  pageSeriesTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    marginTop: 1,
  },
  pageNumStamp: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  pageNumText: {
    fontSize: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  quadGrid: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
    alignContent: 'space-evenly',
    paddingVertical: 4,
  },
  duoStampLayout: {
    flex: 1,
    justifyContent: 'space-evenly',
    gap: 12,
    paddingVertical: 4,
  },
  duoTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  cardSleeve: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  visaStampBox: {
    marginHorizontal: 6,
    borderRadius: 18,
    borderWidth: 1.4,
    borderStyle: 'dashed',
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  visaStampLeft: {
    width: 66,
    height: 66,
    alignItems: 'center',
    justifyContent: 'center',
  },
  visaIpSticker: {
    width: 62,
    height: 62,
  },
  visaStampBody: {
    flex: 1,
    gap: 3,
  },
  visaStampEyebrow: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  visaStampTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  visaStampCta: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 2,
  },
  pageFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  pageNavBtn: {
    paddingVertical: 4,
    paddingHorizontal: 4,
    minWidth: 56,
  },
  pageNavText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  pageWatermark: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 4.5,
  },
});
