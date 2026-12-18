import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  RefreshControl,
  useWindowDimensions,
} from 'react-native';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { BrandHeader } from '../../components/BrandHeader';
import { HolographicPackCard, type VitrineShowcaseState } from '../../components/HolographicPackCard';
import { PuzzlePreviewPanel } from '../../components/PuzzlePreviewPanel';
import { PuzzleShowcaseModal } from '../../components/PuzzleShowcaseModal';
import { FlyingStarToAlbum } from '../../components/FlyingStarToAlbum';
import { OnboardingRitualModal } from '../../components/OnboardingRitualModal';
import { DailyAtmosphereSheet } from '../../components/DailyAtmosphereSheet';
import {
  LetterToPlayersModal,
  hasUnreadPlayerLetter,
  markPlayerLetterRead,
} from '../../components/LetterToPlayersModal';
import { StaggeredEntrance } from '../../components/motion/MotionPrimitives';
import { FullscreenThemeBackground } from '../../components/FullscreenThemeBackground';
import { ContextDrawEngine, getTodayIsoDate } from '../../services/ContextDrawEngine';
import {
  DailyJournalService,
  type DailyJournalEntry,
} from '../../services/DailyJournalService';
import { TaskRepository } from '../../services/TaskRepository';
import { PackRepository } from '../../services/PackRepository';
import { CollectionRepository } from '../../services/CollectionRepository';
import { CardRepository } from '../../services/CardRepository';
import { DrawService } from '../../services/DrawService';
import { BadgeService } from '../../services/BadgeService';
import { PuzzleState } from '../../types/task';
import { PackDefinition } from '../../types/pack';
import { CardDefinition, UserCardInstance } from '../../types/card';
import { showNotice } from '../../services/NoticeService';
import { MicroSound } from '../../services/MicroSoundService';
import { useTheme } from '../../theme/ThemeContext';
import { useMotionAndRender } from '../../hooks/useMotionAndRender';
import { componentSizes, spacing } from '../../theme/tokens';

interface RecentCollectedItem {
  instance: UserCardInstance;
  card: CardDefinition;
}

/**
 * LIFE PACK V1.0 收敛版首页（严格遵守 V1.0 §2.1 三层信息层级）：
 * - 第一层（唯一一级焦点）：品牌日期顶栏 + 轻文案 + 今日卡包（未拆为「拆开看看」，待处理为「继续这次奇遇」）
 * - 第二层（当前奇遇轻卡）：有进行中/待接受卡片任务时展示精简操作卡（接受 / 稍后 / 前往任务），不与任务页重复堆叠
 * - 第三层（下沉收藏与足迹）：紧凑今日拼图进度 + 最近收藏横向预览 + 轻手账随记入口（点击呼出不压暗罗盘面板）
 */
