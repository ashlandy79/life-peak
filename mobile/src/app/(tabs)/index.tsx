import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  RefreshControl,
  Alert,
  useWindowDimensions,
} from 'react-native';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { BrandHeader } from '../../components/BrandHeader';
import { HolographicPackCard, type VitrineShowcaseState } from '../../components/HolographicPackCard';
import { DailyTasksPanel } from '../../components/DailyTasksPanel';
import { PuzzlePreviewPanel } from '../../components/PuzzlePreviewPanel';
import { PuzzleShowcaseModal } from '../../components/PuzzleShowcaseModal';
import { FlyingStarToAlbum } from '../../components/FlyingStarToAlbum';
import { ContextSelectorCard } from '../../components/ContextSelectorCard';
import { OnboardingRitualModal } from '../../components/OnboardingRitualModal';
import { MoodDialModal } from '../../components/mood/MoodDialModal';
import {
  LetterToPlayersModal,
  hasUnreadPlayerLetter,
  markPlayerLetterRead,
} from '../../components/LetterToPlayersModal';
import { StaggeredEntrance } from '../../components/motion/MotionPrimitives';
import { FullscreenThemeBackground } from '../../components/FullscreenThemeBackground';
import { ContextDrawEngine, getTodayIsoDate } from '../../services/ContextDrawEngine';
import { SettingsRepository } from '../../services/SettingsRepository';
import { TaskRepository } from '../../services/TaskRepository';
import { PackRepository } from '../../services/PackRepository';
import { DESTINY_DRAFT_PACK_ID } from '../../data/mockPacks';
import { CollectionRepository } from '../../services/CollectionRepository';
import { CardRepository } from '../../services/CardRepository';
import { BadgeService } from '../../services/BadgeService';
import { TaskItem, PuzzleState } from '../../types/task';
import { PackDefinition } from '../../types/pack';
import { CardDefinition, UserCardInstance } from '../../types/card';
import { showNotice } from '../../services/NoticeService';
import { MicroSound } from '../../services/MicroSoundService';
import { useTheme } from '../../theme/ThemeContext';
import { componentSizes, typography } from '../../theme/tokens';

