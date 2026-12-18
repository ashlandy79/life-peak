import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  Alert,
  Image as RNImage,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { CardRepository } from '../../services/CardRepository';
import { CollectionRepository } from '../../services/CollectionRepository';
import { MemoryRepository } from '../../services/MemoryRepository';
import { DrawService } from '../../services/DrawService';
import { CardDefinition, UserCardInstance } from '../../types/card';
import {
  MemoryRecord,
  deriveMemoryStatus,
  formatPersonalSerial,
} from '../../types/memory';
import { DoodleSparkle, DoodleCat } from '../../components/DoodleDeco';
import { TcgHoloCard, TcgHoloCardRef } from '../../components/TcgHoloCard';
import { CosmicParticles } from '../../components/cosmic/CosmicParticles';
import { PrismBeam } from '../../components/cosmic/PrismBeam';
import { GroundEnergyRing } from '../../components/cosmic/GroundEnergyRing';
import { ShinyPillButton } from '../../components/cosmic/ShinyPillButton';
import { renderPolaroidTexture } from '../../utils/renderPolaroidTexture';
import {
  MemoryCastingStage,
  type MemoryCastingResult,
} from '../../components/MemoryCastingStage';
import { SharePosterModal } from '../../components/SharePosterModal';
import { SettingsRepository } from '../../services/SettingsRepository';
import { FullscreenThemeBackground } from '../../components/FullscreenThemeBackground';
import { useTheme } from '../../theme/ThemeContext';
import { useMotionAndRender } from '../../hooks/useMotionAndRender';
import { componentSizes } from '../../theme/tokens';
import type { CardRarityTier, RimColorType } from '../../core/tcgTypes';
import {
  AchievementService,
  type EquippedRimId,
  type UnsealSettlementResult,
} from '../../services/AchievementService';
import type { PolaroidThemeId } from '../../config/achievements';
import { showNotice } from '../../services/NoticeService';
import { MicroSound } from '../../services/MicroSoundService';

