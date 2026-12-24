import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Platform,
  useWindowDimensions,
  Image as RNImage,
  ScrollView,
} from 'react-native';
import { Image } from 'expo-image';
import Svg, { Path, Circle } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { V2_CURATED_CARDS } from '../data/curatedCatalog';
import { EVENT_MATERIAL_STYLES, type CardDefinition } from '../types/card';

interface AppleInvitesSplashProps {
  visible: boolean;
  onDismiss: () => void;
}

interface SplashSlideItem {
  card: CardDefinition;
  imageUri: string;
  outerBg: string;
  badgeType: 'seasonal' | 'daily';
  badgeText: string;
  metaLine1: string;
  metaLine2: string;
  titleTone: 'serif' | 'rounded' | 'clean' | 'wide';
  avatarColors: string[];
}

const SLIDE_OUTER_BGS = [
  '#1C2232',
  '#252019',
  '#1E2420',
  '#261E24',
  '#1B2528',
  '#282118',
  '#1B1D2E',
  '#21251B',
];

const SLIDE_TITLE_TONES: Array<'serif' | 'rounded' | 'clean' | 'wide'> = [
  'rounded',
  'clean',
  'serif',
  'rounded',
  'serif',
  'clean',
  'wide',
  'serif',
];

const AVATAR_PALETTES = [
  ['#F4C77B', '#E8A28C', '#8EA88F', '#4EA7F4', '#28262B'],
  ['#C8B8F0', '#D98EE6', '#9CF0A6', '#746C64'],
  ['#95C488', '#EC62B8', '#E8A2B2', '#F2E0A8', '#C89A78'],
  ['#E0B8D8', '#84E4EE', '#D6CEC6', '#E8DCC8'],
  ['#84B4E8', '#F29BC0', '#B4A2E6', '#F2C862', '#8AD8CE'],
  ['#F2D0A8', '#92CAD8', '#F6D138', '#D6A288'],
  ['#84B4D8', '#D69C4C', '#5A44E8', '#F2A4C0', '#9E96B8'],
  ['#C8B8A4', '#6CD2F4', '#F6BA24', '#D8ECD8'],
];

function resolveImageUri(source: any): string {
  if (!source) return '';
  if (typeof source === 'string') return source;
  if (typeof source === 'object' && source.uri) return String(source.uri);
  try {
    const resolved = RNImage.resolveAssetSource(source);
    return resolved?.uri || '';
  } catch {
    return '';
  }
}

function wrapSigned(val: number, period: number): number {
  let m = ((val % period) + period) % period;
  if (m > period * 0.5) m -= period;
  return m;
}

/**
 * 1:1 复刻素材库/开屏页（Apple Invites Onboarding Splash）：
 * - 使用 LIFE PACK 现有 24 张精选分层卡的真实卡面原画（横跨 4 大系列）；
 * - 双缓冲高斯模糊自适应背景随中央聚焦卡实时柔和交叉渐变；
 * - 无缝循环惯性滑动轮播（支持拖拽惯性甩动、滚轮、自动轻柔滑行）；
 * - 底部经典 Welcome to / LIFE PACK 欢迎排版 + 一键启程胶囊。
 */
