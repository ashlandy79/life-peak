import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Platform,
  PanResponder,
  useWindowDimensions,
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
import { PackRepository } from '../../services/PackRepository';
import { SettingsRepository } from '../../services/SettingsRepository';
import { DAILY_PACK_ID } from '../../data/mockPacks';
import { DoodleSparkle, DoodleCat } from '../../components/DoodleDeco';
import { TcgHoloCard, TcgHoloCardRef } from '../../components/TcgHoloCard';
import { StaticCardView } from '../../components/StaticCardView';
import {
  HoloPackTearStage,
  type HoloPackTearStageRef,
} from '../../components/HoloPackTearStage';
import { resolveMobilePackRarity } from '../../utils/mobilePackStageHtml';
import { CosmicParticles } from '../../components/cosmic/CosmicParticles';
import { CosmicBackdropOverlay } from '../../components/cosmic/CosmicBackdropOverlay';
import { PrismBeam } from '../../components/cosmic/PrismBeam';
import { GroundEnergyRing } from '../../components/cosmic/GroundEnergyRing';
import { FullscreenThemeBackground } from '../../components/FullscreenThemeBackground';
import { useTheme } from '../../theme/ThemeContext';
import { useMotionAndRender } from '../../hooks/useMotionAndRender';
import { componentSizes } from '../../theme/tokens';
import { CardSwapDeck, type CardSwapDeckRef } from '../../components/motion/CardSwapDeck';
import { ArcFocusSlot } from '../../components/motion/ArcFocusSlot';
import { MagneticPress } from '../../components/motion/MagneticPress';
import { MicroSound } from '../../services/MicroSoundService';

type PackStage = 'SEALED' | 'CARD_BACK' | 'REVEALED' | 'DRAFT_PICK';