function formatIsoDateStamp(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(
      now.getDate()
    ).padStart(2, '0')}`;
  }
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function resolveDefaultBackUri(source: any): string {
  if (typeof source === 'string' && source.trim()) return source;
  if (source && typeof source === 'object' && source.uri) return source.uri;
  try {
    const resolved = RNImage.resolveAssetSource(
      source || require('../../../assets/packs/inner_lining_texture.png')
    );
    if (resolved?.uri) return resolved.uri;
  } catch {
    // ignore
  }
  return '';
}

export default function CardDetailCosmicScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: winWidth } = useWindowDimensions();
  const isDesktop = winWidth >= 920;
  const cardWidth = isDesktop ? 360 : Math.min(winWidth * 0.78, 326);

  const { colors, isDark } = useTheme();
  const { reduceMotion } = useMotionAndRender();
  const { instanceId, from } = useLocalSearchParams<{ instanceId: string; from?: string }>();
  const isFromAlbum = from === 'album';

  const [instance, setInstance] = useState<UserCardInstance | null>(null);
  const [card, setCard] = useState<CardDefinition | null>(null);
  const [memoryRecord, setMemoryRecord] = useState<MemoryRecord | null>(null);
  const [isUnownedPreview, setIsUnownedPreview] = useState(false);
  const [nextSerialPreview, setNextSerialPreview] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [swapping, setSwapping] = useState(false);

  const [currentTier, setCurrentTier] = useState<CardRarityTier>('rare');
  const [isPolaroidMode, setIsPolaroidMode] = useState(false);
  const [polaroidEffectActive, setPolaroidEffectActive] = useState(false);
  const [castingVisible, setCastingVisible] = useState(false);
  const [shareModalVisible, setShareModalVisible] = useState(false);
  const [equippedRim, setEquippedRim] = useState<EquippedRimId>('default');
  const [equippedBackTheme, setEquippedBackTheme] = useState<PolaroidThemeId>('classic');
  const [settlementBanner, setSettlementBanner] = useState<UnsealSettlementResult | null>(null);

  const tcgCardRef = useRef<TcgHoloCardRef | null>(null);
  const polaroidTimerRef = useRef<any>(null);

  const loadData = useCallback(async () => {
    if (!instanceId) {
      setLoading(false);
      return;
    }
    try {
      const [cosmetics, allInstances] = await Promise.all([
        AchievementService.getEquippedCosmetics(),
        CollectionRepository.getUserCardInstances(),
      ]);
      setEquippedRim(cosmetics.rim);
      setEquippedBackTheme(cosmetics.backTheme);

      let maxSerial = 0;
      for (const item of allInstances) {
        if (
          typeof item.personalSerialNumber === 'number' &&
          item.personalSerialNumber > maxSerial
        ) {
          maxSerial = item.personalSerialNumber;
        }
      }
      setNextSerialPreview(maxSerial + 1);

      let inst = await CollectionRepository.getInstanceById(instanceId);
      let cardDef: CardDefinition | null = null;
      let unowned = false;

      if (inst) {
        cardDef = (await CardRepository.getCardById(inst.cardId)) || null;
      } else {
        cardDef = (await CardRepository.getCardById(instanceId)) || null;
        if (cardDef) {
          // 严禁伪造 COLLECTED 实例：优先查找用户真实拥有的同卡实例（优先已收藏）
          const matching = allInstances.filter((x) => x.cardId === cardDef!.id);
          const realInst =
            matching.find((x) => x.status === 'COLLECTED') || matching[0];
          if (realInst) {
            inst = realInst;
          } else {
            unowned = true;
          }
        }
      }

      setIsUnownedPreview(unowned);
      setCard(cardDef);
      setInstance(inst || null);

      if (cardDef?.tier) {
        setCurrentTier(cardDef.tier as CardRarityTier);
      }

      if (inst) {
        const mem = await MemoryRepository.getMemoryByInstanceId(inst.instanceId);
        setMemoryRecord(mem || null);
      } else {
        setMemoryRecord(null);
      }
    } catch (err) {
      console.warn('[CardDetail] Failed to load card:', err);
    } finally {
      setLoading(false);
    }
  }, [instanceId]);

  useEffect(() => {
    void loadData();
    return () => {
      if (polaroidTimerRef.current) clearTimeout(polaroidTimerRef.current);
    };
  }, [loadData]);

  const triggerHaptic = async (
    style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Medium
  ) => {
    if (Platform.OS !== 'web') {
      try {
        const settings = await SettingsRepository.getSettings();
        if (settings.hapticsEnabled) {
          await Haptics.impactAsync(style);
        }
      } catch {
        // ignore
      }
    }
  };

  const handleSafeBack = useCallback(() => {
    void triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
    try {
      if (isFromAlbum) {
        router.replace('/(tabs)/album');
      } else if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(tabs)');
      }
    } catch {
      router.replace(isFromAlbum ? '/(tabs)/album' : '/(tabs)');
    }
  }, [router, isFromAlbum]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !castingVisible && !shareModalVisible) {
        handleSafeBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSafeBack, castingVisible, shareModalVisible]);

  const applyArchivalBackTexture = useCallback(
    async (
      targetCard: CardDefinition,
      targetInst: UserCardInstance,
      targetMem: MemoryRecord | null,
      flipToBack: boolean = false
    ) => {
      if (!tcgCardRef.current) return;
      const dateText = formatIsoDateStamp(
        targetMem?.updatedAt || targetInst.collectedAt || targetInst.completedAt || targetInst.obtainedAt
      );
      const texture = await renderPolaroidTexture({
        photoUrl: targetMem?.photoUri,
        cardTitle: targetCard.title,
        cardCode: targetCard.cardCode,
        dateText,
        noteText: targetMem?.text || '',
        personalSerialText: formatPersonalSerial(targetInst.personalSerialNumber),
        sealText: '✦ 此刻已收藏 ✦',
        theme: equippedBackTheme,
      });
      if (texture) {
        await tcgCardRef.current.updateBackTexture(texture);
        if (flipToBack && !tcgCardRef.current.isBackFacing()) {
          tcgCardRef.current.flipCard();
        }
      }
    },
    [equippedBackTheme]
  );

  // 状态流转 1：SEALED -> ACTIVE（接受奇遇邀请）
  const handleAcceptQuest = async () => {
    if (!instance) return;
    void triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    MicroSound.tick();
    const updated = await CollectionRepository.acceptTask(instance.instanceId);
    if (updated) {
      setInstance(updated);
      showNotice({
        title: '已接下这次奇遇',
        subtitle: '按自己的节奏去体验，随时回来完成并收藏',
        tone: 'info',
      });
    }
  };

  // 状态流转 2：暂存 / 稍后再做（零惩罚）
  const handleDeferQuest = async () => {
    if (!instance) return;
    void triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
    MicroSound.tick();
    const updated = await CollectionRepository.deferTask(instance.instanceId);
    if (updated) {
      setInstance(updated);
      showNotice({
        title: '已帮你安静暂存',
        subtitle: '不急着完成，什么时候有心情再回来就好',
        tone: 'info',
      });
    }
  };

  // 无惩罚换一张更合适的卡片任务（安全边界退路）
  const handleSwapQuest = async () => {
    if (!instance || !card || swapping) return;
    setSwapping(true);
    void triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const swapped = await DrawService.swapPendingQuest(
        instance.instanceId,
        card.id,
        { preferSoloOrIndoor: true }
      );
      if (swapped) {
        setInstance(swapped.instance);
        setCard(swapped.card);
        if (swapped.card.tier) {
          setCurrentTier(swapped.card.tier as CardRarityTier);
        }
        showNotice({
          title: '已为你换了一张更轻的奇遇',
          subtitle: `${swapped.card.title}（零惩罚、不额外扣次数）`,
          tone: 'info',
        });
      }
    } finally {
      setSwapping(false);
    }
  };

  // 状态流转 3：SEALED / ACTIVE -> COMPLETED，随后进入「记忆铸卡」仪式
  const handleStartCompleteFlow = async () => {
    if (!instance) return;
    void triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    MicroSound.tick();
    if (instance.status === 'SEALED' || instance.status === 'ACTIVE') {
      const completed = await CollectionRepository.markTaskCompleted(instance.instanceId);
      if (completed) {
        setInstance(completed);
      }
    }
    setCastingVisible(true);
  };

  // 状态流转 4（直达）：跳过仪式与记录直接幂等收藏
  const handleQuickCollectWithoutMemory = async () => {
    if (!instance || !card) return;
    void triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);
    const collected = await CollectionRepository.collectInstance(instance.instanceId);
    if (collected) {
      setInstance(collected);
      const settlement = CollectionRepository.consumeLastUnsealSettlement();
      if (settlement && (settlement.xpGained > 0 || settlement.newlyUnlocked.length > 0)) {
        setSettlementBanner(settlement);
      }
      const serialText = formatPersonalSerial(collected.personalSerialNumber);
      showNotice({
        title: '已收进你的卡册 ✦',
        subtitle: serialText ? `${serialText} · 卡背已为你留白` : '卡背已为你留白',
        tone: 'success',
        icon: '✦',
      });
    }
  };

  // 记忆铸卡完成回调（同时支持首次收藏与已收藏卡编辑记忆）
  const handleCastingComplete = async (result: MemoryCastingResult) => {
    if (!instance || !card) return;
    const wasAlreadyCollected = instance.status === 'COLLECTED';

    const collected = await CollectionRepository.collectInstance(instance.instanceId, {
      memoryText: result.memoryText ?? '',
      memoryPhotoUri: result.memoryPhotoUri ?? '',
    });

    const latestMem = await MemoryRepository.getMemoryByInstanceId(instance.instanceId);
    setMemoryRecord(latestMem || null);
    setCastingVisible(false);

    if (collected) {
      setInstance(collected);
      setIsPolaroidMode(true);
      setPolaroidEffectActive(true);
      if (polaroidTimerRef.current) clearTimeout(polaroidTimerRef.current);
      polaroidTimerRef.current = setTimeout(() => setPolaroidEffectActive(false), 850);

      await applyArchivalBackTexture(card, collected, latestMem || null, true);

      if (!wasAlreadyCollected) {
        const settlement = CollectionRepository.consumeLastUnsealSettlement();
        if (settlement && (settlement.xpGained > 0 || settlement.newlyUnlocked.length > 0)) {
          setSettlementBanner(settlement);
        }
        const serialText = formatPersonalSerial(collected.personalSerialNumber);
        showNotice({
          title: '记忆铸卡完成 ✦',
          subtitle: serialText
            ? `${serialText} 已稳稳收进卡册`
            : '奇遇已正式收录入册',
          tone: 'success',
          icon: '✦',
        });
      } else {
        showNotice({
          title: '卡背记忆已更新',
          subtitle: latestMem ? '已镌刻到卡片背面' : '已恢复干净留白卡背',
          tone: 'success',
        });
      }
    }
  };

  // 独立删除记忆：仅删除 MemoryRecord，绝不删除已收藏卡片实例
  const executeDeleteMemory = async () => {
    if (!instance || !card) return;
    const deleted = await MemoryRepository.deleteMemory(instance.instanceId);
    if (deleted) {
      setMemoryRecord(null);
      if (isPolaroidMode) {
        await applyArchivalBackTexture(card, instance, null, false);
      }
      showNotice({
        title: '这段记忆已删除',
        subtitle: '卡片仍保留在你的卡册中，卡背已恢复留白纸面',
        tone: 'info',
      });
    }
  };

  const handleDeleteMemory = () => {
    if (!memoryRecord) return;
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm('仅删除这张卡的个人记忆文字/照片，卡片本身仍会完好保留在卡册中。确认删除吗？')) {
        void executeDeleteMemory();
      }
      return;
    }
    Alert.alert(
      '删除这段个人记忆',
      '仅删除卡片背面的文字与照片记录，卡片本身与收藏序号仍会完好保留在你的卡册中。',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '确认删除记忆',
          style: 'destructive',
          onPress: () => void executeDeleteMemory(),
        },
      ]
    );
  };

  const handleTogglePolaroid = async () => {
    if (!card || !instance) return;
    void triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    const nextMode = !isPolaroidMode;
    setIsPolaroidMode(nextMode);

    setPolaroidEffectActive(true);
    if (polaroidTimerRef.current) clearTimeout(polaroidTimerRef.current);
    polaroidTimerRef.current = setTimeout(() => {
      setPolaroidEffectActive(false);
    }, 850);

    if (nextMode) {
      await applyArchivalBackTexture(card, instance, memoryRecord, true);
    } else if (tcgCardRef.current) {
      const defaultBack = resolveDefaultBackUri(card.backLiningImage);
      if (defaultBack) {
        await tcgCardRef.current.updateBackTexture(defaultBack);
      }
    }
  };

  const getFormattedDate = () => {
    const now = new Date();
    const dayNames = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    return `${now.getMonth() + 1}月${now.getDate()}日  ${dayNames[now.getDay()]}`;
  };

  if (loading) {
    return (
      <View style={[styles.screen, styles.center, { backgroundColor: colors.bg }]}>
        <FullscreenThemeBackground />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>卡片加载中…</Text>
      </View>
    );
  }

  if (!card || (!instance && !isUnownedPreview)) {
    return (
      <View style={[styles.screen, styles.center, { backgroundColor: colors.bg }]}>
        <FullscreenThemeBackground />
        <Text
          style={[
            styles.loadingText,
            { color: colors.textPrimary, marginBottom: 8, fontSize: 16, fontWeight: '700' },
          ]}
        >
          未找到该卡片记录
        </Text>
        <Text style={[styles.loadingText, { color: colors.textSecondary, marginBottom: 20, fontSize: 13 }]}>
          卡片可能已被移除或编号不存在
        </Text>
        <TouchableOpacity
          style={[
            styles.closeButton,
            { backgroundColor: colors.surface, borderColor: colors.border, paddingHorizontal: 18, width: 'auto' },
          ]}
          onPress={handleSafeBack}
          activeOpacity={0.75}
        >
          <Text style={[styles.closeText, { color: colors.textPrimary }]}>← 返回</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const status = instance?.status;
  const isCollected = !isUnownedPreview && status === 'COLLECTED';
  const isCompletedPendingCast = !isUnownedPreview && status === 'COMPLETED';
  const isSealedVisual = isUnownedPreview ? true : !isCollected;
  const memoryStatus = deriveMemoryStatus(memoryRecord);
  const personalSerialLabel = formatPersonalSerial(instance?.personalSerialNumber);
  const recordDate = formatIsoDateStamp(
    memoryRecord?.updatedAt || instance?.collectedAt || instance?.completedAt || instance?.obtainedAt
  );
  const surfaceBg = colors.surface;

  const effectiveSafetyNote =
    card.safetyNotes ||
    (card.requiresStrangerInteraction
      ? '若此刻不想与陌生人交流，可直接采用下方的独处平替，或零惩罚换一张卡。'
      : card.requiresPurchase
      ? '本卡含可选轻消费，你可以随时选用零预算替代方案，无需勉强。'
      : '');

  const statusBadgeText = isUnownedPreview
    ? '未收录图鉴预览'
    : status === 'COLLECTED'
    ? personalSerialLabel
      ? `✦ 已收藏 · ${personalSerialLabel}`
      : '✦ 已收藏入册'
    : status === 'COMPLETED'
    ? '✦ 已完成 · 待铸卡收藏'
    : status === 'ACTIVE'
    ? '进行中 · 奇遇体验'
    : '待接受 · 生活邀请';

  const renderCardStage = () => (
    <View style={styles.cosmicCardStage}>
      <View style={styles.groundRingWrapper}>
        <GroundEnergyRing width={cardWidth * 1.08} height={85} />
      </View>

      <View style={styles.holoCardContainer}>
        <TcgHoloCard
          ref={tcgCardRef}
          card={card}
          isSealed={isSealedVisual}
          enableSectorUnseal={!isUnownedPreview && !isCollected}
          tier={currentTier}
          cardWidth={cardWidth}
          initialParameters={
            equippedRim !== 'default' ? { rimColor: equippedRim as RimColorType } : undefined
          }
          onUnseal={() => {
            void triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);
          }}
          onUnsealComplete={() => {
            void handleStartCompleteFlow();
          }}
        />
        {Platform.OS === 'web' && polaroidEffectActive && !reduceMotion && (
          <div className="polaroid-sparkle-sweep" />
        )}
      </View>

      <View style={styles.holoHintRow}>
        <Text style={[styles.holoHintSparkle, { color: colors.gold }]}>✧</Text>
        <Text style={[styles.holoHintText, { color: colors.textSecondary }]}>
          {isUnownedPreview
            ? '尚未拆到这张卡 · 回到首页拆包即可遇见它'
            : isCollected
            ? isPolaroidMode
              ? '轻触翻转查看你的专属手账卡背'
              : '拖动斜看 2.5D 全息层次 · 轻触翻看卡背'
            : '点击下方「我完成啦」或长按左下角扇形进入记忆铸卡'}
        </Text>
        <Text style={[styles.holoHintSparkle, { color: colors.gold }]}>✧</Text>
      </View>
    </View>
  );

  const renderCollectedToolbar = () => {
    if (!isCollected || !instance) return null;
    return (
      <View style={styles.cardFloatingToolbar}>
        <TouchableOpacity
          style={[
            styles.floatingPillBtn,
            {
              backgroundColor: colors.surface,
              borderColor: isPolaroidMode ? colors.gold : colors.border,
            },
          ]}
          onPress={() => void handleTogglePolaroid()}
          activeOpacity={0.8}
        >
          <Text
            style={[
              styles.floatingPillLabel,
              { color: isPolaroidMode ? colors.gold : colors.textPrimary },
            ]}
          >
            {isPolaroidMode ? '查看卡背手账' : '翻看卡背印记'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.floatingPillBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
          onPress={() => {
            void triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
            setCastingVisible(true);
          }}
          activeOpacity={0.8}
        >
          <Text style={[styles.floatingPillLabel, { color: colors.textPrimary }]}>
            {memoryStatus === 'NONE' ? '补充这段记忆' : '编辑记忆'}
          </Text>
        </TouchableOpacity>

        {memoryStatus !== 'NONE' && (
          <TouchableOpacity
            style={[
              styles.floatingPillBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            onPress={handleDeleteMemory}
            activeOpacity={0.8}
          >
            <Text style={[styles.floatingPillLabel, { color: colors.textSecondary }]}>
              删除记忆
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[
            styles.floatingPillBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
          onPress={() => {
            void triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
            setShareModalVisible(true);
          }}
          activeOpacity={0.8}
        >
          <Text style={[styles.floatingPillLabel, { color: colors.textPrimary }]}>
            生成海报
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderActionConsole = (compact: boolean) => (
    <View
      style={[
        compact ? styles.mobileConsoleCard : styles.desktopRightConsole,
        { backgroundColor: surfaceBg, borderColor: colors.border },
      ]}
    >
      <View style={styles.consoleMetaRow}>
        <Text style={[styles.consoleCode, { color: colors.accent }]}>
          {card.cardCode} · {card.rarityTag || 'SR'}
        </Text>
        <View
          style={[
            styles.consoleStatePill,
            {
              backgroundColor: colors.surfaceSecondary,
              borderColor: isCollected ? colors.gold : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.consoleStateText,
              { color: isCollected ? colors.gold : colors.textPrimary },
            ]}
          >
            {statusBadgeText}
          </Text>
        </View>
      </View>

      <Text style={[styles.consoleTitle, { color: colors.textPrimary }]}>
        {card.title}
      </Text>
      <Text style={[styles.consoleTaskTitle, { color: colors.textPrimary }]}>
        {card.taskTitle.replace(/\n/g, ' ')}
      </Text>
      <Text style={[styles.consoleTaskDesc, { color: colors.textSecondary }]}>
        {card.taskDescription}
      </Text>

      {/* 安全边界提示与低电量平替方案 */}
      {(effectiveSafetyNote || card.fallbackPlan || (card.alternatives && card.alternatives.length > 0)) && (
        <View
          style={[
            styles.fallbackBox,
            { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
          ]}
        >
          {card.fallbackPlan ? (
            <Text style={[styles.fallbackText, { color: colors.textPrimary }]}>
              低电量平替：{card.fallbackPlan}
            </Text>
          ) : null}
          {card.alternatives && card.alternatives.length > 0 ? (
            <Text style={[styles.fallbackSubText, { color: colors.textSecondary }]}>
              备选替代：{card.alternatives.join(' / ')}
            </Text>
          ) : null}
          {effectiveSafetyNote ? (
            <Text style={[styles.fallbackSubText, { color: colors.textSecondary }]}>
              温柔提醒：{effectiveSafetyNote}
            </Text>
          ) : null}
        </View>
      )}

      {/* 已收藏卡的真实手账记忆预览（绝无假文案） */}
      {isCollected && (
        <View
          style={[
            styles.memoryPreviewCard,
            { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
          ]}
        >
          <View style={styles.memoryPreviewHeader}>
            <Text style={[styles.memoryPreviewEyebrow, { color: colors.accent }]}>
              {memoryStatus === 'NONE'
                ? '卡背印记 · 留白纸面'
                : '卡背手账记忆（仅自己可见）'}
            </Text>
            <Text style={[styles.memoryPreviewDate, { color: colors.textSecondary }]}>
              {recordDate}
            </Text>
          </View>
          {memoryRecord?.text ? (
            <Text style={[styles.memoryPreviewBody, { color: colors.textPrimary }]}>
              {memoryRecord.text}
            </Text>
          ) : memoryRecord?.photoUri ? (
            <Text style={[styles.memoryPreviewBody, { color: colors.textSecondary }]}>
              已收藏一张此刻的照片在卡背，翻转即可查看。
            </Text>
          ) : (
            <Text style={[styles.memoryPreviewBody, { color: colors.textSecondary }]}>
              这一刻以安静的留白形式收进卡册；你随时可以点「补充这段记忆」写下一句话或放一张照片。
            </Text>
          )}
        </View>
      )}

      <Text style={[styles.consoleQuote, { color: colors.gold }]}>
        「{card.quote}」
      </Text>

      {settlementBanner && (
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => setSettlementBanner(null)}
          style={[
            styles.settlementBanner,
            {
              backgroundColor: colors.surfaceSecondary,
              borderColor: colors.gold,
              marginHorizontal: 0,
              marginBottom: 12,
            },
          ]}
        >
          <Text style={[styles.settlementTitle, { color: colors.gold }]}>
            ✦ 已正式收进卡册 · 获得 +{settlementBanner.xpGained} XP
            {settlementBanner.levelUp ? ` 🎉 升级至 Lv.${settlementBanner.levelInfo.level}` : ''}
          </Text>
          {settlementBanner.newlyUnlocked.length > 0 && (
            <Text style={[styles.settlementSub, { color: colors.textPrimary }]}>
              🏆 解锁成就：{settlementBanner.newlyUnlocked.map((a) => `「${a.title}」`).join(' ')}
            </Text>
          )}
        </TouchableOpacity>
      )}

      {/* 按真实状态展示操作按钮 */}
      {isUnownedPreview ? (
        <View style={styles.stateActionStack}>
          <TouchableOpacity
            style={[styles.primaryStateBtn, { backgroundColor: colors.textPrimary }]}
            onPress={() => router.replace('/(tabs)' as any)}
            activeOpacity={0.85}
          >
            <Text style={[styles.primaryStateBtnText, { color: colors.surface }]}>
              回首页拆包遇见这张卡 →
            </Text>
          </TouchableOpacity>
        </View>
      ) : status === 'SEALED' ? (
        <View style={styles.stateActionStack}>
          <TouchableOpacity
            style={[styles.primaryStateBtn, { backgroundColor: colors.textPrimary }]}
            onPress={() => void handleAcceptQuest()}
            activeOpacity={0.85}
          >
            <Text style={[styles.primaryStateBtnText, { color: colors.surface }]}>
              接受这个小奇遇
            </Text>
          </TouchableOpacity>

          <View style={styles.secondaryActionRow}>
            <TouchableOpacity
              style={[
                styles.secondaryStateBtn,
                { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
              ]}
              onPress={() => void handleStartCompleteFlow()}
              activeOpacity={0.8}
            >
              <Text style={[styles.secondaryStateBtnText, { color: colors.textPrimary }]}>
                我完成啦 ✦
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.secondaryStateBtn,
                { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
              ]}
              onPress={() => void handleSwapQuest()}
              disabled={swapping}
              activeOpacity={0.8}
            >
              <Text style={[styles.secondaryStateBtnText, { color: colors.textSecondary }]}>
                {swapping ? '更换中…' : '换一个合适任务'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : status === 'ACTIVE' ? (
        <View style={styles.stateActionStack}>
          <TouchableOpacity
            style={[styles.primaryStateBtn, { backgroundColor: colors.textPrimary }]}
            onPress={() => void handleStartCompleteFlow()}
            activeOpacity={0.85}
          >
            <Text style={[styles.primaryStateBtnText, { color: colors.surface }]}>
              我完成啦 · 进入记忆铸卡 ✦
            </Text>
          </TouchableOpacity>

          <View style={styles.secondaryActionRow}>
            <TouchableOpacity
              style={[
                styles.secondaryStateBtn,
                { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
              ]}
              onPress={() => void handleDeferQuest()}
              activeOpacity={0.8}
            >
              <Text style={[styles.secondaryStateBtnText, { color: colors.textPrimary }]}>
                稍后再做
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.secondaryStateBtn,
                { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
              ]}
              onPress={() => void handleSwapQuest()}
              disabled={swapping}
              activeOpacity={0.8}
            >
              <Text style={[styles.secondaryStateBtnText, { color: colors.textSecondary }]}>
                {swapping ? '更换中…' : '换一个合适任务'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : isCompletedPendingCast ? (
        <View style={styles.stateActionStack}>
          <TouchableOpacity
            style={[styles.primaryStateBtn, { backgroundColor: colors.textPrimary }]}
            onPress={() => setCastingVisible(true)}
            activeOpacity={0.85}
          >
            <Text style={[styles.primaryStateBtnText, { color: colors.surface }]}>
              进入记忆铸卡并收藏 ✦
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.secondaryStateBtnFull,
              { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
            ]}
            onPress={() => void handleQuickCollectWithoutMemory()}
            activeOpacity={0.8}
          >
            <Text style={[styles.secondaryStateBtnText, { color: colors.textSecondary }]}>
              先不记录，直接收进卡册
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.stateActionStack}>
          {renderCollectedToolbar()}
          <ShinyPillButton
            label="翻转卡背 / 卡面 ↺"
            onPress={() => {
              void triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
              if (!isPolaroidMode) {
                void handleTogglePolaroid();
              } else {
                tcgCardRef.current?.flipCard();
              }
            }}
            style={styles.desktopMainBtn}
          />
        </View>
      )}
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      <FullscreenThemeBackground />

      {isDark && (
        <>
          <PrismBeam />
          <CosmicParticles particleCount={38} />
        </>
      )}

      {/* Top Bar */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: Math.max(insets.top, 14),
            maxWidth: isDesktop ? 1080 : undefined,
            width: '100%',
            alignSelf: 'center',
          },
        ]}
      >
        <View style={styles.revealTopBar}>
          <View style={styles.leftNavGroup}>
            <TouchableOpacity
              style={[
                styles.closeButton,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
              onPress={handleSafeBack}
              activeOpacity={0.75}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={[styles.closeText, { color: colors.textPrimary }]}>←</Text>
            </TouchableOpacity>

            <View style={styles.brandDateGroup}>
              <View style={styles.brandBubbleRow}>
                <View style={[styles.lifePackBubble, { backgroundColor: colors.brand, borderColor: colors.border }]}>
                  <Text style={[styles.lifePackText, { color: isDark ? '#1A202F' : '#FFFFFF' }]}>
                    LIFE PACK
                  </Text>
                </View>
                <Text style={{ color: colors.gold, fontSize: 13, marginLeft: 6, letterSpacing: 2 }}>✧</Text>
              </View>
              <Text style={[styles.dateSubtitleText, { color: colors.textSecondary }]}>
                {getFormattedDate()}
              </Text>
            </View>
          </View>

          <View style={styles.unlockGroup}>
            <View style={styles.unlockTextWrapper}>
              <Text style={[styles.unlockText, { color: colors.textPrimary }]}>
                {isUnownedPreview
                  ? '图鉴预览'
                  : isCollected
                  ? personalSerialLabel || '已收藏纪念'
                  : '今日奇遇详情'}
              </Text>
              <View style={{ width: 64, height: 1.5, backgroundColor: colors.gold, marginTop: 3, borderRadius: 1 }} />
            </View>
            <View style={styles.catWithSparkles}>
              <DoodleCat size={24} color={colors.textPrimary} />
              <DoodleSparkle size={10} color={colors.gold} style={styles.catSparkle1} />
            </View>
          </View>
        </View>
      </View>

      {isDesktop ? (
        <ScrollView contentContainerStyle={styles.desktopScroll} showsVerticalScrollIndicator={false}>
          <View style={styles.desktopSplitContainer}>
            <View style={styles.desktopLeftStage}>{renderCardStage()}</View>
            {renderActionConsole(false)}
          </View>
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.mobileScrollContent,
            { paddingBottom: Math.max(insets.bottom, 24) + 20 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {renderCardStage()}
          {renderActionConsole(true)}

          <TouchableOpacity onPress={handleSafeBack} activeOpacity={0.75} style={styles.albumLinkBtn}>
            <Text style={[styles.albumLinkText, { color: colors.textSecondary }]}>
              {isFromAlbum ? '← 返回卡册' : '← 返回上一页'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {instance && (
        <MemoryCastingStage
          visible={castingVisible}
          card={card}
          instance={instance}
          initialText={memoryRecord?.text || ''}
          initialPhotoUri={memoryRecord?.photoUri || ''}
          nextSerialNumber={instance.personalSerialNumber || nextSerialPreview}
          onClose={() => setCastingVisible(false)}
          onComplete={handleCastingComplete}
        />
      )}

      {instance && isCollected && (
        <SharePosterModal
          visible={shareModalVisible}
          card={card}
          instance={instance}
          userNote={memoryRecord?.text || ''}
          recordDate={recordDate}
          onClose={() => setShareModalVisible(false)}
        />
      )}

      {Platform.OS === 'web' && (
        <style>{`
          .polaroid-sparkle-sweep {
            position: absolute;
            inset: -4px;
            pointer-events: none;
            background: linear-gradient(135deg, rgba(253, 224, 71, 0) 0%, rgba(253, 224, 71, 0.42) 45%, rgba(124, 212, 232, 0.48) 55%, rgba(253, 224, 71, 0) 100%);
            filter: blur(10px);
            animation: sweepAnim 0.85s cubic-bezier(0.16, 1, 0.3, 1) forwards;
            z-index: 50;
            border-radius: 20px;
          }
          @keyframes sweepAnim {
            0% { transform: translateY(-100%) rotate(15deg); opacity: 0; }
            30% { opacity: 1; }
            100% { transform: translateY(120%) rotate(15deg); opacity: 0; }
          }
        `}</style>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    overflow: 'hidden',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '500',
  },
  topBar: {
    paddingHorizontal: 16,
    paddingBottom: 6,
    zIndex: 50,
  },
  revealTopBar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  leftNavGroup: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  closeButton: {
    minWidth: componentSizes.minTouchTarget,
    minHeight: componentSizes.minTouchTarget,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontSize: 18,
    fontWeight: '700',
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
    borderWidth: 1,
  },
  lifePackText: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  dateSubtitleText: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 5,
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
    fontSize: 12.5,
    fontWeight: '700',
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
  mobileScrollContent: {
    paddingHorizontal: 18,
    paddingTop: 10,
    alignItems: 'center',
    gap: 14,
  },
  cosmicCardStage: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    zIndex: 35,
  },
  groundRingWrapper: {
    position: 'absolute',
    bottom: 22,
    zIndex: 1,
  },
  holoCardContainer: {
    zIndex: 10,
    marginBottom: 4,
  },
  holoHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
    zIndex: 20,
    paddingHorizontal: 16,
  },
  holoHintSparkle: {
    fontSize: 11,
  },
  holoHintText: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  cardFloatingToolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 6,
  },
  floatingPillBtn: {
    minHeight: 38,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingPillLabel: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  mobileConsoleCard: {
    width: '100%',
    maxWidth: 480,
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
  },
  desktopScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 20,
    paddingHorizontal: 24,
  },
  desktopSplitContainer: {
    maxWidth: 1060,
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 36,
  },
  desktopLeftStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  desktopRightConsole: {
    flex: 1,
    maxWidth: 480,
    borderRadius: 24,
    borderWidth: 1,
    padding: 24,
  },
  consoleMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  consoleCode: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  consoleStatePill: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  consoleStateText: {
    fontSize: 11,
    fontWeight: '800',
  },
  consoleTitle: {
    fontSize: 22,
    fontWeight: '900',
    marginBottom: 6,
  },
  consoleTaskTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    lineHeight: 22,
    marginBottom: 6,
  },
  consoleTaskDesc: {
    fontSize: 13.5,
    lineHeight: 21,
    marginBottom: 12,
  },
  fallbackBox: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 10,
    marginBottom: 12,
    gap: 5,
  },
  fallbackText: {
    fontSize: 12.5,
    lineHeight: 19,
    fontWeight: '600',
  },
  fallbackSubText: {
    fontSize: 12,
    lineHeight: 18,
  },
  memoryPreviewCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 13,
    marginBottom: 12,
    gap: 6,
  },
  memoryPreviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  memoryPreviewEyebrow: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  memoryPreviewDate: {
    fontSize: 11,
    fontWeight: '600',
  },
  memoryPreviewBody: {
    fontSize: 13,
    lineHeight: 20,
  },
  consoleQuote: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 16,
  },
  settlementBanner: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1.2,
    alignItems: 'center',
  },
  settlementTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  settlementSub: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 3,
    textAlign: 'center',
  },
  stateActionStack: {
    gap: 10,
  },
  primaryStateBtn: {
    minHeight: componentSizes.buttonPrimaryHeight,
    borderRadius: componentSizes.buttonPrimaryRadius,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  primaryStateBtnText: {
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  secondaryActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryStateBtn: {
    flex: 1,
    minHeight: componentSizes.buttonSecondaryHeight,
    borderRadius: componentSizes.buttonSecondaryRadius,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  secondaryStateBtnFull: {
    minHeight: componentSizes.buttonSecondaryHeight,
    borderRadius: componentSizes.buttonSecondaryRadius,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryStateBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  desktopMainBtn: {
    width: '100%',
  },
  albumLinkBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    minHeight: componentSizes.minTouchTarget,
  },
  albumLinkText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
