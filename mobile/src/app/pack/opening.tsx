import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Platform,
  useWindowDimensions,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { DrawService, DrawResult } from '../../services/DrawService';
import { CollectionRepository } from '../../services/CollectionRepository';
import { SettingsRepository } from '../../services/SettingsRepository';
import { DAILY_PACK_ID } from '../../data/mockPacks';
import {
  EVENT_MATERIAL_STYLES,
  SEASONAL_MATERIAL_STYLE,
} from '../../types/card';
import {
  getLingMoodSpec,
  type LingMoodId,
  type MoodIntensityLevel,
} from '../../types/mood';
import { TcgHoloCard, TcgHoloCardRef } from '../../components/TcgHoloCard';
import {
  HoloPackTearStage,
  type HoloPackTearStageRef,
} from '../../components/HoloPackTearStage';
import { NebulaCardBackdrop } from '../../components/NebulaCardBackdrop';
import { useMotionAndRender } from '../../hooks/useMotionAndRender';
import { MicroSound } from '../../services/MicroSoundService';
import Svg, { Path } from 'react-native-svg';
import { LAUREL_BRANCH_PATHS } from '../../utils/mindstoneVectors';

type PackStage = 'LOADING' | 'SEALED' | 'CARD_BACK' | 'REVEALED';

/**
 * LIFE PACK V3.0 — 巨幅实体卡包撕裂 × 卡片原画高斯模糊星云揭晓舞台（对齐图 1/2 & 网站设计.mp4）：
 * - 拆包前：卡包占据屏幕主体视野，由首页「灵」的心情调频决定盲盒池；
 * - 拆出瞬间：日常卡呈现柔和白色星云旋转 + 原画高斯模糊，时节限定卡自动切入专属深邃极光星云 + 冷箔暗釉卡身；
 * - 揭晓后：去掉笨重白底卡片框，文案与半透明磨砂胶囊如 mymind 一般轻盈浮于星云氛围之上。
 */