export default function PackOpeningScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: winWidth, height: winHeight } = useWindowDimensions();
  const isDesktop = winWidth >= 768;
  const { colors, isDark } = useTheme();
  const { reduceMotion } = useMotionAndRender();
  const params = useLocalSearchParams<{ packId?: string }>();
  const targetPackId = params.packId || DAILY_PACK_ID;

  const packWidth = Math.min(winWidth * 0.72, Math.round(winHeight * 0.29), 286);
  const packHeight = Math.round(packWidth * (924 / 565));
  const cardWidth = Math.min(winWidth * 0.74, Math.round(winHeight * 0.34), 312);
  const cardHeight = Math.round(cardWidth * 1.4);
  const draftCardWidthPc = Math.min(Math.floor((winWidth - 140) / 3), 240);
  const draftCardHeightPc = Math.round(draftCardWidthPc * 1.4);
  const draftCardWidthMobile = Math.min(winWidth * 0.74, 285);
  const draftCardHeightMobile = Math.round(draftCardWidthMobile * 1.4);

  const [tearProgress, setTearProgress] = useState<number>(0);
  const [stage, setStage] = useState<PackStage>('SEALED');
  const [isDraftMode, setIsDraftMode] = useState<boolean>(false);
  const [isFlipping, setIsFlipping] = useState<boolean>(false);

  // Single draw state
  const [drawResult, setDrawResult] = useState<DrawResult | null>(null);
  const drawResultRef = useRef<DrawResult | null>(null);
  const hasCommittedRef = useRef<boolean>(false);
  const hasTornRef = useRef<boolean>(false);
  const [skipFlipImmediate, setSkipFlipImmediate] = useState<boolean>(false);

  // Draft 3-pick-1 state (held in memory until user confirms 1 card)
  const [draftCandidates, setDraftCandidates] = useState<DrawResult[]>([]);
  const [activeDraftIndex, setActiveDraftIndex] = useState<number>(0);
  const [isDissolvingStardust, setIsDissolvingStardust] = useState<boolean>(false);
  const [isCommittingDraft, setIsCommittingDraft] = useState<boolean>(false);

  const lastReportedProgressRef = useRef<number>(0);
  const packStageRef = useRef<HoloPackTearStageRef | null>(null);
  const tcgCardRef = useRef<TcgHoloCardRef | null>(null);
  const draftDeckRef = useRef<CardSwapDeckRef | null>(null);
  const flipStartedRef = useRef<boolean>(false);
  const flipFinishTimerRef = useRef<any>(null);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [hapticsEnabled, setHapticsEnabled] = useState(true);
  const [packSessionKey, setPackSessionKey] = useState(0);

  // Animations
  const cardOpacity = useSharedValue(0);
  const cardScale = useSharedValue(0.84);
  const cardTranslateY = useSharedValue(16);
  const controlsOpacity = useSharedValue(0);
  const controlsTranslateY = useSharedValue(24);
  const stackSwipeX = useSharedValue(0);
  const stardustOpacity = useSharedValue(1);
  const arcFocusSV = useSharedValue(0);

  useEffect(() => {
    arcFocusSV.value = withSpring(activeDraftIndex, { damping: 18, stiffness: 140 });
  }, [activeDraftIndex]);

  const handleTearProgress = useCallback((p: number) => {
    const rounded = Math.round(p * 10) / 10;
    if (rounded !== lastReportedProgressRef.current || p === 1 || p === 0) {
      lastReportedProgressRef.current = rounded;
      setTearProgress(p);
    }
  }, []);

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

    async function initPack() {
      const packDef = await PackRepository.getPackById(targetPackId);
      const draftMode = packDef?.openingMode === 'draft-3-pick-1';
      if (!mounted) return;
      setIsDraftMode(draftMode);
      hasCommittedRef.current = false;
      hasTornRef.current = false;
      setSkipFlipImmediate(false);

      if (draftMode) {
        const candidates = await DrawService.drawDraftCandidates(targetPackId, 3);
        if (mounted) {
          setDraftCandidates(candidates);
          setActiveDraftIndex(candidates.length >= 2 && isDesktop ? 1 : 0);
        }
      } else {
        const res = await DrawService.drawFromPack(targetPackId);
        if (mounted) {
          drawResultRef.current = res;
          setDrawResult(res);
        }
      }
    }
    void initPack();

    return () => {
      mounted = false;
      unsubscribeSettings();
      if (flipFinishTimerRef.current) clearTimeout(flipFinishTimerRef.current);
    };
  }, [targetPackId]);

  const triggerHaptic = async (
    style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Heavy
  ) => {
    if (Platform.OS !== 'web') {
      try {
        const settings = await SettingsRepository.getSettings();
        if (settings.hapticsEnabled) {
          Haptics.impactAsync(style);
        }
      } catch {
        // ignore
      }
    }
  };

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
  }, [router]);

  const ensureCurrentDrawCommitted = useCallback(async () => {
    const target = drawResultRef.current;
    if (!target) return null;
    if (!hasCommittedRef.current) {
      hasCommittedRef.current = true;
      await DrawService.commitDraw(
        target.pack.id,
        {
          ...target.instance,
          status: 'SEALED',
        },
        target.idempotencyKey
      );
    }
    return target.instance;
  }, []);

  // Single-pack: Collect sealed card & return home
  const handleAcceptCard = async () => {
    void triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    const target = drawResultRef.current || drawResult;
    if (target) {
      await ensureCurrentDrawCommitted();
      router.replace({
        pathname: '/(tabs)',
        params: { flyStar: '1' },
      } as any);
    } else {
      router.replace('/(tabs)');
    }
  };

  // Single-pack: Go directly to card detail to complete adventure & unseal
  const handleGoUnsealDetail = async () => {
    void triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    const inst = await ensureCurrentDrawCommitted();
    if (inst) {
      router.replace(`/card/${inst.instanceId}` as any);
    } else {
      router.replace('/(tabs)');
    }
  };

  // Single-pack: Draw another
  const handleDrawAgain = async () => {
    void triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    await ensureCurrentDrawCommitted();
    hasCommittedRef.current = false;
    hasTornRef.current = false;
    flipStartedRef.current = false;
    setSkipFlipImmediate(false);
    const newRes = await DrawService.drawFromPack(targetPackId);
    drawResultRef.current = newRes;
    setDrawResult(newRes);
    cardOpacity.value = 0;
    cardScale.value = 0.84;
    cardTranslateY.value = 16;
    controlsOpacity.value = 0;
    controlsTranslateY.value = 24;
    lastReportedProgressRef.current = 0;
    setTearProgress(0);
    setIsFlipping(false);
    setPackSessionKey((prev) => prev + 1);
    setStage('SEALED');
  };

  // 无障碍/低性能显式跳过动画：仍严格执行幂等落盘，绝不丢失抽卡数据
  const handleSkipOpeningAnimation = useCallback(() => {
    if (stage === 'REVEALED' || stage === 'DRAFT_PICK') return;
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

    if (isDraftMode) {
      setStage('DRAFT_PICK');
      stardustOpacity.value = 1;
      cardOpacity.value = 1;
      cardScale.value = 1;
      cardTranslateY.value = 0;
      controlsOpacity.value = 1;
      controlsTranslateY.value = 0;
      return;
    }

    void ensureCurrentDrawCommitted();
    setSkipFlipImmediate(true);
    if (stage === 'CARD_BACK') {
      tcgCardRef.current?.flipToFront(60);
    }
    cardOpacity.value = 1;
    cardScale.value = 1;
    cardTranslateY.value = 0;
    controlsOpacity.value = 1;
    controlsTranslateY.value = 0;
    setStage('REVEALED');
  }, [stage, isDraftMode, ensureCurrentDrawCommitted]);

  // Called when the single TcgHoloCard mounts after pack tear completes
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

        controlsOpacity.value = withTiming(1, {
          duration: 380,
          easing: Easing.out(Easing.cubic),
        });
        controlsTranslateY.value = withSpring(0, { damping: 14 });
      };

      const settings = await SettingsRepository.getSettings();
      const flipDuration = settings.reduceMotion || reduceMotion ? 120 : 820;

      if (tcgCardRef.current?.flipToFront) {
        tcgCardRef.current.flipToFront(flipDuration, finishReveal);
      }
      if (flipFinishTimerRef.current) clearTimeout(flipFinishTimerRef.current);
      flipFinishTimerRef.current = setTimeout(finishReveal, flipDuration + 60);
    }, 120);
  }, [stage]);

  // 撕开爆发瞬间立即幂等落盘，同时保留舞台完整播放彩带/光束爆裂动画
  const handleTearCelebrateStart = useCallback(() => {
    void triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);
    if (!isDraftMode) {
      void ensureCurrentDrawCommitted();
    }
  }, [isDraftMode, ensureCurrentDrawCommitted]);

  // Tear completion: unmount HoloPackTearStage AFTER confetti/ribbon celebration finishes
  const handleThreeTearComplete = useCallback(() => {
    if (hasTornRef.current) return;
    hasTornRef.current = true;
    void triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);

    if (isDraftMode) {
      setStage('DRAFT_PICK');
      stardustOpacity.value = 1;
      cardOpacity.value = withTiming(1, { duration: 340, easing: Easing.out(Easing.quad) });
      cardScale.value = withSpring(1, { damping: 14, stiffness: 86 });
      controlsOpacity.value = withTiming(1, { duration: 360 });
      controlsTranslateY.value = withSpring(0, { damping: 14 });
      return;
    }

    // Single pack: persist as SEALED only (never award XP on tear)
    void ensureCurrentDrawCommitted();
    flipStartedRef.current = false;
    setStage('CARD_BACK');

    cardOpacity.value = withTiming(1, { duration: 280, easing: Easing.out(Easing.quad) });
    cardScale.value = withSpring(1.0, { damping: 14, stiffness: 86 });
    cardTranslateY.value = withSpring(0, { damping: 15, stiffness: 85 });
  }, [isDraftMode, ensureCurrentDrawCommitted]);

  // 点击底部无障碍按钮触发完整撕包 + 彩带演出
  const handleTapTriggerAutoTear = useCallback(() => {
    if (hasTornRef.current || tearProgress >= 1) return;
    if (packStageRef.current) {
      packStageRef.current.triggerAutoTear();
    } else {
      handleThreeTearComplete();
    }
  }, [tearProgress, handleThreeTearComplete]);

  // Draft 3-pick-1 navigation
  const switchDraftCard = useCallback(
    (nextIdx: number) => {
      if (draftCandidates.length === 0) return;
      const safeIdx = (nextIdx + draftCandidates.length) % draftCandidates.length;
      if (safeIdx === activeDraftIndex) return;
      MicroSound.tick();
      void triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
      setActiveDraftIndex(safeIdx);
      stackSwipeX.value = 0;
    },
    [draftCandidates.length, activeDraftIndex]
  );

  // PC Draft Arc Gallery Keyboard Navigation (ArrowLeft / ArrowRight / Enter)
  useEffect(() => {
    if (
      Platform.OS !== 'web' ||
      typeof window === 'undefined' ||
      stage !== 'DRAFT_PICK' ||
      !isDesktop ||
      draftCandidates.length === 0 ||
      isCommittingDraft
    ) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        switchDraftCard(activeDraftIndex - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        switchDraftCard(activeDraftIndex + 1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        void handleConfirmDraftSelection(activeDraftIndex);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, isDesktop, draftCandidates.length, isCommittingDraft, activeDraftIndex, switchDraftCard]);

  // Confirm 1 card out of 3; unselected 2 dissolve into stardust
  const handleConfirmDraftSelection = async (chosenIdx: number = activeDraftIndex) => {
    const chosen = draftCandidates[chosenIdx];
    if (!chosen || isCommittingDraft) return;
    setIsCommittingDraft(true);
    setActiveDraftIndex(chosenIdx);
    setIsDissolvingStardust(true);
    void triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);

    stardustOpacity.value = withTiming(0, { duration: 280 });
    await DrawService.commitDraftSelection(targetPackId, chosen);

    setTimeout(() => {
      router.replace({
        pathname: '/(tabs)',
        params: { flyStar: '1' },
      } as any);
    }, 300);
  };

  const animatedCardContainerStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [
      { scale: cardScale.value },
      { translateY: cardTranslateY.value },
    ],
  }));

  const animatedControlsStyle = useAnimatedStyle(() => ({
    opacity: controlsOpacity.value,
    transform: [{ translateY: controlsTranslateY.value }],
  }));

  const animatedMobileTopCardStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: stackSwipeX.value },
      { rotateZ: `${stackSwipeX.value * 0.05}deg` },
    ],
  }));

  const animatedUnselectedStyle = useAnimatedStyle(() => ({
    opacity: stardustOpacity.value,
  }));

  const getFormattedDate = () => {
    const now = new Date();
    const dayNames = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    return `${now.getMonth() + 1}月${now.getDate()}日  ${dayNames[now.getDay()]}`;
  };

  const activeDraft = draftCandidates[activeDraftIndex] || draftCandidates[0];
  const tearPackRef = isDraftMode ? draftCandidates[0]?.pack : drawResult?.pack;
  const tearRarityCard = isDraftMode ? draftCandidates[0]?.card : drawResult?.card;

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      <FullscreenThemeBackground />

      {isDark && (
        <>
          <PrismBeam />
          <CosmicParticles particleCount={stage === 'REVEALED' || stage === 'DRAFT_PICK' ? 55 : 40} />
          <CosmicBackdropOverlay opacity={stage === 'SEALED' ? 0.85 : 1.0} />
        </>
      )}

      {/* Top Bar */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 14) }]}>
        {stage === 'SEALED' || stage === 'CARD_BACK' ? (
          <View style={styles.tearTopBar}>
            <TouchableOpacity
              style={[
                styles.closeButton,
                {
                  backgroundColor: isDark ? 'rgba(16, 38, 64, 0.72)' : 'rgba(255, 253, 247, 0.85)',
                  borderColor: colors.border,
                },
              ]}
              onPress={handleSafeBack}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={[styles.closeText, { color: colors.textPrimary }]}>✕</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.skipAnimPill,
                {
                  backgroundColor: isDark ? 'rgba(16, 38, 64, 0.72)' : 'rgba(255, 253, 247, 0.9)',
                  borderColor: colors.border,
                },
              ]}
              onPress={handleSkipOpeningAnimation}
              activeOpacity={0.75}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={[styles.skipAnimText, { color: colors.textSecondary }]}>
                跳过动画
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.revealTopBar}>
            <View style={styles.brandDateGroup}>
              <View
                style={[
                  styles.brandBubbleRow,
                  {
                    backgroundColor: isDark ? 'rgba(16, 38, 64, 0.75)' : 'rgba(255, 253, 247, 0.88)',
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={[styles.lifePackBubble, { backgroundColor: colors.brand, borderColor: colors.border }]}>
                  <Text style={[styles.lifePackText, { color: isDark ? '#F4F1E9' : '#FFFFFF' }]}>
                    LIFE PACK
                  </Text>
                </View>
                <Text style={{ color: colors.gold, fontSize: 13, marginLeft: 6, letterSpacing: 2 }}>✧ ✧</Text>
              </View>
              <Text style={[styles.dateSubtitleText, { color: colors.textSecondary }]}>
                {getFormattedDate()}
              </Text>
            </View>

            <View style={styles.unlockGroup}>
              <View style={styles.unlockTextWrapper}>
                <Text style={[styles.unlockText, { color: colors.textPrimary }]}>
                  {stage === 'DRAFT_PICK' ? '命运 3 选 1 · 封印抽取' : '新封印卡已入手 / 01'}
                </Text>
                <View style={{ width: '100%', height: 1.5, backgroundColor: colors.gold, marginTop: 3, borderRadius: 1 }} />
              </View>
              <View style={styles.catWithSparkles}>
                <DoodleCat size={26} color={colors.textPrimary} />
                <DoodleSparkle size={10} color={colors.gold} style={styles.catSparkle1} />
                <DoodleSparkle size={8} color={colors.holoBlue} style={styles.catSparkle2} />
              </View>
            </View>
          </View>
        )}
      </View>

      {/* Instruction Pill while tearing */}
      {stage === 'SEALED' && (
        <View style={[styles.instructionContainer, { top: Math.max(insets.top, 14) + 54 }]}>
          <View
            style={[
              styles.instructionPill,
              {
                backgroundColor: isDark ? 'rgba(16, 38, 64, 0.78)' : 'rgba(255, 253, 247, 0.88)',
                borderColor: colors.border,
              },
            ]}
          >
            <DoodleSparkle size={14} color={colors.gold} />
            <Text style={[styles.instructionText, { color: colors.textPrimary }]}>
              {tearProgress >= 1
                ? '卡包已撕开 ✧'
                : tearProgress > 0
                ? `正在撕裂卡包 ${Math.round(tearProgress * 100)}%`
                : isDraftMode
                ? '向右滑动撕开「命运 3 选 1」盲盒 ▶'
                : '向右滑动卡包即可拆包 ▶'}
            </Text>
          </View>
        </View>
      )}

      {/* Stage Area */}
      <View style={styles.stageArea}>
        {/* Phase 1: ONLY HoloPackTearStage is mounted during SEALED (0 TcgHoloCard instances) */}
        {stage === 'SEALED' && (
          <View
            style={[styles.cardAndPackSlot, { width: Math.max(packWidth, cardWidth), height: Math.max(packHeight, cardHeight) }]}
            pointerEvents={tearProgress >= 1 ? 'none' : 'auto'}
          >
            <View style={[styles.threeStageWrapper, { width: packWidth, height: packHeight }]}>
              <HoloPackTearStage
                ref={packStageRef}
                key={packSessionKey}
                width={packWidth}
                height={packHeight}
                frontImage={tearPackRef?.sealedImage}
                rarity={resolveMobilePackRarity(tearRarityCard)}
                soundEnabled={soundEnabled}
                hapticsEnabled={hapticsEnabled}
                onTearProgress={handleTearProgress}
                onTearCelebrateStart={handleTearCelebrateStart}
                onTearComplete={handleThreeTearComplete}
              />
            </View>
          </View>
        )}

        {/* Phase 2A: Single-card reveal (ONLY 1 TcgHoloCard, strictly sealed — no instant unseal XP exploit) */}
        {(stage === 'CARD_BACK' || stage === 'REVEALED') && drawResult && (
          <Animated.View style={[styles.cosmicCardStage, animatedCardContainerStyle]}>
            <View style={styles.groundRingWrapper}>
              <GroundEnergyRing width={cardWidth * 1.08} height={85} />
            </View>

            <View style={styles.holoCardContainer}>
              <TcgHoloCard
                ref={tcgCardRef}
                card={drawResult.card}
                isSealed={true}
                initialRotationY={skipFlipImmediate ? 0 : 180}
                tier={drawResult.card.tier || 'rare'}
                cardWidth={cardWidth}
                onCardReady={skipFlipImmediate ? undefined : handleSingleCardReady}
              />
              {Platform.OS === 'web' && isFlipping && !reduceMotion && (
                <div className="card-flip-sheen" />
              )}
            </View>

            {stage === 'REVEALED' && (
              <View style={styles.holoHintRow}>
                <Text style={[styles.holoHintSparkle, { color: colors.gold }]}>✧</Text>
                <Text style={[styles.holoHintText, { color: colors.textSecondary }]}>
                  封印奇遇 · 完成现实小事后到详情页解封即可获经验
                </Text>
                <Text style={[styles.holoHintSparkle, { color: colors.gold }]}>✧</Text>
              </View>
            )}
          </Animated.View>
        )}

        {/* Phase 2B: Destiny 3-pick-1 Stage (PC Arc Focus Carousel vs Mobile Physical CardSwapDeck, STRICTLY 1 WebGL context) */}
        {stage === 'DRAFT_PICK' && draftCandidates.length > 0 && (
          <Animated.View style={[styles.draftStageWrapper, animatedCardContainerStyle]}>
            {isDesktop ? (
              /* PC Arc Focus Carousel (width >= 768px) */
              <View style={[styles.pcArcStage, { height: draftCardHeightPc + 96 }]}>
                {draftCandidates.map((cand, idx) => {
                  const isActive = idx === activeDraftIndex;

                  return (
                    <ArcFocusSlot
                      key={cand.instance.instanceId}
                      idx={idx}
                      arcFocusSV={arcFocusSV}
                      isActive={isActive}
                      dissolveStyle={!isActive && isDissolvingStardust ? animatedUnselectedStyle : undefined}
                      cardWidth={draftCardWidthPc}
                      cardHeight={draftCardHeightPc}
                    >
                      <Pressable
                        onHoverIn={() => {
                          if (activeDraftIndex !== idx) {
                            MicroSound.tick();
                            setActiveDraftIndex(idx);
                          }
                        }}
                        onPress={() => {
                          if (activeDraftIndex !== idx) {
                            MicroSound.tick();
                            setActiveDraftIndex(idx);
                          }
                        }}
                        style={styles.pcFanPressable}
                      >
                        {isActive && !isCommittingDraft ? (
                          <TcgHoloCard
                            card={cand.card}
                            isSealed={true}
                            tier={cand.card.tier || 'rare'}
                            cardWidth={draftCardWidthPc}
                          />
                        ) : (
                          <StaticCardView
                            card={cand.card}
                            width={draftCardWidthPc}
                            height={draftCardHeightPc}
                            isSealed={true}
                          />
                        )}
                      </Pressable>

                      <TouchableOpacity
                        style={[
                          styles.pcPickCardBtn,
                          {
                            backgroundColor: isActive ? colors.gold : 'rgba(15, 23, 42, 0.85)',
                            borderColor: colors.gold,
                          },
                        ]}
                        onPress={() => void handleConfirmDraftSelection(idx)}
                        disabled={isCommittingDraft}
                      >
                        <Text
                          style={[
                            styles.pcPickCardBtnText,
                            { color: isActive ? '#08090D' : colors.gold },
                          ]}
                        >
                          {isCommittingDraft && isActive ? '正在收入卡册...' : '✦ 选定这张'}
                        </Text>
                      </TouchableOpacity>
                    </ArcFocusSlot>
                  );
                })}
              </View>
            ) : (
              /* Mobile Portrait Physical CardSwapDeck (width < 768px) */
              <View style={styles.mobileStackContainer}>
                <CardSwapDeck
                  ref={draftDeckRef}
                  items={draftCandidates}
                  getKey={(c) => c.instance.instanceId}
                  index={activeDraftIndex}
                  onIndexChange={setActiveDraftIndex}
                  cardWidth={draftCardWidthMobile}
                  cardHeight={draftCardHeightMobile}
                  maxVisible={2}
                  renderCard={(cand, { isFront }) => {
                    const cardView =
                      isFront && !isCommittingDraft ? (
                        <TcgHoloCard
                          card={cand.card}
                          isSealed={true}
                          tier={cand.card.tier || 'rare'}
                          cardWidth={draftCardWidthMobile}
                        />
                      ) : (
                        <StaticCardView
                          card={cand.card}
                          width={draftCardWidthMobile}
                          height={draftCardHeightMobile}
                          isSealed={true}
                        />
                      );

                    if (!isFront && isDissolvingStardust) {
                      return (
                        <Animated.View style={animatedUnselectedStyle}>
                          {cardView}
                        </Animated.View>
                      );
                    }
                    return cardView;
                  }}
                />

                {/* Flick Controls & 1/3 Indicator */}
                <View style={styles.flickControlRow}>
                  <TouchableOpacity
                    style={[styles.flickCircleBtn, { borderColor: colors.border }]}
                    onPress={() => draftDeckRef.current?.prev()}
                  >
                    <Text style={[styles.flickArrow, { color: colors.textPrimary }]}>◀</Text>
                  </TouchableOpacity>
                  <View style={[styles.flickIndicatorPill, { borderColor: colors.gold }]}>
                    <Text style={[styles.flickIndicatorText, { color: colors.gold }]}>
                      {activeDraftIndex + 1} / {draftCandidates.length}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.flickCircleBtn, { borderColor: colors.border }]}
                    onPress={() => draftDeckRef.current?.next()}
                  >
                    <Text style={[styles.flickArrow, { color: colors.textPrimary }]}>▶</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </Animated.View>
        )}
      </View>

      {/* Bottom Controls */}
      <View
        style={[
          styles.bottomFixedContainer,
          { marginBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        {stage === 'SEALED' || stage === 'CARD_BACK' ? (
          <View style={styles.preRevealContent}>
            {stage === 'SEALED' && (
              <TouchableOpacity
                style={[
                  styles.tapOpenFallbackBtn,
                  {
                    backgroundColor: colors.textPrimary,
                    borderColor: colors.border,
                  },
                ]}
                onPress={handleTapTriggerAutoTear}
                activeOpacity={0.85}
                disabled={tearProgress >= 1}
              >
                <Text style={[styles.tapOpenFallbackText, { color: colors.surface }]}>
                  点击直接拆开卡包
                </Text>
              </TouchableOpacity>
            )}
            <Text style={[styles.preRevealQuoteLine1, { color: colors.textPrimary }]}>
              每一次撕开，都是新的生活邀请。
            </Text>
          </View>
        ) : stage === 'DRAFT_PICK' && activeDraft ? (
          <Animated.View style={[styles.bottomRevealArea, animatedControlsStyle]}>
            <Text
              style={[styles.draftTaskPreview, { color: colors.textSecondary }]}
              numberOfLines={1}
            >
              ✦ {activeDraft.card.title}（约 {activeDraft.card.taskDurationMinutes || 15} 分钟）
            </Text>
            <MagneticPress disabled={isCommittingDraft}>
              <TouchableOpacity
                style={[
                  styles.mainActionBtnPill,
                  {
                    backgroundColor: isDark ? '#163E70' : '#24445C',
                    borderColor: colors.gold,
                    shadowColor: colors.gold,
                  },
                ]}
                onPress={() => void handleConfirmDraftSelection(activeDraftIndex)}
                disabled={isCommittingDraft}
                activeOpacity={0.85}
              >
                <Text style={[styles.mainActionBtnText, { color: '#FAF7F2' }]}>
                  {isCommittingDraft
                    ? '其余星尘消散中...'
                    : '✦ 选定这张奇遇（其余 2 张化作星尘）'}
                </Text>
              </TouchableOpacity>
            </MagneticPress>
          </Animated.View>
        ) : (
          <Animated.View style={[styles.bottomRevealArea, animatedControlsStyle]}>
            <MagneticPress>
              <TouchableOpacity
                style={[
                  styles.mainActionBtnPill,
                  {
                    backgroundColor: isDark ? '#163E70' : '#24445C',
                    borderColor: isDark ? 'rgba(101, 189, 242, 0.45)' : 'rgba(214, 174, 114, 0.45)',
                    shadowColor: isDark ? colors.holoBlue : colors.gold,
                  },
                ]}
                onPress={handleAcceptCard}
                activeOpacity={0.82}
              >
                <Text style={[styles.mainActionBtnText, { color: '#FAF7F2' }]}>
                  收下封印卡，回到展柜 →
                </Text>
              </TouchableOpacity>
            </MagneticPress>

            <View style={styles.secondaryRow}>
              <TouchableOpacity
                onPress={handleGoUnsealDetail}
                activeOpacity={0.75}
                style={[
                  styles.secondaryDrawBtn,
                  {
                    borderColor: colors.border,
                    backgroundColor: isDark ? 'rgba(16, 38, 64, 0.75)' : 'rgba(255, 253, 247, 0.85)',
                  },
                ]}
              >
                <Text style={[styles.secondaryDrawBtnText, { color: colors.textPrimary }]}>
                  立即前往任务详情 →
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleDrawAgain}
                activeOpacity={0.75}
                style={[
                  styles.secondaryDrawBtn,
                  {
                    borderColor: colors.border,
                    backgroundColor: isDark ? 'rgba(16, 38, 64, 0.75)' : 'rgba(255, 253, 247, 0.85)',
                  },
                ]}
              >
                <Text style={[styles.secondaryDrawBtnText, { color: colors.textSecondary }]}>
                  再抽一张
                </Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}
      </View>

      {Platform.OS === 'web' && (
        <style>{`
          .card-flip-sheen {
            position: absolute;
            inset: -15%;
            pointer-events: none;
            background: linear-gradient(
              115deg,
              transparent 25%,
              rgba(255, 255, 255, 0.65) 48%,
              rgba(103, 232, 249, 0.85) 52%,
              transparent 75%
            );
            filter: blur(8px);
            mix-blend-mode: screen;
            animation: flip-sheen-sweep 0.85s cubic-bezier(0.25, 1, 0.5, 1) forwards;
            z-index: 50;
          }
          @keyframes flip-sheen-sweep {
            0% { transform: translateX(-120%) skewX(-20deg); opacity: 0; }
            35% { opacity: 0.95; }
            70% { opacity: 0.75; }
            100% { transform: translateX(140%) skewX(-20deg); opacity: 0; }
          }
        `}</style>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#070a12',
    overflow: 'hidden',
  },
  topBar: {
    paddingHorizontal: 20,
    height: 56,
    justifyContent: 'center',
    zIndex: 50,
  },
  tearTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 56,
  },
  skipAnimPill: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipAnimText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  tapOpenFallbackBtn: {
    minHeight: componentSizes.minTouchTarget,
    paddingHorizontal: 24,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  tapOpenFallbackText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  revealTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 56,
  },
  brandDateGroup: {
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  brandBubbleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  lifePackBubble: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 14,
    borderWidth: 1.5,
    transform: [{ rotate: '-4deg' }],
  },
  lifePackText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  dateSubtitleText: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 6,
    letterSpacing: 0.5,
  },
  unlockGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 2,
  },
  unlockTextWrapper: {
    flexDirection: 'column',
    alignItems: 'flex-end',
  },
  unlockText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  catWithSparkles: {
    position: 'relative',
    padding: 2,
  },
  catSparkle1: {
    position: 'absolute',
    top: -4,
    right: -4,
  },
  catSparkle2: {
    position: 'absolute',
    bottom: -2,
    left: -4,
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontSize: 16,
    fontWeight: '700',
  },
  instructionContainer: {
    position: 'absolute',
    alignItems: 'center',
    zIndex: 40,
    alignSelf: 'center',
  },
  instructionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
  },
  instructionText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  stageArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  cardAndPackSlot: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  threeStageWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 30,
  },
  cosmicCardStage: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 35,
  },
  groundRingWrapper: {
    position: 'absolute',
    bottom: -16,
    zIndex: 1,
  },
  holoCardContainer: {
    zIndex: 10,
    position: 'relative',
  },
  holoHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
    paddingHorizontal: 18,
    zIndex: 20,
  },
  holoHintSparkle: {
    fontSize: 11,
  },
  holoHintText: {
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.6,
  },
  draftStageWrapper: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 35,
  },
  pcArcStage: {
    width: '100%',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  pcFanPressable: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pcPickCardBtn: {
    marginTop: 12,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1.2,
  },
  pcPickCardBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  mobileStackContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileStackDeck: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  mobileBackCard: {
    position: 'absolute',
    opacity: 0.72,
  },
  mobileTopCard: {
    zIndex: 30,
  },
  flickControlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    marginTop: 8,
  },
  flickCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flickArrow: {
    fontSize: 14,
    fontWeight: '800',
  },
  flickIndicatorPill: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
  },
  flickIndicatorText: {
    fontSize: 13,
    fontWeight: '800',
  },
  bottomFixedContainer: {
    width: '100%',
    minHeight: 126,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    zIndex: 50,
  },
  preRevealContent: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    position: 'relative',
  },
  preRevealQuoteLine1: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 1.2,
    textAlign: 'center',
  },
  preRevealQuoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
  },
  preRevealQuoteLine2: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  preRevealCatCorner: {
    position: 'absolute',
    right: 20,
    bottom: -4,
    alignItems: 'center',
  },
  bottomRevealArea: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  draftTaskPreview: {
    fontSize: 12.5,
    fontWeight: '700',
    marginBottom: 8,
  },
  mainActionBtnPill: {
    height: componentSizes.buttonPrimaryHeight,
    borderRadius: componentSizes.buttonPrimaryRadius,
    paddingHorizontal: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    minWidth: 230,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  mainActionBtnText: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  secondaryDrawBtn: {
    height: componentSizes.buttonSecondaryHeight,
    borderRadius: componentSizes.buttonSecondaryRadius,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.2,
  },
  secondaryDrawBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  quoteSparkle: {
    fontSize: 9,
  },
});
