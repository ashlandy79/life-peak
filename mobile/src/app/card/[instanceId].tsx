import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { CardRepository } from '../../services/CardRepository';
import { CollectionRepository } from '../../services/CollectionRepository';
import { CardDefinition, UserCardInstance } from '../../types/card';
import { DoodleSparkle, DoodleCat } from '../../components/DoodleDeco';
import { UnsealRecordModal, UnsealRecordOption } from '../../components/UnsealRecordModal';
import { TcgHoloCard, TcgHoloCardRef } from '../../components/TcgHoloCard';
import { CosmicParticles } from '../../components/cosmic/CosmicParticles';
import { PrismBeam } from '../../components/cosmic/PrismBeam';
import { GroundEnergyRing } from '../../components/cosmic/GroundEnergyRing';
import { ShinyPillButton } from '../../components/cosmic/ShinyPillButton';
import { renderPolaroidTexture } from '../../utils/renderPolaroidTexture';
import { PolaroidEditModal } from '../../components/PolaroidEditModal';
import { SharePosterModal } from '../../components/SharePosterModal';
import { SettingsRepository } from '../../services/SettingsRepository';
import { FullscreenThemeBackground } from '../../components/FullscreenThemeBackground';
import { useTheme } from '../../theme/ThemeContext';
import type { CardRarityTier, RimColorType } from '../../core/tcgTypes';
import {
  AchievementService,
  type EquippedRimId,
  type UnsealSettlementResult,
} from '../../services/AchievementService';
import type { PolaroidThemeId } from '../../config/achievements';
import { showNotice } from '../../services/NoticeService';