export default function HomeScreen() {
  const router = useRouter();
  const searchParams = useLocalSearchParams<{ flyStar?: string }>();
  const { width: windowWidth } = useWindowDimensions();
  const isDesktop = windowWidth >= 960;
  const { colors } = useTheme();
  const { reduceMotion } = useMotionAndRender();

  const [pack, setPack] = useState<PackDefinition | null>(null);
  const [puzzleState, setPuzzleState] = useState<PuzzleState | null>(null);
  const [sealedCard, setSealedCard] = useState<CardDefinition | null>(null);
  const [sealedInstance, setSealedInstance] = useState<UserCardInstance | null>(null);
  const [showcaseState, setShowcaseState] = useState<VitrineShowcaseState>('PACK');
  const [recentCollected, setRecentCollected] = useState<RecentCollectedItem[]>([]);
  const [todayJournal, setTodayJournal] = useState<DailyJournalEntry | null>(null);

  const [refreshing, setRefreshing] = useState(false);
  const [showFlyingStar, setShowFlyingStar] = useState(false);
  const [showRitualModal, setShowRitualModal] = useState(false);
  const [showPuzzleModal, setShowPuzzleModal] = useState(false);
  const [showLetterModal, setShowLetterModal] = useState(false);
  const [hasUnreadLetter, setHasUnreadLetter] = useState(false);
  const [atmosphereSheetOpen, setAtmosphereSheetOpen] = useState(false);

  const todayIso = getTodayIsoDate();

  useEffect(() => {
    let active = true;
    ContextDrawEngine.getContext().then((ctx) => {
      if (active && !ctx.onboardingCompleted) {
        setShowRitualModal(true);
      }
    });
    const unsubJournal = DailyJournalService.subscribe((entries) => {
      if (active) setTodayJournal(entries[getTodayIsoDate()] || null);
    });
    return () => {
      active = false;
      unsubJournal();
    };
  }, []);

  useEffect(() => {
    if (searchParams.flyStar === '1') {
      setShowFlyingStar(true);
    }
  }, [searchParams.flyStar]);

  const loadData = useCallback(async () => {
    try {
      const [
        dailyPack,
        dailyDraw,
        puzzle,
        unreadLetter,
        allInstances,
        allCards,
        entries,
      ] = await Promise.all([
        PackRepository.getDailyPack(),
        PackRepository.getDailyDrawState(),
        TaskRepository.getPuzzleState(),
        hasUnreadPlayerLetter(),
        CollectionRepository.getUserCardInstances(),
        CardRepository.getAllCards(),
        DailyJournalService.getEntries(),
      ]);

      setHasUnreadLetter(unreadLetter);
      setPack(dailyPack);
      setPuzzleState(puzzle);
      setTodayJournal(entries[getTodayIsoDate()] || null);

      const cardMap = new Map<string, CardDefinition>();
      for (const c of allCards || []) {
        if (c?.id) cardMap.set(c.id, c);
      }

      const collectedList: RecentCollectedItem[] = [];
      for (const inst of allInstances || []) {
        if (inst?.status === 'COLLECTED') {
          const def = cardMap.get(inst.cardId);
          if (def) collectedList.push({ instance: inst, card: def });
        }
      }
      setRecentCollected(collectedList.slice(0, 6));

      const todayInst = await CollectionRepository.getTodayShowcaseInstance(
        dailyDraw.todayInstanceId,
        getTodayIsoDate()
      );
      if (todayInst) {
        const c = cardMap.get(todayInst.cardId) || (await CardRepository.getCardById(todayInst.cardId));
        if (c) {
          setSealedCard(c);
          setSealedInstance(todayInst);
          setShowcaseState(todayInst.status === 'COLLECTED' ? 'COLLECTED' : 'SEALED');
        } else {
          setSealedCard(null);
          setSealedInstance(null);
          setShowcaseState('PACK');
        }
      } else {
        setSealedCard(null);
        setSealedInstance(null);
        setShowcaseState('PACK');
      }
    } catch (err) {
      console.error('Failed to load home data', err);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleOpenPack = () => {
    setAtmosphereSheetOpen(false);
    router.push('/pack/opening');
  };

  const handlePressShowcaseCard = () => {
    if (sealedInstance) {
      router.push(`/card/${sealedInstance.instanceId}` as any);
    }
  };

  const handleAcceptTodayQuest = async () => {
    if (!sealedInstance) return;
    MicroSound.tick();
    await CollectionRepository.acceptTask(sealedInstance.instanceId);
    await loadData();
    showNotice({
      title: '已接受这次奇遇',
      subtitle: '完成后回来轻轻记录或直接收藏即可',
      tone: 'info',
    });
  };

  const handleSwapTodayQuest = async () => {
    if (!sealedInstance || !sealedCard) return;
    MicroSound.tick();
    const swapped = await DrawService.swapPendingQuest(
      sealedInstance.instanceId,
      sealedCard.id,
      { preferSoloOrIndoor: true }
    );
    if (swapped) {
      await loadData();
      showNotice({
        title: '已换一张更轻松的奇遇',
        subtitle: `${swapped.card.title}（零惩罚）`,
        tone: 'info',
      });
    }
  };

  const getHeaderDateText = () => {
    const now = new Date();
    const weekNames = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    return `${now.getMonth() + 1}月${now.getDate()}日 ${weekNames[now.getDay()]}`;
  };

  const handleFlyingStarComplete = () => {
    setShowFlyingStar(false);
    BadgeService.setAlbumBadge(true);
    router.setParams({ flyStar: undefined } as any);
  };

  // 第一层：今日卡包（唯一一级焦点）
  const primaryPackLayer = (
    <StaggeredEntrance index={0} reduceMotion={reduceMotion}>
      <View style={styles.whisperWrap}>
        <Text style={[styles.whisperText, { color: colors.textSecondary }]}>
          {showcaseState === 'SEALED'
            ? '你有一张待体验的生活奇遇，随时出发都可以。'
            : showcaseState === 'COLLECTED'
            ? '今天这一刻，已经稳稳收进你的卡册里了。'
            : '今天也没啥事，要不要拆一包看看？'}
        </Text>
      </View>

      <HolographicPackCard
        onOpenPack={handleOpenPack}
        packImage={pack?.sealedImage}
        quote={pack?.dailyQuote || '一张卡，就是一次小小的出发。'}
        packTitle={pack?.subtitle || 'SERIES 01 // LIFE PACK'}
        showcaseState={showcaseState}
        isSealedCard={showcaseState === 'SEALED'}
        sealedCard={sealedCard || undefined}
        onPressCard={handlePressShowcaseCard}
        onExtraOpenPack={handleOpenPack}
      />
    </StaggeredEntrance>
  );

  // 第二层：当前奇遇轻操作卡（仅当存在待处理卡片或提供极简任务页入口）
  const currentQuestLayer = (
    <StaggeredEntrance index={1} reduceMotion={reduceMotion}>
      {showcaseState === 'SEALED' && sealedCard && sealedInstance ? (
        <View
          style={[
            styles.questCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              marginHorizontal: isDesktop ? 0 : spacing.pagePadding,
            },
          ]}
        >
          <View style={styles.questHeaderRow}>
            <Text style={[styles.questEyebrow, { color: colors.accent }]}>
              {sealedInstance.status === 'COMPLETED'
                ? '已完成 · 待记忆铸卡'
                : sealedInstance.status === 'ACTIVE'
                ? '当前进行中 · 卡片奇遇'
                : '当前奇遇邀请'}
            </Text>
            <Text style={[styles.questMeta, { color: colors.textSecondary }]}>
              {`约 ${sealedCard.taskDurationMinutes || 15} 分钟 · ${
                sealedCard.requiresPurchase ? '可选消费' : '零预算'
              }`}
            </Text>
          </View>

          <Text style={[styles.questTitle, { color: colors.textPrimary }]}>
            {sealedCard.title}
          </Text>
          <Text style={[styles.questBody, { color: colors.textSecondary }]}>
            {sealedCard.taskTitle.replace(/\n/g, ' ')}
          </Text>

          <View style={styles.questActionsRow}>
            {sealedInstance.status === 'SEALED' ? (
              <TouchableOpacity
                style={[styles.questPrimaryBtn, { backgroundColor: colors.textPrimary }]}
                onPress={() => void handleAcceptTodayQuest()}
                activeOpacity={0.85}
              >
                <Text style={[styles.questPrimaryText, { color: colors.surface }]}>
                  接受邀请
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.questPrimaryBtn, { backgroundColor: colors.textPrimary }]}
                onPress={handlePressShowcaseCard}
                activeOpacity={0.85}
              >
                <Text style={[styles.questPrimaryText, { color: colors.surface }]}>
                  {sealedInstance.status === 'COMPLETED' ? '去记忆铸卡' : '去完成并收藏'}
                </Text>
              </TouchableOpacity>
            )}

            {sealedInstance.status !== 'COMPLETED' ? (
              <TouchableOpacity
                style={[
                  styles.questGhostBtn,
                  { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
                ]}
                onPress={() => void handleSwapTodayQuest()}
                activeOpacity={0.8}
              >
                <Text style={[styles.questGhostText, { color: colors.textPrimary }]}>
                  换一个
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[
                  styles.questGhostBtn,
                  { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
                ]}
                onPress={() => router.navigate('/(tabs)/tasks' as any)}
                activeOpacity={0.8}
              >
                <Text style={[styles.questGhostText, { color: colors.textPrimary }]}>
                  查看任务
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      ) : (
        <TouchableOpacity
          activeOpacity={0.82}
          onPress={() => router.navigate('/(tabs)/tasks' as any)}
          style={[
            styles.quietTaskLinkCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              marginHorizontal: isDesktop ? 0 : spacing.pagePadding,
            },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text style={[styles.quietLinkTitle, { color: colors.textPrimary }]}>
              任务与今日轻小事
            </Text>
            <Text style={[styles.quietLinkSub, { color: colors.textSecondary }]}>
              不制造打卡压力，随时按节奏查看当前奇遇
            </Text>
          </View>
          <Text style={[styles.quietLinkArrow, { color: colors.textSecondary }]}>›</Text>
        </TouchableOpacity>
      )}
    </StaggeredEntrance>
  );

  // 第三层：下沉的拼图、最近收藏横向预览与轻手账片段
  const collectionFootprintLayer = (
    <StaggeredEntrance index={2} reduceMotion={reduceMotion}>
      {puzzleState && (
        <PuzzlePreviewPanel
          puzzleState={puzzleState}
          onPress={() => setShowPuzzleModal(true)}
        />
      )}

      {/* 最近收藏横向预览 */}
      <View
        style={[
          styles.sectionWrap,
          { paddingHorizontal: isDesktop ? 0 : spacing.pagePadding },
        ]}
      >
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            最近收藏
          </Text>
          <TouchableOpacity
            onPress={() => router.navigate('/(tabs)/album' as any)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={[styles.sectionLink, { color: colors.accent }]}>
              全部卡册 ›
            </Text>
          </TouchableOpacity>
        </View>

        {recentCollected.length === 0 ? (
          <View
            style={[
              styles.emptyRecentBox,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.emptyRecentText, { color: colors.textSecondary }]}>
              拆开第一包并收藏后，你的生活卡片会安静地陈列在这里。
            </Text>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.recentScrollContent}
          >
            {recentCollected.map(({ instance, card }) => (
              <TouchableOpacity
                key={instance.instanceId}
                activeOpacity={0.85}
                onPress={() => router.push(`/card/${instance.instanceId}?from=album` as any)}
                style={[
                  styles.recentCardItem,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Image
                  source={card.previewImage}
                  style={styles.recentCardThumb}
                  contentFit="cover"
                />
                <Text
                  style={[styles.recentCardName, { color: colors.textPrimary }]}
                  numberOfLines={1}
                >
                  {card.title}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>

      {/* 下沉轻手账片段摘要（保留心情罗盘与手账入口但不抢首页首屏） */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => {
          MicroSound.tick();
          setAtmosphereSheetOpen(true);
        }}
        style={[
          styles.footprintCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            marginHorizontal: isDesktop ? 0 : spacing.pagePadding,
          },
        ]}
      >
        <View style={styles.footprintTopRow}>
          <Text style={[styles.footprintLabel, { color: colors.textSecondary }]}>
            今日心情与手账片段
          </Text>
          <Text style={[styles.footprintAction, { color: colors.accent }]}>
            调频 / 记一句 ›
          </Text>
        </View>
        <Text
          style={[styles.footprintNote, { color: colors.textPrimary }]}
          numberOfLines={2}
        >
          {todayJournal?.note || '点这里拨动心情罗盘或留下一句今天的小片段（完全可选）。'}
        </Text>
      </TouchableOpacity>
    </StaggeredEntrance>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      <FullscreenThemeBackground />

      <BrandHeader
        dateText={getHeaderDateText()}
        hasUnreadNotifications={hasUnreadLetter}
        onPressMoodTrigger={() => {
          MicroSound.tick();
          setAtmosphereSheetOpen(true);
        }}
        onPressNotification={() => {
          setShowLetterModal(true);
          setHasUnreadLetter(false);
          void markPlayerLetterRead();
        }}
      />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accent}
          />
        }
      >
        {isDesktop ? (
          <View style={styles.desktopGrid}>
            <View style={styles.desktopLeftCol}>{primaryPackLayer}</View>
            <View style={styles.desktopRightCol}>
              {currentQuestLayer}
              {collectionFootprintLayer}
            </View>
          </View>
        ) : (
          <View style={styles.mobileColumn}>
            {primaryPackLayer}
            {currentQuestLayer}
            {collectionFootprintLayer}
          </View>
        )}
      </ScrollView>

      {/* 不压暗心情流体罗盘手账面板（由顶栏「心情」或底部手账片段按需唤起） */}
      <DailyAtmosphereSheet
        sheetId="home-daily-atmosphere"
        visible={atmosphereSheetOpen}
        isoDate={todayIso}
        entry={todayJournal}
        onClose={() => setAtmosphereSheetOpen(false)}
        onPressOpenPack={showcaseState === 'PACK' ? handleOpenPack : undefined}
      />

      {showFlyingStar && <FlyingStarToAlbum onComplete={handleFlyingStarComplete} />}

      <PuzzleShowcaseModal
        visible={showPuzzleModal}
        puzzleState={puzzleState}
        onClose={() => setShowPuzzleModal(false)}
        onGoTasks={() => router.navigate('/(tabs)/tasks' as any)}
      />

      <OnboardingRitualModal
        visible={showRitualModal}
        onClose={() => setShowRitualModal(false)}
        onCompleted={(_ctx, openDial) => {
          if (openDial) setAtmosphereSheetOpen(true);
        }}
      />

      <LetterToPlayersModal
        visible={showLetterModal}
        onClose={() => setShowLetterModal(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  scrollView: {
    flex: 1,
    zIndex: 10,
  },
  scrollContent: {
    paddingTop: 4,
    paddingBottom: componentSizes.tabBarBottomClearance + 16,
  },
  mobileColumn: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
  desktopGrid: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  desktopLeftCol: {
    width: 440,
  },
  desktopRightCol: {
    flex: 1,
    minWidth: 0,
  },
  whisperWrap: {
    paddingHorizontal: spacing.pagePadding,
    marginBottom: 4,
  },
  whisperText: {
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: '500',
  },
  questCard: {
    borderRadius: componentSizes.panelRadius,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  questHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  questEyebrow: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  questMeta: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  questTitle: {
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 4,
  },
  questBody: {
    fontSize: 13.5,
    lineHeight: 20,
    marginBottom: 14,
  },
  questActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  questPrimaryBtn: {
    flex: 1,
    minHeight: componentSizes.minTouchTarget,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  questPrimaryText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  questGhostBtn: {
    minHeight: componentSizes.minTouchTarget,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  questGhostText: {
    fontSize: 13,
    fontWeight: '600',
  },
  quietTaskLinkCard: {
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: componentSizes.minTouchTarget,
  },
  quietLinkTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  quietLinkSub: {
    fontSize: 12,
    marginTop: 2,
  },
  quietLinkArrow: {
    fontSize: 22,
    fontWeight: '600',
    marginLeft: 8,
  },
  sectionWrap: {
    marginBottom: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  sectionLink: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  emptyRecentBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  emptyRecentText: {
    fontSize: 12.5,
    lineHeight: 19,
  },
  recentScrollContent: {
    gap: 10,
  },
  recentCardItem: {
    width: 104,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    paddingBottom: 7,
  },
  recentCardThumb: {
    width: '100%',
    aspectRatio: 3 / 4,
    marginBottom: 6,
  },
  recentCardName: {
    fontSize: 11.5,
    fontWeight: '700',
    paddingHorizontal: 6,
    textAlign: 'center',
  },
  footprintCard: {
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 16,
  },
  footprintTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  footprintLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  footprintAction: {
    fontSize: 12,
    fontWeight: '700',
  },
  footprintNote: {
    fontSize: 13,
    lineHeight: 20,
  },
});