export default function HomeScreen() {
  const router = useRouter();
  const searchParams = useLocalSearchParams<{ flyStar?: string }>();
  const { width: windowWidth } = useWindowDimensions();
  const isDesktop = windowWidth >= 960;
  const { colors, isDark } = useTheme();

  const [pack, setPack] = useState<PackDefinition | null>(null);
  const [draftPack, setDraftPack] = useState<PackDefinition | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [puzzleState, setPuzzleState] = useState<PuzzleState | null>(null);
  const [sealedCard, setSealedCard] = useState<CardDefinition | null>(null);
  const [sealedInstance, setSealedInstance] = useState<UserCardInstance | null>(null);
  const [showcaseState, setShowcaseState] = useState<VitrineShowcaseState>('PACK');
  const [refreshing, setRefreshing] = useState(false);
  const [showFlyingStar, setShowFlyingStar] = useState(false);
  const [showRitualModal, setShowRitualModal] = useState(false);
  const [showMoodDial, setShowMoodDial] = useState(false);
  const [showPuzzleModal, setShowPuzzleModal] = useState(false);
  const [openPackAfterMoodDial, setOpenPackAfterMoodDial] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [showLetterModal, setShowLetterModal] = useState(false);
  const [hasUnreadLetter, setHasUnreadLetter] = useState(true);

  useEffect(() => {
    let active = true;
    ContextDrawEngine.getContext().then((ctx) => {
      if (active && !ctx.onboardingCompleted) {
        setShowRitualModal(true);
      }
    });
    SettingsRepository.getSettings().then((s) => {
      if (active) setReduceMotion(Boolean(s.reduceMotion));
    });
    const unsubSettings = SettingsRepository.subscribe((s) => {
      if (active) setReduceMotion(Boolean(s.reduceMotion));
    });
    return () => {
      active = false;
      unsubSettings();
    };
  }, []);

  useEffect(() => {
    if (searchParams.flyStar === '1') {
      setShowFlyingStar(true);
    }
  }, [searchParams.flyStar]);

  const loadData = useCallback(async () => {
    try {
      const [dailyPack, destinyPack, dailyDraw, dailyTasks, puzzle, unreadLetter] = await Promise.all([
        PackRepository.getDailyPack(),
        PackRepository.getPackById(DESTINY_DRAFT_PACK_ID),
        PackRepository.getDailyDrawState(),
        TaskRepository.getDailyTasks(),
        TaskRepository.getPuzzleState(),
        hasUnreadPlayerLetter(),
      ]);
      setHasUnreadLetter(unreadLetter);
      setDraftPack(destinyPack || null);

      // 严格三态闭环：今日拆包后的卡片无论处于待解封 (SEALED) 还是已解封入册 (COLLECTED)，都会稳稳驻留展柜，绝不再退回未拆盲袋
      const todayInst = await CollectionRepository.getTodayShowcaseInstance(
        dailyDraw.todayInstanceId,
        getTodayIsoDate()
      );
      if (todayInst) {
        const c = await CardRepository.getCardById(todayInst.cardId);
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

      setPack(dailyPack);
      setTasks(dailyTasks);
      setPuzzleState(puzzle);
    } catch (err) {
      console.error('Failed to load home data', err);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleOpenPack = async () => {
    // 若今日尚未拨动心情刻度盘，先轻弹 1 秒弧形心情拨盘再直入撕包舞台
    const ctx = await ContextDrawEngine.getContext();
    if (ctx.lastMoodTunedDate !== getTodayIsoDate()) {
      setOpenPackAfterMoodDial(true);
      setShowMoodDial(true);
      return;
    }
    router.push('/pack/opening');
  };

  const handlePressSealedCard = () => {
    if (sealedInstance) {
      router.push(`/card/${sealedInstance.instanceId}` as any);
    }
  };

  const handleToggleTask = async (taskId: string) => {
    const updated = await TaskRepository.toggleTask(taskId);
    setTasks(updated);
    const updatedPuzzle = await TaskRepository.getPuzzleState();
    setPuzzleState(updatedPuzzle);
    const toggled = updated.find((t) => t.id === taskId);
    if (toggled?.status === 'COMPLETED') {
      showNotice({
        title: '小事完成 ✦',
        subtitle: toggled.title,
        tone: 'success',
        icon: '✓',
      });
    } else {
      MicroSound.tick();
    }
  };

  const handlePressTaskDetail = (taskId: string) => {
    router.push(`/task/${taskId}` as any);
  };

  const handlePressPuzzle = () => {
    setShowPuzzleModal(true);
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

  return (
    <View style={styles.screen}>
      {/* 1. 独立全屏背景：严格按照《背景图片使用规则》覆盖全屏容器，不烘焙前景 */}
      <FullscreenThemeBackground />

      {/* 2. 顶部手绘品牌与动态实时日期状态栏（小猫提醒图标复用为「给玩家的一封信」入口） */}
      <BrandHeader
        dateText={getHeaderDateText()}
        hasUnreadNotifications={hasUnreadLetter}
        onPressNotification={() => {
          setShowLetterModal(true);
          setHasUnreadLetter(false);
          void markPlayerLetterRead();
        }}
      />

      {(() => {
        const moodNode = (
          <StaggeredEntrance index={0} reduceMotion={reduceMotion}>
            <ContextSelectorCard
              onOpenRitual={() => setShowRitualModal(true)}
              onOpenMoodDial={() => {
                setOpenPackAfterMoodDial(false);
                setShowMoodDial(true);
              }}
            />
          </StaggeredEntrance>
        );

        const packVitrineNode = (
          <StaggeredEntrance index={1} reduceMotion={reduceMotion}>
            <HolographicPackCard
              onOpenPack={() => void handleOpenPack()}
              packImage={pack?.sealedImage}
              quote={pack?.dailyQuote || '今天也没啥事，要不要拆一包？'}
              packTitle={pack?.subtitle || 'SERIES 01 // HOLO FOIL EDITION'}
              showcaseState={showcaseState}
              isSealedCard={showcaseState === 'SEALED'}
              sealedCard={sealedCard || undefined}
              onPressCard={handlePressSealedCard}
              onExtraOpenPack={() => void handleOpenPack()}
            />
          </StaggeredEntrance>
        );

        const tasksNode = (
          <StaggeredEntrance index={2} reduceMotion={reduceMotion}>
            <DailyTasksPanel
              tasks={tasks}
              onToggleTask={handleToggleTask}
              onPressTaskDetail={handlePressTaskDetail}
              onPressAllTasks={() => {
                try {
                  router.push('/tasks' as any);
                } catch {
                  router.navigate('/tasks' as any);
                }
              }}
            />
          </StaggeredEntrance>
        );

        const puzzleNode = puzzleState ? (
          <StaggeredEntrance index={3} reduceMotion={reduceMotion}>
            <PuzzlePreviewPanel
              puzzleState={puzzleState}
              onPress={handlePressPuzzle}
            />
          </StaggeredEntrance>
        ) : null;

        const todayBannersNode = (
          <StaggeredEntrance index={4} reduceMotion={reduceMotion}>
          <TouchableOpacity
            style={[
              styles.todayDrawBanner,
              {
                backgroundColor: isDark
                  ? 'rgba(17, 19, 27, 0.88)'
                  : 'rgba(255, 255, 255, 0.94)',
                borderColor: colors.border,
                marginHorizontal: isDesktop ? 0 : componentSizes.pageHorizontalPadding, // 20 px
              },
            ]}
            onPress={() => void handleOpenPack()}
            activeOpacity={0.85}
          >
            <View
              style={[
                styles.todayDrawLeft,
                { borderColor: colors.gold },
              ]}
            >
              <Image
                source={require('../../../assets/today_draw_minicard.png')}
                style={styles.todayDrawMiniCard}
                contentFit="cover"
              />
            </View>
            <View style={styles.todayDrawContent}>
              <Text style={[styles.todayDrawTitle, { color: colors.textPrimary }]}>
                {showcaseState === 'SEALED' && sealedCard
                  ? `待启封 · ${sealedCard.title}`
                  : showcaseState === 'COLLECTED' && sealedCard
                  ? `今日已藏 · ${sealedCard.title}`
                  : '今日抽卡'}
              </Text>
              <Text style={[styles.todayDrawSubtitle, { color: colors.textSecondary }]}>
                {showcaseState === 'SEALED'
                  ? '轻触进入 3D 舞台，长按即可破除封印'
                  : showcaseState === 'COLLECTED'
                  ? '想继续收集？再拆一包开启新奇遇'
                  : '让生活成为一种收藏'}
              </Text>
            </View>
            <View
              style={[
                styles.todayDrawArrowBtn,
                {
                  backgroundColor: isDark
                    ? 'rgba(255, 255, 255, 0.08)'
                    : 'rgba(36, 68, 92, 0.08)',
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.todayDrawArrow, { color: colors.textPrimary }]}>
                ›
              </Text>
            </View>
          </TouchableOpacity>

          {/* 命运 3 选 1 主题盲盒入口 */}
          <TouchableOpacity
            style={[
              styles.todayDrawBanner,
              {
                marginTop: -8,
                backgroundColor: isDark
                  ? 'rgba(22, 34, 62, 0.9)'
                  : 'rgba(255, 251, 235, 0.95)',
                borderColor: colors.gold,
                marginHorizontal: isDesktop ? 0 : componentSizes.pageHorizontalPadding,
              },
            ]}
            onPress={() => {
              const count = draftPack?.availableDraws ?? 0;
              if (count > 0) {
                router.push(`/pack/opening?packId=${DESTINY_DRAFT_PACK_ID}` as any);
              } else {
                Alert.alert(
                  '暂无可用盲盒',
                  '当前「命运 3 选 1」盲盒已拆完，前往「个人页 → 奇遇成就馆」完成成就即可免费领取限定卡包！',
                  [
                    { text: '知道了', style: 'cancel' },
                    { text: '去成就馆看看', onPress: () => router.push('/(tabs)/profile' as any) },
                  ]
                );
              }
            }}
            activeOpacity={0.85}
          >
            <View style={[styles.todayDrawLeft, { borderColor: colors.gold, alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? '#0B1325' : '#FEF3C7' }]}>
              <Text style={{ fontSize: 22 }}>🎴</Text>
            </View>
            <View style={styles.todayDrawContent}>
              <Text style={[styles.todayDrawTitle, { color: colors.textPrimary }]}>
                ✦ 命运 3 选 1 · 限定奇遇盲盒（剩余 {draftPack?.availableDraws ?? 0} 包）
              </Text>
              <Text style={[styles.todayDrawSubtitle, { color: colors.textSecondary }]}>
                拆出 3 张只留 1 张心仪奇遇，其余 2 张化作星尘消散
              </Text>
            </View>
            <View
              style={[
                styles.todayDrawArrowBtn,
                {
                  backgroundColor: isDark
                    ? 'rgba(253, 224, 71, 0.16)'
                    : 'rgba(217, 119, 6, 0.14)',
                  borderColor: colors.gold,
                },
              ]}
            >
              <Text style={[styles.todayDrawArrow, { color: colors.gold }]}>
                ›
              </Text>
            </View>
          </TouchableOpacity>
          </StaggeredEntrance>
        );

        return (
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={colors.holoBlue}
              />
            }
          >
            {isDesktop ? (
              <View style={styles.desktopGrid}>
                <View style={styles.desktopLeftCol}>
                  {packVitrineNode}
                  {todayBannersNode}
                </View>
                <View style={styles.desktopRightCol}>
                  {moodNode}
                  {tasksNode}
                  {puzzleNode}
                </View>
              </View>
            ) : (
              <>
                {moodNode}
                {packVitrineNode}
                {tasksNode}
                {puzzleNode}
                {todayBannersNode}
              </>
            )}
          </ScrollView>
        );
      })()}

      {/* 飞星入卡册动效 */}
      {showFlyingStar && (
        <FlyingStarToAlbum onComplete={handleFlyingStarComplete} />
      )}

      {/* 今日拼图 5 切片真实藏品画框弹窗 */}
      <PuzzleShowcaseModal
        visible={showPuzzleModal}
        puzzleState={puzzleState}
        onClose={() => setShowPuzzleModal(false)}
        onGoTasks={() => router.push('/tasks' as any)}
      />

      {/* 首次开屏星盘滑轮 + 4 题滑卡 MBTI 趣味小测 */}
      <OnboardingRitualModal
        visible={showRitualModal}
        onClose={() => setShowRitualModal(false)}
        onCompleted={(_ctx, openDial) => {
          if (openDial) {
            setOpenPackAfterMoodDial(false);
            setShowMoodDial(true);
          }
        }}
      />

      {/* 参考图同款暗夜潮玩版：弧形刻度心情拨盘 + 实时变脸软胶小猫 */}
      <MoodDialModal
        visible={showMoodDial}
        ctaLabel={openPackAfterMoodDial ? '✦ 锁定心情并拆开盲袋 →' : '✦ 锁定此刻频率'}
        onClose={() => {
          setShowMoodDial(false);
          setOpenPackAfterMoodDial(false);
        }}
        onConfirmed={() => {
          const shouldOpen = openPackAfterMoodDial;
          setOpenPackAfterMoodDial(false);
          if (shouldOpen) {
            router.push('/pack/opening');
          }
        }}
      />

      {/* 给玩家的一封信（从右上角小猫图标打开） */}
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
    paddingBottom: 118,
  },
  desktopGrid: {
    width: '100%',
    maxWidth: 1160,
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
  todayDrawBanner: {
    marginTop: 2,
    marginBottom: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: componentSizes.cardRadius, // 16–18 px
    borderWidth: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 3,
  },
  todayDrawLeft: {
    width: 44,
    height: 44,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1.5,
  },
  todayDrawMiniCard: {
    width: '100%',
    height: '100%',
  },
  todayDrawContent: {
    flex: 1,
    marginLeft: 14,
  },
  todayDrawTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  todayDrawSubtitle: {
    fontSize: 12,
    marginTop: 2,
    letterSpacing: 0.2,
  },
  todayDrawArrowBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  todayDrawArrow: {
    fontSize: 20,
    fontWeight: '700',
    marginTop: -2,
  },
});