export default function PackOpeningScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: winWidth, height: winHeight } = useWindowDimensions();
  const { reduceMotion } = useMotionAndRender();
  const params = useLocalSearchParams<{ mood?: string; intensity?: string }>();

  const safeW = Math.max(320, winWidth || 390);
  const safeH = Math.max(640, winHeight || 844);

  // 让卡包与揭晓大卡占据屏幕核心视觉空间，同时严格避免 Web iframe/canvas 遮挡底部操作胶囊
  const maxPackH = Math.min(Math.round(safeH * 0.46), 410);
  const packWidth = Math.min(Math.round(safeW * 0.68), Math.round(maxPackH * 0.6115), 268);
  const packHeight = Math.round(packWidth / 0.6115);
  const maxCardH = Math.min(Math.round(safeH * 0.43), 372);
  const cardWidth = Math.min(Math.round(safeW * 0.72), Math.round(maxCardH * 0.75), 278);
  const cardHeight = Math.round(cardWidth * (4 / 3));

  const [stage, setStage] = useState<PackStage>('LOADING');
  const [tearProgress, setTearProgress] = useState<number>(0);
  const [alreadyDrawn, setAlreadyDrawn] = useState<boolean>(false);
  const [isFlipping, setIsFlipping] = useState<boolean>(false);
  const [showGlint, setShowGlint] = useState<boolean>(false);
  const [skipFlipImmediate, setSkipFlipImmediate] = useState<boolean>(false);

  const [drawResult, setDrawResult] = useState<DrawResult | null>(null);
  const drawResultRef = useRef<DrawResult | null>(null);
  const hasCommittedRef = useRef<boolean>(false);
  const hasTornRef = useRef<boolean>(false);

  const lastReportedProgressRef = useRef<number>(0);
  const packStageRef = useRef<HoloPackTearStageRef | null>(null);
  const tcgCardRef = useRef<TcgHoloCardRef | null>(null);
  const flipStartedRef = useRef<boolean>(false);
  const flipFinishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [hapticsEnabled, setHapticsEnabled] = useState(true);

  const cardOpacity = useSharedValue(0);
  const cardScale = useSharedValue(0.94);
  const controlsOpacity = useSharedValue(0);
  const controlsTranslateY = useSharedValue(16);
  const glintTranslateX = useSharedValue(-cardWidth * 1.4);

  const activeMoodSpec = getLingMoodSpec(params.mood);

  const triggerHaptic = useCallback(
    async (style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
      if (Platform.OS === 'web' || !hapticsEnabled) return;
      try {
        await Haptics.impactAsync(style);
      } catch {
        // ignore
      }
    },
    [hapticsEnabled]
  );

  useEffect(() => {
    let mounted = true;
    SettingsRepository.getSettings().then((s) => {
      if (mounted) {
        setSoundEnabled(s.soundEnabled);
        setHapticsEnabled(s.hapticsEnabled);
      }
    });
    const unsubscribeSettings = SettingsRepository.subscribe((s) => {
      if (mounted) {
        setSoundEnabled(s.soundEnabled);
        setHapticsEnabled(s.hapticsEnabled);
      }
    });

    async function initDailyPack() {
      try {
        const moodId = params.mood as LingMoodId | undefined;
        const parsedInt =
          params.intensity !== undefined ? Number(params.intensity) : undefined;
        const intensity =
          parsedInt === 0 || parsedInt === 1 || parsedInt === 2
            ? (parsedInt as MoodIntensityLevel)
            : undefined;

        const res = await DrawService.drawDailyCard(DAILY_PACK_ID, {
          moodId,
          intensity,
        });
        if (!mounted) return;
        drawResultRef.current = res;
        setDrawResult(res);

        if (res.alreadyDrawnToday) {
          hasCommittedRef.current = true;
          hasTornRef.current = true;
          setAlreadyDrawn(true);
          setSkipFlipImmediate(true);
          cardOpacity.value = 1;
          cardScale.value = 1;
          controlsOpacity.value = 1;
          controlsTranslateY.value = 0;
          setStage('REVEALED');
        } else {
          hasCommittedRef.current = false;
          hasTornRef.current = false;
          setAlreadyDrawn(false);
          setStage('SEALED');
        }
      } catch {
        if (mounted) router.replace('/(tabs)');
      }
    }

    void initDailyPack();

    return () => {
      mounted = false;
      unsubscribeSettings();
      if (flipFinishTimerRef.current) clearTimeout(flipFinishTimerRef.current);
    };
  }, [router, params.mood, params.intensity]);

  const handleTearProgress = useCallback((p: number) => {
    const rounded = Math.round(p * 10) / 10;
    if (rounded !== lastReportedProgressRef.current || p === 1 || p === 0) {
      lastReportedProgressRef.current = rounded;
      setTearProgress(p);
    }
  }, []);

  const ensureCurrentDrawCommitted = useCallback(async () => {
    const target = drawResultRef.current;
    if (!target) return null;
    if (!hasCommittedRef.current) {
      hasCommittedRef.current = true;
      await DrawService.commitDraw(
        target.pack.id,
        {
          ...target.instance,
          status: target.instance.status || 'SEALED',
        },
        target.idempotencyKey
      );
    }
    return target.instance;
  }, []);

  const runGlintSweep = useCallback(() => {
    if (reduceMotion) return;
    setShowGlint(true);
    glintTranslateX.value = -cardWidth * 1.4;
    glintTranslateX.value = withTiming(cardWidth * 1.4, {
      duration: 580,
      easing: Easing.out(Easing.cubic),
    });
    setTimeout(() => setShowGlint(false), 620);
  }, [cardWidth, glintTranslateX, reduceMotion]);

  const handleSafeBack = useCallback(() => {
    void triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
    try {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(tabs)');
      }
    } catch {
      router.replace('/(tabs)');
    }
  }, [router, triggerHaptic]);

  const handleAcceptTodayTask = useCallback(async () => {
    void triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    let targetInstanceId = drawResultRef.current?.instance?.instanceId;
    try {
      const inst = await ensureCurrentDrawCommitted();
      if (inst) {
        targetInstanceId = inst.instanceId;
        if (!alreadyDrawn && inst.status === 'SEALED') {
          await CollectionRepository.acceptTask(inst.instanceId);
        }
      }
    } catch (e) {
      console.warn('[PackOpening] acceptTask warning:', e);
    }
    if (targetInstanceId) {
      router.replace(`/card/${targetInstanceId}` as any);
    } else {
      router.replace('/(tabs)');
    }
  }, [alreadyDrawn, ensureCurrentDrawCommitted, router, triggerHaptic]);

  const handleKeepForLater = useCallback(async () => {
    void triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
    try {
      await ensureCurrentDrawCommitted();
    } catch (e) {
      console.warn('[PackOpening] keepForLater warning:', e);
    }
    router.replace('/(tabs)');
  }, [ensureCurrentDrawCommitted, router, triggerHaptic]);

  const handleSkipOpeningAnimation = useCallback(() => {
    if (stage === 'REVEALED' || stage === 'LOADING') return;
    if (flipFinishTimerRef.current) {
      clearTimeout(flipFinishTimerRef.current);
      flipFinishTimerRef.current = null;
    }
    hasTornRef.current = true;
    flipStartedRef.current = true;
    setIsFlipping(false);
    setTearProgress(1);
    MicroSound.tick();
    void triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
    void ensureCurrentDrawCommitted();
    setSkipFlipImmediate(true);
    if (stage === 'CARD_BACK') {
      tcgCardRef.current?.flipToFront(60);
    }
    cardOpacity.value = 1;
    cardScale.value = 1;
    controlsOpacity.value = 1;
    controlsTranslateY.value = 0;
    setStage('REVEALED');
  }, [
    stage,
    triggerHaptic,
    ensureCurrentDrawCommitted,
    cardOpacity,
    cardScale,
    controlsOpacity,
    controlsTranslateY,
  ]);

  const handleSingleCardReady = useCallback(() => {
    if (flipStartedRef.current || stage !== 'CARD_BACK') return;
    flipStartedRef.current = true;

    setTimeout(async () => {
      setIsFlipping(true);
      void triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);

      let isFinished = false;
      const finishReveal = () => {
        if (isFinished) return;
        isFinished = true;
        setIsFlipping(false);
        setStage('REVEALED');
        void triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
        runGlintSweep();

        controlsOpacity.value = withTiming(1, {
          duration: 340,
          easing: Easing.out(Easing.cubic),
        });
        controlsTranslateY.value = withSpring(0, { damping: 18, stiffness: 160 });
      };

      const settings = await SettingsRepository.getSettings();
      const flipDuration = settings.reduceMotion || reduceMotion ? 110 : 620;

      if (tcgCardRef.current?.flipToFront) {
        tcgCardRef.current.flipToFront(flipDuration, finishReveal);
      }
      if (flipFinishTimerRef.current) clearTimeout(flipFinishTimerRef.current);
      flipFinishTimerRef.current = setTimeout(finishReveal, flipDuration + 50);
    }, 85);
  }, [stage, reduceMotion, runGlintSweep, triggerHaptic, controlsOpacity, controlsTranslateY]);

  const handleTearCelebrateStart = useCallback(() => {
    void triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);
    void ensureCurrentDrawCommitted();
  }, [ensureCurrentDrawCommitted, triggerHaptic]);

  const handlePackEmergeComplete = useCallback(() => {
    if (hasTornRef.current) return;
    hasTornRef.current = true;
    void ensureCurrentDrawCommitted();
    flipStartedRef.current = false;
    setStage('CARD_BACK');

    cardOpacity.value = withTiming(1, { duration: 130, easing: Easing.out(Easing.quad) });
    cardScale.value = withSpring(1, { damping: 18, stiffness: 140 });
  }, [ensureCurrentDrawCommitted, cardOpacity, cardScale]);

  const handleTapTriggerAutoTear = useCallback(() => {
    if (hasTornRef.current || tearProgress >= 1) return;
    if (packStageRef.current) {
      packStageRef.current.triggerAutoTear();
    } else {
      handlePackEmergeComplete();
    }
  }, [tearProgress, handlePackEmergeComplete]);

  const animatedCardContainerStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [{ scale: cardScale.value }],
  }));

  const animatedControlsStyle = useAnimatedStyle(() => ({
    opacity: controlsOpacity.value,
    transform: [{ translateY: controlsTranslateY.value }],
  }));

  const animatedGlintStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: glintTranslateX.value }, { skewX: '-22deg' }],
  }));

  const card = drawResult?.card;
  const isSeasonal = card?.editionType === 'seasonal';
  const editionMeta = card
    ? isSeasonal
      ? `时节限定 · ${card.seasonalLabel || SEASONAL_MATERIAL_STYLE.label}`
      : `日常小事 · ${EVENT_MATERIAL_STYLES[card.eventCategory]?.label || '自我'}`
    : '';

  return (
    <View style={styles.screen}>
      {/* 1:1 复刻素材库/卡牌 白色星云有机云旋舞台背景 */}
      <NebulaCardBackdrop
        card={stage === 'SEALED' ? null : card}
        tintHex={stage === 'SEALED' ? activeMoodSpec.accentHex : '#B5BECE'}
        intensity="reveal"
        parted={isFlipping}
      />

      {/* Minimal Floating Top Bar */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 14) }]}>
        <Pressable
          style={({ pressed }) => [
            styles.glassCircle,
            Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
            pressed && { opacity: 0.72 },
          ]}
          onPress={handleSafeBack}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
        >
          <Text style={styles.closeGlyph}>✕</Text>
        </Pressable>

        <View style={styles.centerLaurel}>
          <View style={styles.laurelRow}>
            <Svg width={18} height={28} viewBox="0 0 36 56">
              {LAUREL_BRANCH_PATHS.map((d, i) => (
                <Path key={i} d={d} fill="rgba(255,255,255,0.92)" />
              ))}
            </Svg>
            <View style={{ alignItems: 'center' }}>
              <Text style={styles.laurelEyebrow}>
                {stage === 'REVEALED'
                  ? isSeasonal
                    ? 'SEASONAL'
                    : 'LIFE PACK'
                  : activeMoodSpec.poolName}
              </Text>
              {stage === 'REVEALED' && (
                <Text style={styles.laurelSub}>UNLOCKED</Text>
              )}
            </View>
            <Svg
              width={18}
              height={28}
              viewBox="0 0 36 56"
              style={{ transform: [{ scaleX: -1 }] }}
            >
              {LAUREL_BRANCH_PATHS.map((d, i) => (
                <Path key={i} d={d} fill="rgba(255,255,255,0.92)" />
              ))}
            </Svg>
          </View>
        </View>

        {stage === 'SEALED' || stage === 'CARD_BACK' ? (
          <Pressable
            style={({ pressed }) => [
              styles.glassSkipPill,
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
              pressed && { opacity: 0.72 },
            ]}
            onPress={handleSkipOpeningAnimation}
            accessibilityRole="button"
          >
            <Text style={styles.skipText}>跳过</Text>
          </Pressable>
        ) : (
          <View style={{ width: 48 }} />
        )}
      </View>

      {/* Main Dominant Artifact Stage */}
      <View style={styles.stageArea}>
        {stage === 'LOADING' && <ActivityIndicator size="small" color="#FFFFFF" />}

        {stage === 'SEALED' && drawResult && (
          <View style={styles.packCenterWrap}>
            <View style={[styles.packSlot, { width: packWidth, height: packHeight }]}>
              <HoloPackTearStage
                ref={packStageRef}
                width={packWidth}
                height={packHeight}
                frontImage={drawResult.pack.sealedImage}
                card={drawResult.card}
                soundEnabled={soundEnabled}
                hapticsEnabled={hapticsEnabled}
                onTearProgress={handleTearProgress}
                onTearCelebrateStart={handleTearCelebrateStart}
                onTearComplete={handlePackEmergeComplete}
              />
            </View>
          </View>
        )}

        {(stage === 'CARD_BACK' || stage === 'REVEALED') && drawResult && (
          <Animated.View style={[styles.cardRevealWrap, animatedCardContainerStyle]}>
            <View style={[styles.cardFrameSlot, { width: cardWidth, height: cardHeight }]}>
              <TcgHoloCard
                ref={tcgCardRef}
                card={drawResult.card}
                isSealed={
                  drawResult.instance.status === 'SEALED' ||
                  drawResult.instance.status === 'ACTIVE'
                }
                initialRotationY={skipFlipImmediate ? 0 : 180}
                cardWidth={cardWidth}
                onCardReady={skipFlipImmediate ? undefined : handleSingleCardReady}
              />

              {showGlint && !reduceMotion && (
                <View style={styles.glintClip} pointerEvents="none">
                  <Animated.View style={[styles.glintBar, animatedGlintStyle]} />
                </View>
              )}
            </View>
          </Animated.View>
        )}
      </View>

      {/* Floating Frameless Controls (直接浮于星云背景上，完全对齐图 2 mymind！) */}
      <View
        pointerEvents="auto"
        style={[
          styles.bottomWrap,
          { paddingBottom: Math.max(insets.bottom, 22) },
          Platform.OS === 'web' ? ({ pointerEvents: 'auto' } as any) : null,
        ]}
      >
        {stage === 'SEALED' && (
          <View style={styles.sealedFooter}>
            <Text style={styles.sealedPrompt}>
              {tearProgress >= 1
                ? '星云涌动 · 正在取出今日卡片...'
                : tearProgress > 0.05
                ? `正在划开封口 · ${Math.round(tearProgress * 100)}%`
                : '向右划开卡包顶部，揭晓今天的一件小事'}
            </Text>
            <Pressable
              style={({ pressed }) => [
                styles.frostedPillBtn,
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                pressed && { opacity: 0.78 },
              ]}
              onPress={handleTapTriggerAutoTear}
              disabled={tearProgress >= 1}
              accessibilityRole="button"
            >
              <Text style={styles.frostedPillText}>轻触直接拆开</Text>
            </Pressable>
          </View>
        )}

        {stage === 'CARD_BACK' && (
          <View style={styles.sealedFooter}>
            <Text style={styles.sealedPrompt}>
              {isFlipping ? '星云流转 · 正在翻开卡面...' : '卡片已取出'}
            </Text>
          </View>
        )}

        {stage === 'REVEALED' && card && (
          <Animated.View
            style={[
              styles.revealedFooter,
              animatedControlsStyle,
              Platform.OS === 'web' ? ({ pointerEvents: 'auto' } as any) : null,
            ]}
          >
            <Text style={styles.editionCaption}>
              {editionMeta} · {card.cardCode}
            </Text>
            <Text style={styles.taskHeadline} numberOfLines={2}>
              {card.taskTitle}
            </Text>
            <Text style={styles.roastCaption} numberOfLines={2}>
              {card.roastSubtitle}
            </Text>
            {alreadyDrawn && (
              <Text style={styles.dailyNote}>
                每天只拆一包 · 明天再来开启新的未知
              </Text>
            )}

            <Pressable
              style={({ pressed }) => [
                styles.primaryGlassBtn,
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                pressed && { opacity: 0.8 },
              ]}
              onPress={() => void handleAcceptTodayTask()}
              accessibilityRole="button"
            >
              <Text style={styles.primaryGlassText}>
                {alreadyDrawn ? '进入今日卡片赏玩' : '接受今天这件事'}
              </Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.quietBackBtn,
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                pressed && { opacity: 0.65 },
              ]}
              onPress={() => void handleKeepForLater()}
              accessibilityRole="button"
            >
              <Text style={styles.quietBackText}>先回今日桌面</Text>
            </Pressable>
          </Animated.View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#121521',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 6,
    position: 'relative',
    zIndex: 40,
  },
  glassCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeGlyph: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  centerLaurel: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  laurelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  laurelEyebrow: {
    color: 'rgba(255, 255, 255, 0.96)',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.6,
    textAlign: 'center',
  },
  laurelSub: {
    color: 'rgba(255, 255, 255, 0.88)',
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 1.8,
    textAlign: 'center',
    marginTop: 1,
  },
  glassSkipPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
  },
  skipText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  stageArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  packCenterWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  packSlot: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  cardRevealWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardFrameSlot: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  glintClip: {
    ...StyleSheet.absoluteFill,
    borderRadius: 18,
    overflow: 'hidden',
  },
  glintBar: {
    position: 'absolute',
    top: -24,
    bottom: -24,
    width: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.36)',
  },
  bottomWrap: {
    paddingHorizontal: 26,
    paddingTop: 4,
    position: 'relative',
    zIndex: 40,
  },
  sealedFooter: {
    alignItems: 'center',
    gap: 12,
    paddingBottom: 6,
  },
  sealedPrompt: {
    color: 'rgba(255, 255, 255, 0.88)',
    fontSize: 13.5,
    fontWeight: '500',
    textAlign: 'center',
  },
  frostedPillBtn: {
    paddingHorizontal: 24,
    height: 44,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.34)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  frostedPillText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  revealedFooter: {
    alignItems: 'center',
    gap: 8,
  },
  editionCaption: {
    color: 'rgba(255, 255, 255, 0.72)',
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.6,
  },
  taskHeadline: {
    color: '#FFFFFF',
    fontSize: 17.5,
    fontWeight: '700',
    lineHeight: 24,
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.22)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  roastCaption: {
    color: 'rgba(255, 255, 255, 0.82)',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginBottom: 4,
  },
  dailyNote: {
    color: 'rgba(255, 255, 255, 0.66)',
    fontSize: 11.5,
  },
  primaryGlassBtn: {
    width: '100%',
    maxWidth: 310,
    height: 48,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryGlassText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  quietBackBtn: {
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quietBackText: {
    color: 'rgba(255, 255, 255, 0.74)',
    fontSize: 12.5,
    fontWeight: '500',
  },
});