export const AppleInvitesSplash: React.FC<AppleInvitesSplashProps> = ({
  visible,
  onDismiss,
}) => {
  const insets = useSafeAreaInsets();
  const { width: winW, height: winH } = useWindowDimensions();
  const safeW = Math.max(320, winW || 390);
  const safeH = Math.max(640, winH || 844);

  const slides = useMemo<SplashSlideItem[]>(() => {
    // 精选 8 张覆盖蓝莓、云梦、蘑乐、水滴四大系列的现有真实卡图
    const pickedIds = [
      'card-lp-0288',
      'card-lp-0106',
      'card-lp-0105',
      'card-lp-0102',
      'card-lp-0234',
      'card-lp-0107',
      'card-lp-0104',
      'card-lp-0114',
    ];
    const picked = pickedIds
      .map((id) => V2_CURATED_CARDS.find((c) => c.id === id))
      .filter((c): c is CardDefinition => Boolean(c));
    const list = picked.length >= 6 ? picked : V2_CURATED_CARDS.slice(0, 8);

    return list.map((card, idx) => {
      const cat = EVENT_MATERIAL_STYLES[card.eventCategory] || EVENT_MATERIAL_STYLES.self;
      const isSeasonal = card.editionType === 'seasonal';
      return {
        card,
        imageUri: resolveImageUri(card.previewImage || card.backgroundImage),
        outerBg: SLIDE_OUTER_BGS[idx % SLIDE_OUTER_BGS.length],
        badgeType: isSeasonal ? 'seasonal' : 'daily',
        badgeText: isSeasonal ? card.seasonalLabel || '时节限定' : cat.label,
        metaLine1: `${card.seriesName} · ${card.cardCode}`,
        metaLine2: card.subtitle || '做好今日这一件小事',
        titleTone: SLIDE_TITLE_TONES[idx % SLIDE_TITLE_TONES.length],
        avatarColors: AVATAR_PALETTES[idx % AVATAR_PALETTES.length],
      };
    });
  }, []);

  const [mounted, setMounted] = useState(visible);
  const [activeIndex, setActiveIndex] = useState(0);
  const [layerASrc, setLayerASrc] = useState(() => slides[0]?.imageUri || '');
  const [layerBSrc, setLayerBSrc] = useState(() => slides[1]?.imageUri || '');
  const [showLayerA, setShowLayerA] = useState(true);
  const activeIdxRef = useRef(0);
  const useLayerARef = useRef(true);

  const rootOpacity = useSharedValue(visible ? 1 : 0);
  const rootScale = useSharedValue(visible ? 1 : 1.04);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      rootOpacity.value = withTiming(1, {
        duration: 320,
        easing: Easing.out(Easing.cubic),
      });
      rootScale.value = withTiming(1, {
        duration: 380,
        easing: Easing.out(Easing.cubic),
      });
    } else {
      rootOpacity.value = withTiming(0, {
        duration: 340,
        easing: Easing.inOut(Easing.cubic),
      });
      rootScale.value = withTiming(1.03, {
        duration: 340,
        easing: Easing.inOut(Easing.cubic),
      });
      const timer = setTimeout(() => setMounted(false), 360);
      return () => clearTimeout(timer);
    }
  }, [visible, rootOpacity, rootScale]);

  const syncAmbient = (idx: number) => {
    if (idx === activeIdxRef.current || !slides[idx]) return;
    activeIdxRef.current = idx;
    setActiveIndex(idx);
    const nextUri = slides[idx].imageUri;
    if (useLayerARef.current) {
      setLayerBSrc(nextUri);
      setShowLayerA(false);
    } else {
      setLayerASrc(nextUri);
      setShowLayerA(true);
    }
    useLayerARef.current = !useLayerARef.current;
  };

  // Web 端 1:1 Apple Invites 无缝惯性滑行传送带引擎
  const viewportDomRef = useRef<any>(null);
  const cardDomRefs = useRef<Array<any>>([]);
  const cardW = Math.min(Math.round(safeW * 0.655), 278);
  const cardH = Math.min(Math.round(cardW * (628 / 358)), Math.round(safeH * 0.56));
  const cardGap = Math.round(safeW * 0.048);

  useEffect(() => {
    if (Platform.OS !== 'web' || !mounted || !visible) return;
    const viewportEl = viewportDomRef.current as HTMLElement | null;
    if (!viewportEl) return;

    let scrollPos = 0;
    let velocity = 0;
    let isDragging = false;
    let lastPointerX = 0;
    let lastPointerTime = 0;
    let lastInteractionTime = -9999;
    let lastFrameTime = performance.now();
    let rafId = 0;

    const getMetrics = () => {
      const vw = viewportEl.clientWidth || safeW;
      const cw = Math.min(vw * 0.655, 278);
      const gap = vw * 0.048;
      const step = cw + gap;
      const totalW = step * slides.length;
      return { vw, cw, step, totalW };
    };

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;
      const { vw, cw, step, totalW } = getMetrics();

      if (!isDragging) {
        if (Math.abs(velocity) > 0.4) {
          scrollPos += velocity * dt;
          velocity *= Math.pow(0.08, dt);
        } else {
          velocity = 0;
          if (now - lastInteractionTime > 1400) {
            scrollPos += step * 0.145 * dt;
          }
        }
      }

      let closestIdx = 0;
      let closestDist = Infinity;

      for (let idx = 0; idx < slides.length; idx++) {
        const el = cardDomRefs.current[idx] as HTMLElement | null;
        if (!el) continue;
        const rawOffset = idx * step - scrollPos;
        const dx = wrapSigned(rawOffset, totalW);
        const distNorm = Math.abs(dx) / step;

        if (Math.abs(dx) < closestDist) {
          closestDist = Math.abs(dx);
          closestIdx = idx;
        }

        const leftPx = vw * 0.5 - cw * 0.5 + dx;
        const scale = Math.max(0.955, 1 - Math.min(1, distNorm) * 0.025);
        const vis = Math.abs(dx) < vw * 1.15;

        el.style.visibility = vis ? 'visible' : 'hidden';
        if (vis) {
          el.style.transform = `translate3d(${leftPx.toFixed(2)}px, 0px, 0px) scale(${scale.toFixed(4)})`;
        }
      }

      syncAmbient(closestIdx);
      rafId = requestAnimationFrame(renderFrame);
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      velocity = 0;
      lastPointerX = e.clientX;
      lastPointerTime = performance.now();
      lastInteractionTime = lastPointerTime;
      try {
        viewportEl.setPointerCapture(e.pointerId);
      } catch {}
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const now = performance.now();
      const dx = e.clientX - lastPointerX;
      const dt = Math.max(0.008, (now - lastPointerTime) / 1000);
      scrollPos -= dx;
      velocity = velocity * 0.35 + (-dx / dt) * 0.65;
      lastPointerX = e.clientX;
      lastPointerTime = now;
      lastInteractionTime = now;
    };

    const endDrag = () => {
      if (!isDragging) return;
      isDragging = false;
      lastInteractionTime = performance.now();
      velocity = Math.max(-2800, Math.min(2800, velocity));
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      scrollPos += delta * 0.85;
      velocity = delta * 5;
      lastInteractionTime = performance.now();
    };

    viewportEl.addEventListener('pointerdown', onPointerDown);
    viewportEl.addEventListener('pointermove', onPointerMove);
    viewportEl.addEventListener('pointerup', endDrag);
    viewportEl.addEventListener('pointercancel', endDrag);
    viewportEl.addEventListener('wheel', onWheel, { passive: false });

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      viewportEl.removeEventListener('pointerdown', onPointerDown);
      viewportEl.removeEventListener('pointermove', onPointerMove);
      viewportEl.removeEventListener('pointerup', endDrag);
      viewportEl.removeEventListener('pointercancel', endDrag);
      viewportEl.removeEventListener('wheel', onWheel);
    };
  }, [mounted, visible, safeW, slides]);

  const rootAnimStyle = useAnimatedStyle(() => ({
    opacity: rootOpacity.value,
    transform: [{ scale: rootScale.value }],
  }));

  if (!mounted) return null;

  const currentSlide = slides[activeIndex] || slides[0];

  const renderCardInner = (item: SplashSlideItem) => (
    <>
      <Image
        source={item.card.previewImage || item.card.backgroundImage}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
      />
      {/* 顶部微暗渐变 + 底部柔和深幕，确保文字高级可读 */}
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          Platform.OS === 'web'
            ? ({
                background:
                  'linear-gradient(180deg, rgba(0,0,0,0.12) 0%, rgba(0,0,0,0) 28%, rgba(0,0,0,0.06) 54%, rgba(0,0,0,0.58) 100%)',
              } as any)
            : { backgroundColor: 'rgba(12, 14, 22, 0.24)' },
        ]}
      />

      {/* 左上角 Apple Invites 毛玻璃状态胶囊 */}
      <View style={styles.statusPill}>
        {item.badgeType === 'seasonal' ? (
          <Svg width={12} height={10} viewBox="0 0 20 16">
            <Path
              d="M2.2 13.4L1 5.2l4.8 3.2L10 2.4l4.2 6L19 5.2l-1.2 8.2H2.2z"
              fill="#FFFFFF"
            />
          </Svg>
        ) : (
          <View style={styles.statusCheckDot}>
            <Svg width={8} height={8} viewBox="0 0 12 12">
              <Path
                d="M2.3 6.3L4.8 8.8L9.7 3.5"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </Svg>
          </View>
        )}
        <Text style={styles.statusPillText}>{item.badgeText}</Text>
      </View>

      {/* 底部重叠加徽气泡 + 精致多字体标题 + 元信息 */}
      <View style={styles.cardFooter} pointerEvents="none">
        <View style={styles.avatarRow}>
          {item.avatarColors.map((bg, i) => {
            const isCenter = i === Math.floor(item.avatarColors.length / 2);
            return (
              <View
                key={i}
                style={[
                  styles.avatarBubble,
                  {
                    backgroundColor: bg,
                    width: isCenter ? 28 : 21,
                    height: isCenter ? 28 : 21,
                    marginLeft: i === 0 ? 0 : -6,
                    zIndex: isCenter ? 4 : 2,
                  },
                ]}
              >
                <Svg width="100%" height="100%" viewBox="0 0 24 24">
                  <Circle cx="12" cy="9.5" r="3.8" fill="rgba(255,255,255,0.86)" />
                  <Path
                    d="M5.5 21 C6.5 15.8 17.5 15.8 18.5 21"
                    fill="rgba(255,255,255,0.72)"
                  />
                </Svg>
              </View>
            );
          })}
        </View>

        <Text
          style={[
            styles.cardTitle,
            item.titleTone === 'serif' && styles.cardTitleSerif,
            item.titleTone === 'wide' && styles.cardTitleWide,
          ]}
          numberOfLines={2}
        >
          {item.card.title}
        </Text>
        <Text style={styles.cardMeta} numberOfLines={1}>
          {item.metaLine1}
        </Text>
        <Text style={styles.cardMeta} numberOfLines={1}>
          {item.metaLine2}
        </Text>
      </View>
    </>
  );

  return (
    <Animated.View
      style={[
        styles.overlayRoot,
        { backgroundColor: currentSlide?.outerBg || '#1B1916' },
        rootAnimStyle,
      ]}
      pointerEvents={visible ? 'auto' : 'none'}
    >
      {/* 双缓冲自适应高斯模糊原画背景（实时随轮播中央卡跨色过渡） */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {layerASrc ? (
          <View
            style={[
              styles.ambientLayer,
              { opacity: showLayerA ? 1 : 0 },
              Platform.OS === 'web'
                ? ({
                    backgroundImage: `url("${layerASrc}")`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    filter: 'blur(54px) saturate(1.42) brightness(0.68)',
                    transition: 'opacity 650ms cubic-bezier(0.22, 1, 0.36, 1)',
                  } as any)
                : null,
            ]}
          >
            {Platform.OS !== 'web' && (
              <Image
                source={{ uri: layerASrc }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                blurRadius={46}
              />
            )}
          </View>
        ) : null}

        {layerBSrc ? (
          <View
            style={[
              styles.ambientLayer,
              { opacity: showLayerA ? 0 : 1 },
              Platform.OS === 'web'
                ? ({
                    backgroundImage: `url("${layerBSrc}")`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    filter: 'blur(54px) saturate(1.42) brightness(0.68)',
                    transition: 'opacity 650ms cubic-bezier(0.22, 1, 0.36, 1)',
                  } as any)
                : null,
            ]}
          >
            {Platform.OS !== 'web' && (
              <Image
                source={{ uri: layerBSrc }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                blurRadius={46}
              />
            )}
          </View>
        ) : null}

        <View
          style={[
            StyleSheet.absoluteFill,
            Platform.OS === 'web'
              ? ({
                  background:
                    'linear-gradient(180deg, rgba(22,20,18,0.18) 0%, rgba(22,20,18,0.08) 46%, rgba(16,15,14,0.46) 74%, rgba(12,11,11,0.68) 100%)',
                } as any)
              : { backgroundColor: 'rgba(16, 15, 14, 0.36)' },
          ]}
        />
      </View>

      {/* 上部 64%：Apple Invites 无限循环横向卡片流 */}
      <View
        style={[
          styles.carouselZone,
          { paddingTop: Math.max(insets.top, 20) + 14, height: Math.round(safeH * 0.64) },
        ]}
      >
        {Platform.OS === 'web' ? (
          <View
            ref={viewportDomRef}
            style={[
              styles.webCarouselViewport,
              { height: cardH + 16, cursor: 'grab' } as any,
            ]}
          >
            {slides.map((item, idx) => (
              <View
                key={item.card.id}
                ref={(node) => {
                  cardDomRefs.current[idx] = node;
                }}
                style={[
                  styles.inviteCardWeb,
                  {
                    width: cardW,
                    height: cardH,
                    borderRadius: Math.round(cardW * 0.11),
                  },
                ]}
              >
                {renderCardInner(item)}
              </View>
            ))}
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={cardW + cardGap}
            decelerationRate="fast"
            contentContainerStyle={{
              paddingHorizontal: Math.max(20, (safeW - cardW) / 2),
              gap: cardGap,
            }}
            onMomentumScrollEnd={(e) => {
              const idx = Math.round(
                e.nativeEvent.contentOffset.x / (cardW + cardGap)
              );
              const clamped = Math.max(0, Math.min(slides.length - 1, idx));
              syncAmbient(clamped);
            }}
          >
            {slides.map((item) => (
              <View
                key={item.card.id}
                style={[
                  styles.inviteCardNative,
                  {
                    width: cardW,
                    height: cardH,
                    borderRadius: Math.round(cardW * 0.11),
                  },
                ]}
              >
                {renderCardInner(item)}
              </View>
            ))}
          </ScrollView>
        )}
      </View>

      {/* 底部 Welcome Typography Block（1:1 对齐 Apple Invites 开屏构图） */}
      <View
        style={[
          styles.welcomeBlock,
          { paddingBottom: Math.max(insets.bottom, 22) + 12 },
        ]}
      >
        <Text style={styles.welcomeEyebrow}>Welcome to</Text>
        <Text style={styles.welcomeTitle}>LIFE PACK</Text>
        <Text style={styles.welcomeDesc}>
          每天只拆一包温柔的生活盲盒，收集真实活过的印记。{'\n'}
          无打卡焦虑，完成一件事就很好。
        </Text>

        <Pressable
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel="进入 LIFE PACK"
          style={({ pressed }) => [
            styles.enterBtn,
            Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
            pressed && { opacity: 0.86, transform: [{ scale: 0.97 }] },
          ]}
        >
          <Text style={styles.enterBtnText}>开启今日一包</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlayRoot: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9000,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  ambientLayer: {
    position: 'absolute',
    top: -60,
    left: -60,
    right: -60,
    bottom: -60,
  },
  carouselZone: {
    width: '100%',
    justifyContent: 'center',
    zIndex: 5,
  },
  webCarouselViewport: {
    position: 'relative',
    width: '100%',
    overflow: 'hidden',
  },
  inviteCardWeb: {
    position: 'absolute',
    top: 6,
    left: 0,
    overflow: 'hidden',
    backgroundColor: '#24211E',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.42,
    shadowRadius: 34,
    elevation: 16,
  },
  inviteCardNative: {
    overflow: 'hidden',
    backgroundColor: '#24211E',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.36,
    shadowRadius: 28,
    elevation: 14,
  },
  statusPill: {
    position: 'absolute',
    top: 14,
    left: 14,
    zIndex: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 28,
    paddingHorizontal: 11,
    borderRadius: 999,
    backgroundColor: 'rgba(48, 46, 44, 0.54)',
    borderWidth: 0.75,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  statusCheckDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#34C759',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPillText: {
    color: 'rgba(255, 255, 255, 0.96)',
    fontSize: 12,
    fontWeight: '600',
  },
  cardFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingBottom: 20,
    alignItems: 'center',
    zIndex: 4,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  avatarBubble: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.36)',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: '800',
    lineHeight: 27,
    textAlign: 'center',
    letterSpacing: -0.4,
    marginBottom: 6,
    textShadowColor: 'rgba(0, 0, 0, 0.28)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 10,
  },
  cardTitleSerif: {
    fontFamily: Platform.select({
      ios: 'Georgia',
      android: 'serif',
      default: 'Georgia, "Songti SC", serif',
    }),
    fontWeight: '700',
  },
  cardTitleWide: {
    letterSpacing: 1.1,
  },
  cardMeta: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: 11.5,
    lineHeight: 16,
    textAlign: 'center',
  },
  welcomeBlock: {
    zIndex: 6,
    alignItems: 'center',
    paddingHorizontal: 28,
    paddingTop: 6,
  },
  welcomeEyebrow: {
    fontSize: 16,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.70)',
    letterSpacing: -0.2,
    marginBottom: 2,
  },
  welcomeTitle: {
    fontSize: 38,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -1.1,
    lineHeight: 42,
    marginBottom: 10,
  },
  welcomeDesc: {
    fontSize: 14,
    lineHeight: 21,
    color: 'rgba(255, 255, 255, 0.68)',
    textAlign: 'center',
    marginBottom: 20,
  },
  enterBtn: {
    height: 48,
    paddingHorizontal: 34,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.26,
    shadowRadius: 20,
    elevation: 10,
  },
  enterBtnText: {
    color: '#18181B',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
});
