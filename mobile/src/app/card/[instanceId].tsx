import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  useWindowDimensions,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { CardRepository } from '../../services/CardRepository';
import { CollectionRepository } from '../../services/CollectionRepository';
import { MemoryRepository } from '../../services/MemoryRepository';
import { AnalyticsService } from '../../services/AnalyticsService';
import {
  CardDefinition,
  EVENT_MATERIAL_STYLES,
  SEASONAL_MATERIAL_STYLE,
  SeriesDefinition,
  UserCardInstance,
} from '../../types/card';
import { MemoryRecord, formatPersonalSerial } from '../../types/memory';
import { TcgHoloCard, TcgHoloCardRef } from '../../components/TcgHoloCard';
import { StaticCardView } from '../../components/StaticCardView';
import { NebulaCardBackdrop } from '../../components/NebulaCardBackdrop';
import { GoldWaxSeal } from '../../components/GoldWaxSeal';
import { renderPolaroidTexture } from '../../utils/renderPolaroidTexture';
import Svg, { Path } from 'react-native-svg';
import { LAUREL_BRANCH_PATHS } from '../../utils/mindstoneVectors';
import {
  MemoryCastingStage,
  type MemoryCastingResult,
} from '../../components/MemoryCastingStage';
import { SharePosterModal } from '../../components/SharePosterModal';
import { Series3DRewardModal } from '../../components/Series3DRewardModal';
import { SettingsRepository } from '../../services/SettingsRepository';
import { showNotice } from '../../services/NoticeService';
import { MicroSound } from '../../services/MicroSoundService';
import type { CardBackMemorySnapshot } from '../../core/tcgTypes';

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

/**
 * LIFE PACK V3.0 — 全屏星云大卡赏玩与启封页（对齐图 2 mymind & 网站设计.mp4）：
 * - 整屏由当前卡片原画高斯模糊 + 慢速旋转星云包裹，彻底告别白框拼贴感；
 * - 卡片占据屏幕绝对视觉焦点，支持 2.5D 倾斜与 180° 翻转查看拍立得档案卡背；
 * - 「完成一件事就很好」直接触发 PicoCam 吐片显影与星尘鎏光入卡仪式。
 */