export default function CardDetailCosmicScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: winWidth } = useWindowDimensions();
  const isDesktop = winWidth >= 920;
  const cardWidth = isDesktop ? 360 : Math.min(winWidth * 0.8, 336);

  const { colors, isDark } = useTheme();
  const { instanceId, from } = useLocalSearchParams<{ instanceId: string; from?: string }>();
  const isFromAlbum = from === 'album';

  const [instance, setInstance] = useState<UserCardInstance | null>(null);
  const [card, setCard] = useState<CardDefinition | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [currentTier, setCurrentTier] = useState<CardRarityTier>('rare');
  const [isPolaroidMode, setIsPolaroidMode] = useState(false);
  const [polaroidEffectActive, setPolaroidEffectActive] = useState(false);
  const [userNote, setUserNote] = useState('在星空下散步，偶遇了一只亲人的猫咪。生活的小确幸往往藏在不期而遇的瞬间。');
  const [recordDate, setRecordDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  });
  const [editModalVisible, setEditModalVisible] = useState(false);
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
      const cosmetics = await AchievementService.getEquippedCosmetics();
      setEquippedRim(cosmetics.rim);
      setEquippedBackTheme(cosmetics.backTheme);

      let inst = await CollectionRepository.getInstanceById(instanceId);
      let cardDef: CardDefinition | null = null;
      if (inst) {
        cardDef = (await CardRepository.getCardById(inst.cardId)) || null;
      } else {
        cardDef = (await CardRepository.getCardById(instanceId)) || null;
        if (cardDef) {
          const matchedInst = (await CollectionRepository.getUserCardInstances()).find(
            (x) => x.cardId === cardDef!.id
          );
          inst =
            matchedInst ||
            ({
              instanceId: `inst-${cardDef.id}`,
              cardId: cardDef.id,
              status: 'COLLECTED',
              obtainedAt: new Date().toISOString(),
            } as UserCardInstance);
        }
      }
      if (inst && cardDef) {
        setInstance(inst);
        setCard(cardDef);
        if (inst.memoryText) {
          setUserNote(inst.memoryText);
        }
        if (cardDef.tier) {
          setCurrentTier(cardDef.tier as CardRarityTier);
        }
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

  // PC Keyboard Shortcut: Escape to go back
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !modalVisible && !editModalVisible && !shareModalVisible) {
        handleSafeBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSafeBack, modalVisible, editModalVisible, shareModalVisible]);

  // Triggered when user finishes 1.2s long press on bottom-left sector corner
  const handleSectorUnsealComplete = useCallback(async () => {
    if (!instanceId) return;
    const updated = await CollectionRepository.unsealInstance(instanceId);
    if (updated) {
      setInstance({ ...updated });
    }
    const settlement = CollectionRepository.consumeLastUnsealSettlement();
    if (settlement && (settlement.xpGained > 0 || settlement.newlyUnlocked.length > 0)) {
      setSettlementBanner(settlement);
    }
    showNotice({
      title: '封印已解除 ✦',
      subtitle:
        settlement && settlement.xpGained > 0
          ? `探索经验 +${settlement.xpGained} XP`
          : '奇遇已正式收录入册',
      tone: 'success',
      icon: '✦',
    });
    if (settlement && settlement.newlyUnlocked.length > 0) {
      showNotice({
        title: '解锁新成就',
        subtitle: settlement.newlyUnlocked.map((a) => a.title).join('、'),
        tone: 'achievement',
        icon: '🏆',
      });
    }
  }, [instanceId]);

  // Save echo note from UnsealRecordModal (without auto-unsealing a sealed card)
  const handleConfirmEcho = async (_option: UnsealRecordOption, content?: string) => {
    setModalVisible(false);
    const cleaned = content?.trim();
    if (cleaned) {
      setUserNote(cleaned);
      if (instance && instance.status === 'COLLECTED') {
        const updated = await CollectionRepository.unsealInstance(instance.instanceId, _option, cleaned);
        if (updated) setInstance({ ...updated });
      }
      if (isPolaroidMode && tcgCardRef.current) {
        const photo = (card as any)?.characterImage || card?.previewImage || '/forest_bg.jpg';
        const texture = await renderPolaroidTexture({
          photoUrl: typeof photo === 'string' ? photo : '/forest_bg.jpg',
          cardTitle: card?.title || '生活奇遇',
          dateText: recordDate,
          noteText: cleaned,
          sealText: '✦ 奇遇发生 ✦',
          theme: equippedBackTheme,
        });
        if (texture) {
          await tcgCardRef.current.updateBackTexture(texture);
        }
      }
    }
  };

  const handleTogglePolaroid = async () => {
    void triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    const nextMode = !isPolaroidMode;
    setIsPolaroidMode(nextMode);

    setPolaroidEffectActive(true);
    if (polaroidTimerRef.current) clearTimeout(polaroidTimerRef.current);
    polaroidTimerRef.current = setTimeout(() => {
      setPolaroidEffectActive(false);
    }, 850);

    if (nextMode) {
      const photo = (card as any)?.characterImage || card?.previewImage || '/forest_bg.jpg';
      const texture = await renderPolaroidTexture({
        photoUrl: typeof photo === 'string' ? photo : '/forest_bg.jpg',
        cardTitle: card?.title || '生活奇遇',
        dateText: recordDate,
        noteText: userNote,
        sealText: '✦ 奇遇发生 ✦',
        theme: equippedBackTheme,
      });
      if (texture && tcgCardRef.current) {
        await tcgCardRef.current.updateBackTexture(texture);
        if (!tcgCardRef.current.isBackFacing()) {
          tcgCardRef.current.flipCard();
        }
      }
    } else if (tcgCardRef.current) {
      const defaultBack = (card as any)?.backLiningImage || '/back.png';
      await tcgCardRef.current.updateBackTexture(defaultBack);
    }
  };

  const handleSavePolaroid = async (newNote: string, newDate: string) => {
    setUserNote(newNote);
    setRecordDate(newDate);
    setEditModalVisible(false);

    if (isPolaroidMode && tcgCardRef.current) {
      const photo = (card as any)?.characterImage || card?.previewImage || '/forest_bg.jpg';
      const texture = await renderPolaroidTexture({
        photoUrl: typeof photo === 'string' ? photo : '/forest_bg.jpg',
        cardTitle: card?.title || '生活奇遇',
        dateText: newDate,
        noteText: newNote,
        sealText: '✦ 奇遇发生 ✦',
        theme: equippedBackTheme,
      });
      if (texture) {
        await tcgCardRef.current.updateBackTexture(texture);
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
      <View style={[styles.screen, styles.center]}>
        <FullscreenThemeBackground />
        <Text style={styles.loadingText}>卡片加载中...</Text>
      </View>
    );
  }

  if (!card || !instance) {
    return (
      <View style={[styles.screen, styles.center]}>
        <FullscreenThemeBackground />
        <Text style={[styles.loadingText, { marginBottom: 8, fontSize: 16, fontWeight: '700' }]}>
          未找到该卡片记录
        </Text>
        <Text style={[styles.loadingText, { marginBottom: 20, fontSize: 13 }]}>
          卡片可能已被移除或编号不存在
        </Text>
        <TouchableOpacity style={styles.closeButton} onPress={handleSafeBack} activeOpacity={0.7}>
          <Text style={styles.closeText}>← 返回</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isSealedState = isFromAlbum ? false : instance.status === 'SEALED';
  const surfaceBg = isDark ? 'rgba(17, 19, 27, 0.88)' : 'rgba(255, 255, 255, 0.94)';

  const renderCardStage = () => (
    <View style={styles.cosmicCardStage}>
      <View style={styles.groundRingWrapper}>
        <GroundEnergyRing width={cardWidth * 1.08} height={85} />
      </View>

      <View style={styles.holoCardContainer}>
        <TcgHoloCard
          ref={tcgCardRef}
          card={card}
          isSealed={isSealedState}
          enableSectorUnseal={!isFromAlbum && isSealedState}
          tier={currentTier}
          cardWidth={cardWidth}
          initialParameters={
            equippedRim !== 'default' ? { rimColor: equippedRim as RimColorType } : undefined
          }
          onUnseal={() => {
            void triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);
          }}
          onUnsealComplete={() => {
            void handleSectorUnsealComplete();
          }}
        />
        {Platform.OS === 'web' && polaroidEffectActive && <div className="polaroid-sparkle-sweep" />}
      </View>

      <View style={styles.holoHintRow}>
        <Text style={[styles.holoHintSparkle, { color: colors.gold }]}>✧</Text>
        <Text style={[styles.holoHintText, { color: colors.textSecondary }]}>
          {isPolaroidMode
            ? '轻触或翻转查看拍立得时光卡背'
            : isSealedState
            ? '长按卡片左下角「已封印」扇形区域 1.2s 解封'
            : '拖动斜看 2.5D 浮起全息 · 轻触可翻转背面'}
        </Text>
        <Text style={[styles.holoHintSparkle, { color: colors.gold }]}>✧</Text>
      </View>
    </View>
  );

  const renderToolbar = () => (
    <View style={styles.cardFloatingToolbar}>
      <TouchableOpacity
        style={[
          styles.floatingPillBtn,
          {
            backgroundColor: isDark ? 'rgba(16, 38, 64, 0.86)' : 'rgba(255, 253, 247, 0.92)',
            borderColor: colors.border,
          },
          isPolaroidMode && {
            borderColor: isDark ? colors.holoBlue : colors.gold,
            backgroundColor: isDark ? 'rgba(56, 189, 248, 0.22)' : 'rgba(214, 174, 114, 0.2)',
          },
        ]}
        onPress={handleTogglePolaroid}
        activeOpacity={0.8}
      >
        <Text style={styles.floatingPillIcon}>👁️</Text>
        <Text
          style={[
            styles.floatingPillLabel,
            { color: colors.textPrimary },
            isPolaroidMode && { color: isDark ? '#FDE047' : colors.brand, fontWeight: '800' },
          ]}
        >
          {isPolaroidMode ? '拍立得背面' : '随手记卡背'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.floatingPillBtn,
          {
            backgroundColor: isDark ? 'rgba(16, 38, 64, 0.86)' : 'rgba(255, 253, 247, 0.92)',
            borderColor: colors.border,
          },
        ]}
        onPress={() => {
          void triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
          if (isPolaroidMode) {
            setEditModalVisible(true);
          } else {
            setModalVisible(true);
          }
        }}
        activeOpacity={0.8}
      >
        <Text style={styles.floatingPillIcon}>{isPolaroidMode ? '✏️' : '💬'}</Text>
        <Text style={[styles.floatingPillLabel, { color: colors.textPrimary }]}>
          {isPolaroidMode ? '编辑随笔' : '写奇遇回声'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.floatingPillBtn,
          {
            backgroundColor: isDark ? 'rgba(16, 38, 64, 0.86)' : 'rgba(255, 253, 247, 0.92)',
            borderColor: colors.border,
          },
        ]}
        onPress={() => {
          void triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
          setShareModalVisible(true);
        }}
        activeOpacity={0.8}
      >
        <Text style={styles.floatingPillIcon}>✦</Text>
        <Text style={[styles.floatingPillLabel, { color: colors.textPrimary }]}>生成海报</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      <FullscreenThemeBackground />

      {isDark && (
        <>
          <PrismBeam />
          <CosmicParticles particleCount={50} />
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
                  backgroundColor: isDark ? 'rgba(16, 38, 64, 0.72)' : 'rgba(255, 253, 247, 0.85)',
                  borderColor: colors.border,
                },
              ]}
              onPress={handleSafeBack}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={[styles.closeText, { color: colors.textPrimary }]}>←</Text>
            </TouchableOpacity>

            <View style={styles.brandDateGroup}>
              <View style={styles.brandBubbleRow}>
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
          </View>

          <View style={styles.unlockGroup}>
            <View style={styles.unlockTextWrapper}>
              <Text style={[styles.unlockText, { color: colors.textPrimary }]}>
                {isFromAlbum ? '卡片珍藏鉴赏' : isSealedState ? '待启封的奇遇' : '已解封纪念'}
              </Text>
              <View style={{ width: 64, height: 1.5, backgroundColor: colors.gold, marginTop: 3, borderRadius: 1 }} />
            </View>
            <View style={styles.catWithSparkles}>
              <DoodleCat size={26} color={colors.textPrimary} />
              <DoodleSparkle size={10} color={colors.gold} style={styles.catSparkle1} />
              <DoodleSparkle size={8} color={colors.holoBlue} style={styles.catSparkle2} />
            </View>
          </View>
        </View>
      </View>

      {isDesktop ? (
        /* PC 桌面宽屏双栏典藏鉴赏台 */
        <ScrollView contentContainerStyle={styles.desktopScroll} showsVerticalScrollIndicator={false}>
          <View style={styles.desktopSplitContainer}>
            <View style={styles.desktopLeftStage}>{renderCardStage()}</View>

            <View style={[styles.desktopRightConsole, { backgroundColor: surfaceBg, borderColor: colors.border }]}>
              <View style={styles.consoleMetaRow}>
                <Text style={[styles.consoleCode, { color: isDark ? colors.holoBlue : colors.brand }]}>
                  {card.cardCode} · {card.rarityTag || 'SSR'}
                </Text>
                <View style={[styles.consoleStatePill, { borderColor: isSealedState ? '#38BDF8' : colors.gold }]}>
                  <Text style={[styles.consoleStateText, { color: isSealedState ? '#38BDF8' : colors.gold }]}>
                    {isSealedState ? '🔒 待长按扇形解封' : '✦ 已解封'}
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

              {card.fallbackPlan ? (
                <View style={[styles.fallbackBox, { borderColor: colors.border }]}>
                  <Text style={[styles.fallbackText, { color: colors.textSecondary }]}>
                    ✦ 偷懒平替：{card.fallbackPlan}
                  </Text>
                </View>
              ) : null}

              <Text style={[styles.consoleQuote, { color: colors.gold }]}>
                「{card.quote}」
              </Text>

              {settlementBanner && (
                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() => setSettlementBanner(null)}
                  style={[styles.settlementBanner, { borderColor: colors.gold, marginHorizontal: 0, marginBottom: 12 }]}
                >
                  <Text style={[styles.settlementTitle, { color: colors.gold }]}>
                    ✦ 解封成功 · 获得 +{settlementBanner.xpGained} XP
                    {settlementBanner.levelUp ? ` 🎉 升级至 Lv.${settlementBanner.levelInfo.level}！` : ''}
                  </Text>
                  {settlementBanner.newlyUnlocked.length > 0 && (
                    <Text style={[styles.settlementSub, { color: colors.textPrimary }]}>
                      🏆 解锁成就：{settlementBanner.newlyUnlocked.map((a) => `「${a.title}」`).join(' ')}
                    </Text>
                  )}
                </TouchableOpacity>
              )}

              {renderToolbar()}

              <View style={styles.desktopActionRow}>
                <ShinyPillButton
                  label="翻看卡背 ↺"
                  onPress={() => {
                    void triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
                    tcgCardRef.current?.flipCard();
                  }}
                  style={styles.desktopMainBtn}
                />
                <TouchableOpacity onPress={handleSafeBack} style={styles.albumLinkBtn}>
                  <Text style={[styles.albumLinkText, { color: colors.textSecondary }]}>
                    {isFromAlbum ? '← 返回卡册' : '← 返回首页 (Esc)'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </ScrollView>
      ) : (
        /* 移动端紧凑居中竖屏舞台 */
        <>
          <View style={styles.stageArea}>
            {renderCardStage()}
            {renderToolbar()}
            {settlementBanner && (
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => setSettlementBanner(null)}
                style={[
                  styles.settlementBanner,
                  {
                    backgroundColor: isDark ? 'rgba(13, 25, 48, 0.94)' : 'rgba(255, 251, 235, 0.96)',
                    borderColor: colors.gold,
                  },
                ]}
              >
                <Text style={[styles.settlementTitle, { color: colors.gold }]}>
                  ✦ 解封成功 · 获得 +{settlementBanner.xpGained} XP
                  {settlementBanner.levelUp ? ` 🎉 升级至 Lv.${settlementBanner.levelInfo.level}！` : ''}
                </Text>
                {settlementBanner.newlyUnlocked.length > 0 && (
                  <Text style={[styles.settlementSub, { color: colors.textPrimary }]}>
                    🏆 解锁新成就：{settlementBanner.newlyUnlocked.map((a) => `「${a.title}」`).join(' ')}
                  </Text>
                )}
              </TouchableOpacity>
            )}
          </View>

          <View style={[styles.bottomRevealArea, { paddingBottom: Math.max(insets.bottom, 22) + 12 }]}>
            {!isSealedState && (
              <ShinyPillButton
                label="翻看卡背 ↺"
                onPress={() => {
                  void triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
                  tcgCardRef.current?.flipCard();
                }}
                style={styles.mainActionBtn}
              />
            )}

            <TouchableOpacity onPress={handleSafeBack} activeOpacity={0.75} style={styles.albumLinkBtn}>
              <Text style={[styles.albumLinkText, { color: colors.textSecondary }]}>
                {isFromAlbum ? '← 返回卡册' : '返回首页'}
              </Text>
              <View style={{ width: 52, height: 1.5, backgroundColor: colors.border, marginTop: 4, borderRadius: 1 }} />
            </TouchableOpacity>
          </View>
        </>
      )}

      <UnsealRecordModal
        visible={modalVisible}
        cardTitle={card.title}
        recordPrompt={card.recordPrompt}
        quickReplies={card.recordQuickReplies}
        fallbackPlan={card.fallbackPlan}
        onConfirm={handleConfirmEcho}
        onClose={() => setModalVisible(false)}
      />

      <PolaroidEditModal
        visible={editModalVisible}
        initialNote={userNote}
        initialDate={recordDate}
        onSave={handleSavePolaroid}
        onClose={() => setEditModalVisible(false)}
      />

      <SharePosterModal
        visible={shareModalVisible}
        card={card}
        instance={instance}
        userNote={userNote}
        recordDate={recordDate}
        onClose={() => setShareModalVisible(false)}
      />

      {Platform.OS === 'web' && (
        <style>{`
          .polaroid-sparkle-sweep {
            position: absolute;
            inset: -4px;
            pointer-events: none;
            background: linear-gradient(135deg, rgba(253, 224, 71, 0) 0%, rgba(253, 224, 71, 0.5) 45%, rgba(103, 232, 249, 0.6) 55%, rgba(253, 224, 71, 0) 100%);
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
    backgroundColor: '#070a12',
    overflow: 'hidden',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '500',
  },
  topBar: {
    paddingHorizontal: 16,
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
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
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
  stageArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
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
  cardFloatingToolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
    zIndex: 25,
  },
  floatingPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    gap: 5,
  },
  floatingPillIcon: {
    fontSize: 13,
  },
  floatingPillLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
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
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  bottomRevealArea: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 45,
    paddingHorizontal: 20,
    minHeight: 72,
  },
  mainActionBtn: {
    marginBottom: 10,
  },
  albumLinkBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  albumLinkText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.8,
  },
  settlementBanner: {
    marginTop: 10,
    marginHorizontal: 18,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 16,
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
    borderWidth: 1.2,
    padding: 24,
  },
  consoleMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  consoleCode: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
  },
  consoleStatePill: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  consoleStateText: {
    fontSize: 11,
    fontWeight: '800',
  },
  consoleTitle: {
    fontSize: 24,
    fontWeight: '900',
    marginBottom: 8,
  },
  consoleTaskTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 6,
  },
  consoleTaskDesc: {
    fontSize: 13.5,
    lineHeight: 20,
    marginBottom: 12,
  },
  fallbackBox: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
  },
  fallbackText: {
    fontSize: 12,
    fontWeight: '600',
  },
  consoleQuote: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 14,
  },
  desktopActionRow: {
    marginTop: 18,
    alignItems: 'center',
    gap: 8,
  },
  desktopMainBtn: {
    width: '100%',
  },
});