export default function CardDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: winWidth } = useWindowDimensions();
  const safeW = Math.max(320, winWidth || 390);
  const isDesktop = safeW >= 900;
  const cardWidth = isDesktop ? 344 : Math.min(Math.round(safeW * 0.78), 312);
  const cardHeight = Math.round(cardWidth * (4 / 3));

  const { instanceId, from, openCast } = useLocalSearchParams<{
    instanceId: string;
    from?: string;
    openCast?: string;
  }>();
  const isFromAlbum = from === 'album';

  const [instance, setInstance] = useState<UserCardInstance | null>(null);
  const [card, setCard] = useState<CardDefinition | null>(null);
  const [memoryRecord, setMemoryRecord] = useState<MemoryRecord | null>(null);
  const [isUnownedPreview, setIsUnownedPreview] = useState(false);
  const [nextSerialPreview, setNextSerialPreview] = useState<number>(1);
  const [loading, setLoading] = useState(true);

  const [isBackShown, setIsBackShown] = useState(false);
  const [gyroEnabled, setGyroEnabled] = useState(false);
  const [waxStampPlayKey, setWaxStampPlayKey] = useState(0);
  const [showLiveWaxStamp, setShowLiveWaxStamp] = useState(false);
  const [trayExpanded, setTrayExpanded] = useState(false);
  const [castingVisible, setCastingVisible] = useState(false);
  const [shareModalVisible, setShareModalVisible] = useState(false);
  const [unlockedSeriesModal, setUnlockedSeriesModal] = useState<SeriesDefinition | null>(
    null
  );

  const tcgCardRef = useRef<TcgHoloCardRef | null>(null);
  const autoOpenedCastRef = useRef(false);

  const loadData = useCallback(async () => {
    if (!instanceId) {
      setLoading(false);
      return;
    }
    try {
      const allInstances = await CollectionRepository.getUserCardInstances();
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

      if (cardDef) {
        void AnalyticsService.track('card_detail_viewed', {
          cardId: cardDef.id,
          editionType: cardDef.editionType,
          owned: !unowned,
        });
      }

      if (inst) {
        const mem = await MemoryRepository.getMemoryByInstanceId(inst.instanceId);
        setMemoryRecord(mem || null);
      } else {
        setMemoryRecord(null);
      }
    } catch (err) {
      console.warn('[CardDetail] load failed:', err);
    } finally {
      setLoading(false);
    }
  }, [instanceId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (
      openCast === '1' &&
      !autoOpenedCastRef.current &&
      instance &&
      card &&
      instance.status !== 'COLLECTED' &&
      instance.status !== 'SKIPPED'
    ) {
      autoOpenedCastRef.current = true;
      setCastingVisible(true);
    }
  }, [openCast, instance, card]);

  const triggerHaptic = useCallback(
    async (style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
      if (Platform.OS === 'web') return;
      try {
        const settings = await SettingsRepository.getSettings();
        if (settings.hapticsEnabled) {
          await Haptics.impactAsync(style);
        }
      } catch {
        // ignore
      }
    },
    []
  );

  const handleSafeBack = useCallback(() => {
    void triggerHaptic();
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
  }, [router, isFromAlbum, triggerHaptic]);

  const buildBackSnapshot = useCallback(
    (
      c: CardDefinition,
      inst: UserCardInstance,
      mem: MemoryRecord | null
    ): CardBackMemorySnapshot => ({
      editionLabel:
        c.editionType === 'seasonal'
          ? `时节限定 · ${c.seasonalLabel || SEASONAL_MATERIAL_STYLE.label}`
          : EVENT_MATERIAL_STYLES[c.eventCategory]?.label || '日常小事',
      dateText: formatIsoDateStamp(
        mem?.updatedAt || inst.collectedAt || inst.completedAt || inst.obtainedAt
      ),
      personalSerialText: formatPersonalSerial(inst.personalSerialNumber),
      noteText: mem?.text,
      photoUrl: mem?.photoUri,
      locationText: mem?.locationText,
    }),
    []
  );

  const syncWebBackTexture = useCallback(
    async (c: CardDefinition, inst: UserCardInstance, mem: MemoryRecord | null) => {
      if (Platform.OS !== 'web' || !tcgCardRef.current) return;
      const snap = buildBackSnapshot(c, inst, mem);
      const texture = await renderPolaroidTexture({
        photoUrl: snap.photoUrl,
        cardTitle: c.title,
        cardCode: c.cardCode,
        editionLabel: snap.editionLabel,
        dateText: snap.dateText || formatIsoDateStamp(),
        noteText: snap.noteText || '',
        locationText: snap.locationText,
        personalSerialText: snap.personalSerialText,
        sealText: '鎏金火漆已印',
        theme: c.editionType === 'seasonal' ? 'midnight' : 'classic',
        showGoldWaxSeal: true,
      });
      if (texture) {
        await tcgCardRef.current.updateBackTexture(texture);
      }
    },
    [buildBackSnapshot]
  );

  useEffect(() => {
    if (card && instance && instance.status === 'COLLECTED' && Platform.OS === 'web') {
      void syncWebBackTexture(card, instance, memoryRecord);
    }
  }, [card, instance, memoryRecord, syncWebBackTexture]);

  const handleToggleFlipBack = async () => {
    if (!tcgCardRef.current || !card || !instance) return;
    MicroSound.tick();
    void triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);

    if (Platform.OS === 'web' && !isBackShown && instance.status === 'COLLECTED') {
      await syncWebBackTexture(card, instance, memoryRecord);
    }

    tcgCardRef.current.flipCard();
    const nextBack = !isBackShown;
    setIsBackShown(nextBack);
    if (!nextBack) {
      setShowLiveWaxStamp(false);
    }
    if (nextBack) {
      void AnalyticsService.track('card_flipped_to_back', {
        cardId: card.id,
        hasMemory: Boolean(memoryRecord?.text || memoryRecord?.photoUri),
      });
    }
  };

  const handleToggleGyro = async () => {
    if (!tcgCardRef.current) return;
    MicroSound.tick();
    if (gyroEnabled) {
      tcgCardRef.current.disableGyroscope();
      setGyroEnabled(false);
      showNotice({
        title: '已切换为手势自由旋转',
        subtitle: '手指拖动卡面可 360° 赏玩 2.5D 景深',
        tone: 'info',
      });
      return;
    }
    const ok = await tcgCardRef.current.enableGyroscope();
    setGyroEnabled(ok);
    showNotice({
      title: ok ? '陀螺仪 2.5D 倾斜已开启' : '当前设备已启用自由触控旋转',
      subtitle: ok ? '轻晃手机即可感受立体分层与全息折光' : '手指拖动卡面即可自由旋转 2.5D 景深',
      tone: 'info',
    });
  };

  const handleAcceptTask = async () => {
    if (!instance) return;
    MicroSound.tick();
    void triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    const updated = await CollectionRepository.acceptTask(instance.instanceId);
    if (updated) {
      setInstance(updated);
      showNotice({
        title: '已接受今日小事',
        subtitle: '按自己的节奏去体验，完成后随时留影启封',
        tone: 'info',
      });
    }
  };

  const handleStartUnseal = async () => {
    if (!instance) return;
    MicroSound.tick();
    void triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    if (instance.status === 'SEALED' || instance.status === 'ACTIVE') {
      const unlocked = await CollectionRepository.unlockMemory(instance.instanceId);
      if (unlocked) setInstance(unlocked);
    }
    setCastingVisible(true);
  };

  const handleSkipTask = async () => {
    if (!instance) return;
    MicroSound.tick();
    const updated = await CollectionRepository.skipTask(instance.instanceId);
    if (updated) {
      setInstance(updated);
      showNotice({
        title: '今天先留白休息',
        subtitle: '零扣分、无惩罚，明天再拆新的一包',
        tone: 'info',
      });
    }
  };

  const handleCompleteCasting = async (result: MemoryCastingResult) => {
    if (!instance || !card) return;
    const collected = await CollectionRepository.collectInstance(instance.instanceId, {
      memoryText: result.memoryText,
      memoryPhotoUri: result.memoryPhotoUri,
      locationText: result.locationText,
    });
    setCastingVisible(false);

    if (collected) {
      setInstance(collected);
      const latestMem = await MemoryRepository.getMemoryByInstanceId(collected.instanceId);
      setMemoryRecord(latestMem || null);
      if (Platform.OS === 'web') {
        await syncWebBackTexture(card, collected, latestMem || null);
      }

      // 解封并记录素材后：自动翻至卡背并在左下角触发 Airbnb 3D 鎏金火漆盖章动效！
      if (tcgCardRef.current && !isBackShown) {
        tcgCardRef.current.flipCard();
        setIsBackShown(true);
      }
      setWaxStampPlayKey((k) => k + 1);
      setShowLiveWaxStamp(true);

      const serialText = formatPersonalSerial(collected.personalSerialNumber);
      showNotice({
        title: '完成一件事就很好 ✦',
        subtitle: serialText
          ? `${serialText} · 24K 鎏金火漆已印入卡背左下角`
          : '24K 鎏金火漆已印入卡背左下角',
        tone: 'success',
      });

      const newlyUnlockedSeries = CollectionRepository.consumeNewlyUnlockedSeries();
      if (newlyUnlockedSeries) {
        setTimeout(() => setUnlockedSeriesModal(newlyUnlockedSeries), 450);
      }
    }
  };

  const handleDeleteMemory = async () => {
    if (!instance || !card) return;
    await MemoryRepository.deleteMemory(instance.instanceId);
    setMemoryRecord(null);
    if (Platform.OS === 'web') {
      await syncWebBackTexture(card, instance, null);
    }
    showNotice({
      title: '已删除这段个人记忆',
      subtitle: '卡片收藏状态与个人序号完好保留',
      tone: 'info',
    });
  };

  const handleTogglePhysicalInterest = async () => {
    if (!instance) return;
    MicroSound.tick();
    const updated = await CollectionRepository.togglePhysicalCardInterest(
      instance.instanceId
    );
    if (updated) {
      setInstance(updated);
      showNotice({
        title: updated.physicalCardInterested
          ? '已记录你的实体闪卡期待'
          : '已取消实体闪卡标记',
        subtitle: '仅作为产品制作参考，不会有任何打扰',
        tone: 'info',
      });
    }
  };

  if (loading) {
    return (
      <View style={[styles.screen, styles.centerBox]}>
        <ActivityIndicator size="small" color="#FFFFFF" />
      </View>
    );
  }

  if (!card) {
    return (
      <View style={[styles.screen, styles.centerBox]}>
        <Text style={styles.emptyText}>未找到这张卡片</Text>
        <TouchableOpacity onPress={handleSafeBack} style={styles.glassPillSm}>
          <Text style={styles.glassPillSmText}>返回</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isSeasonal = card.editionType === 'seasonal';
  const editionMeta = isSeasonal
    ? `时节限定 · ${card.seasonalLabel || SEASONAL_MATERIAL_STYLE.label}`
    : `日常小事 · ${EVENT_MATERIAL_STYLES[card.eventCategory]?.label || '自我'}`;

  const isCollected = instance?.status === 'COLLECTED';
  const backSnapshot =
    instance && isCollected ? buildBackSnapshot(card, instance, memoryRecord) : undefined;

  return (
    <View style={styles.screen}>
      {/* 全屏原画高斯模糊 + 慢速旋转星云背景（未拥有时使用柔和中灰星云防剧透） */}
      <NebulaCardBackdrop
        card={isUnownedPreview ? null : card}
        tintHex="#757D8F"
        intensity="normal"
      />

      {/* Top Bar */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 14) }]}>
        <TouchableOpacity
          style={styles.glassCircle}
          onPress={handleSafeBack}
          activeOpacity={0.75}
        >
          <Text style={styles.backGlyph}>‹</Text>
        </TouchableOpacity>

        <View style={styles.topCenter}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Svg width={14} height={22} viewBox="0 0 36 56">
              {LAUREL_BRANCH_PATHS.map((d, i) => (
                <Path key={i} d={d} fill="rgba(255,255,255,0.90)" />
              ))}
            </Svg>
            <View style={{ alignItems: 'center' }}>
              <Text style={styles.topEyebrow} numberOfLines={1}>
                {isUnownedPreview
                  ? 'UNCOLLECTED · MYSTERY'
                  : isSeasonal
                  ? 'SEASONAL ARCHIVE'
                  : 'LIFE PACK ARCHIVE'}
              </Text>
              <Text style={styles.topSub}>
                {isUnownedPreview ? '未邂逅的卡片' : `${card.title} · ${card.cardCode}`}
              </Text>
            </View>
            <Svg
              width={14}
              height={22}
              viewBox="0 0 36 56"
              style={{ transform: [{ scaleX: -1 }] }}
            >
              {LAUREL_BRANCH_PATHS.map((d, i) => (
                <Path key={i} d={d} fill="rgba(255,255,255,0.90)" />
              ))}
            </Svg>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {!isUnownedPreview && (
            <TouchableOpacity
              style={[
                styles.glassPillSm,
                gyroEnabled && {
                  backgroundColor: 'rgba(255,255,255,0.34)',
                  borderColor: 'rgba(255,255,255,0.62)',
                },
              ]}
              onPress={() => void handleToggleGyro()}
              activeOpacity={0.78}
            >
              <Text style={styles.glassPillSmText}>
                {gyroEnabled ? '陀螺仪 ON' : '陀螺仪'}
              </Text>
            </TouchableOpacity>
          )}
          {isCollected && !isUnownedPreview && (
            <TouchableOpacity
              style={styles.glassPillSm}
              onPress={() => setShareModalVisible(true)}
              activeOpacity={0.78}
            >
              <Text style={styles.glassPillSmText}>分享</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          isDesktop && styles.desktopContent,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 主视觉焦点：2.5D 大卡 */}
        <View style={styles.cardStage}>
          {isUnownedPreview ? (
            <StaticCardView
              card={card}
              width={cardWidth}
              height={cardHeight}
              isMysteryPlaceholder={true}
            />
          ) : (
            <View style={{ position: 'relative', alignItems: 'center', justifyContent: 'center' }}>
              <TcgHoloCard
                ref={tcgCardRef}
                card={card}
                isSealed={
                  instance?.status === 'SEALED' || instance?.status === 'ACTIVE'
                }
                cardWidth={cardWidth}
                memoryBackData={backSnapshot}
                onFlipChange={(flipped) => {
                  setIsBackShown(flipped);
                  if (!flipped) setShowLiveWaxStamp(false);
                }}
              />

              {/* 需求 4：解封完成或翻至卡背时，左下角实时 3D 鎏金火漆印章（复刻素材库/Airbnb 图 2，点击可重盖） */}
              {isCollected && isBackShown && (
                <View
                  style={{
                    position: 'absolute',
                    left: Math.round(cardWidth * 0.065),
                    bottom: Math.round(cardHeight * 0.055),
                    zIndex: 25,
                  }}
                >
                  <GoldWaxSeal
                    size={Math.round(cardWidth * 0.255)}
                    autoPlay={showLiveWaxStamp}
                    playKey={waxStampPlayKey}
                    interactiveRestamp={true}
                  />
                </View>
              )}
            </View>
          )}

          {isCollected && !isUnownedPreview && (
            <TouchableOpacity
              style={styles.flipGlassPill}
              onPress={() => void handleToggleFlipBack()}
              activeOpacity={0.82}
            >
              <Text style={styles.flipGlassText}>
                {isBackShown ? '↻ 翻回 2.5D 立体正面' : '↻ 翻看卡背拍立得档案'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* 未拥有防剧透提示 */}
        {isUnownedPreview ? (
          <View style={styles.floatingCopyBlock}>
            <Text style={styles.floatingHeadline}>这张卡片还在等你某一天拆开</Text>
            <Text style={styles.floatingBody}>
              它属于「{editionMeta}」，为了保留每日一抽的未知惊喜，未收藏前会保持神秘留白。
            </Text>
          </View>
        ) : (
          <>
            {/* 无厚重白框的轻盈悬浮文案与玻璃操作按钮（对齐图 2 mymind） */}
            <View style={styles.floatingCopyBlock}>
              <Text style={styles.floatingMeta}>
                {editionMeta} · 约 {card.taskDurationMinutes} 分钟
              </Text>
              <Text style={styles.floatingHeadline}>{card.taskTitle}</Text>
              <Text style={styles.floatingBody}>
                {isCollected ? `“${card.completionEcho}”` : card.roastSubtitle}
              </Text>

              {instance?.status === 'SEALED' && (
                <View style={styles.actionStack}>
                  <TouchableOpacity
                    style={styles.primaryGlassBtn}
                    onPress={() => void handleAcceptTask()}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.primaryGlassText}>接受今天这件事</Text>
                  </TouchableOpacity>
                  <View style={styles.secondaryPair}>
                    <TouchableOpacity
                      style={styles.secondaryGlassBtn}
                      onPress={() => void handleStartUnseal()}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.secondaryGlassText}>完成一件事就很好</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.secondaryGlassBtn}
                      onPress={() => void handleSkipTask()}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.secondaryGlassText, { opacity: 0.72 }]}>
                        今天先跳过
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {instance?.status === 'ACTIVE' && (
                <View style={styles.actionStack}>
                  <TouchableOpacity
                    style={styles.primaryGlassBtn}
                    onPress={() => void handleStartUnseal()}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.primaryGlassText}>
                      ✦ 完成一件事就很好 · 留影启封
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.quietLink}
                    onPress={() => void handleSkipTask()}
                  >
                    <Text style={styles.quietLinkText}>
                      实在没精力？今天先零惩罚跳过
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {instance?.status === 'UNLOCKED_MEMORY' && (
                <TouchableOpacity
                  style={styles.primaryGlassBtn}
                  onPress={() => setCastingVisible(true)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.primaryGlassText}>
                    ✦ 拍立得留影或直接鎏光入册
                  </Text>
                </TouchableOpacity>
              )}

              {instance?.status === 'SKIPPED' && (
                <View style={styles.glassPanel}>
                  <Text style={styles.glassPanelCopy}>
                    这张卡已标记为「留白休息」，零扣分无压力。如果现在想试试，随时可以重新开始。
                  </Text>
                  <TouchableOpacity
                    style={styles.secondaryGlassBtn}
                    onPress={() => void handleAcceptTask()}
                  >
                    <Text style={styles.secondaryGlassText}>还是想试试看</Text>
                  </TouchableOpacity>
                </View>
              )}

              {isCollected && instance && (
                <View style={styles.actionStack}>
                  <View style={styles.secondaryPair}>
                    <TouchableOpacity
                      style={styles.secondaryGlassBtn}
                      onPress={() => setCastingVisible(true)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.secondaryGlassText}>
                        {memoryRecord ? '重拍 / 编辑卡背' : '补拍拍立得记忆'}
                      </Text>
                    </TouchableOpacity>
                    {memoryRecord && (
                      <TouchableOpacity
                        style={styles.secondaryGlassBtn}
                        onPress={() => void handleDeleteMemory()}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.secondaryGlassText, { opacity: 0.72 }]}>
                          删除记忆
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  <TouchableOpacity
                    style={[
                      styles.probeGlassBtn,
                      instance.physicalCardInterested && {
                        backgroundColor: 'rgba(245, 196, 67, 0.20)',
                        borderColor: 'rgba(245, 196, 67, 0.5)',
                      },
                    ]}
                    onPress={() => void handleTogglePhysicalInterest()}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.probeGlassText}>
                      {instance.physicalCardInterested
                        ? '✓ 已记下你对这张实体全息闪卡的期待'
                        : '想要这张卡的实体全息闪卡吗？点一下告诉我们'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>

            {/* 半透明毛玻璃「低电量平替与安心提示」抽屉 */}
            <View style={styles.glassTray}>
              <TouchableOpacity
                style={styles.trayHeader}
                onPress={() => {
                  MicroSound.tick();
                  setTrayExpanded((prev) => !prev);
                }}
                activeOpacity={0.8}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.trayTitle}>低电量平替与安心提示</Text>
                  <Text style={styles.traySub}>
                    没精力出门或不想花钱？点开看更轻松的做法
                  </Text>
                </View>
                <Text style={styles.trayChevron}>{trayExpanded ? '▴' : '▾'}</Text>
              </TouchableOpacity>

              {trayExpanded && (
                <View style={styles.trayBody}>
                  <View style={styles.trayRow}>
                    <Text style={styles.trayBadge}>低电量平替</Text>
                    <Text style={styles.trayCopy}>{card.fallbackPlan}</Text>
                  </View>
                  {card.safetyNotes ? (
                    <View style={styles.trayRow}>
                      <Text style={styles.trayBadge}>安心边界</Text>
                      <Text style={styles.trayCopy}>· {card.safetyNotes}</Text>
                    </View>
                  ) : null}
                  {card.alternatives && card.alternatives.length > 0 && (
                    <View style={styles.trayRow}>
                      <Text style={styles.trayBadge}>更多灵感</Text>
                      {card.alternatives.map((alt, idx) => (
                        <Text key={idx} style={styles.trayCopy}>
                          · {alt}
                        </Text>
                      ))}
                    </View>
                  )}
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>

      {castingVisible && instance && (
        <MemoryCastingStage
          visible={true}
          card={card}
          instance={instance}
          initialText={memoryRecord?.text || ''}
          initialPhotoUri={memoryRecord?.photoUri || ''}
          initialLocationText={memoryRecord?.locationText || ''}
          nextSerialNumber={nextSerialPreview}
          onClose={() => setCastingVisible(false)}
          onComplete={handleCompleteCasting}
        />
      )}

      {shareModalVisible && instance && isCollected && (
        <SharePosterModal
          visible={true}
          card={card}
          instance={instance}
          memoryRecord={memoryRecord}
          onClose={() => setShareModalVisible(false)}
        />
      )}

      {Boolean(unlockedSeriesModal) && (
        <Series3DRewardModal
          visible={true}
          series={unlockedSeriesModal}
          isUnlocked={true}
          collectedCount={unlockedSeriesModal?.cardIds.length || 6}
          totalCount={unlockedSeriesModal?.cardIds.length || 6}
          onClose={() => setUnlockedSeriesModal(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#121521',
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  emptyText: {
    color: '#FFFFFF',
    fontSize: 14,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 6,
    zIndex: 30,
  },
  glassCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backGlyph: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '500',
    marginTop: -2,
  },
  topCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  topEyebrow: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  topSub: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 1,
  },
  glassPillSm: {
    paddingHorizontal: 14,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  glassPillSmText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '600',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingBottom: 54,
    gap: 16,
  },
  desktopContent: {
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  cardStage: {
    alignItems: 'center',
    paddingTop: 6,
    gap: 12,
    zIndex: 1,
  },
  flipGlassPill: {
    paddingHorizontal: 18,
    height: 36,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flipGlassText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '600',
  },
  floatingCopyBlock: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 4,
    position: 'relative',
    zIndex: 10,
  },
  floatingMeta: {
    color: 'rgba(255,255,255,0.74)',
    fontSize: 11.5,
    fontWeight: '600',
  },
  floatingHeadline: {
    color: '#FFFFFF',
    fontSize: 18.5,
    fontWeight: '700',
    lineHeight: 26,
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.22)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  floatingBody: {
    color: 'rgba(255,255,255,0.84)',
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 4,
  },
  actionStack: {
    width: '100%',
    gap: 10,
    marginTop: 4,
  },
  primaryGlassBtn: {
    width: '100%',
    height: 48,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.26)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.44)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryGlassText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  secondaryPair: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryGlassBtn: {
    flex: 1,
    height: 42,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryGlassText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '600',
  },
  quietLink: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  quietLinkText: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 12,
  },
  glassPanel: {
    width: '100%',
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    padding: 14,
    gap: 10,
  },
  glassPanelCopy: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 12.5,
    lineHeight: 19,
  },
  probeGlassBtn: {
    minHeight: 40,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.20)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  probeGlassText: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  glassTray: {
    borderRadius: 20,
    backgroundColor: 'rgba(18, 20, 30, 0.34)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    overflow: 'hidden',
    position: 'relative',
    zIndex: 10,
  },
  trayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  trayTitle: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  traySub: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 11.5,
    marginTop: 2,
  },
  trayChevron: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 15,
    marginLeft: 12,
  },
  trayBody: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 12,
  },
  trayRow: {
    gap: 4,
  },
  trayBadge: {
    color: '#FDE68A',
    fontSize: 11,
    fontWeight: '700',
  },
  trayCopy: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 13,
    lineHeight: 19.5,
  },
});
