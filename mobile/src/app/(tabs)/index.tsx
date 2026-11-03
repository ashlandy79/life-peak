import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  RefreshControl,
  Alert,
} from 'react-native';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { BrandHeader } from '../../components/BrandHeader';
import { HolographicPackCard } from '../../components/HolographicPackCard';
import { DailyTasksPanel } from '../../components/DailyTasksPanel';
import { PuzzlePreviewPanel } from '../../components/PuzzlePreviewPanel';
import { FlyingStarToAlbum } from '../../components/FlyingStarToAlbum';
import { FullscreenThemeBackground } from '../../components/FullscreenThemeBackground';
import { TaskRepository } from '../../services/TaskRepository';
import { PackRepository } from '../../services/PackRepository';
import { CollectionRepository } from '../../services/CollectionRepository';
import { CardRepository } from '../../services/CardRepository';
import { BadgeService } from '../../services/BadgeService';
import { TaskItem, PuzzleState } from '../../types/task';
import { PackDefinition } from '../../types/pack';
import { CardDefinition, UserCardInstance } from '../../types/card';
import { useTheme } from '../../theme/ThemeContext';
import { componentSizes, typography } from '../../theme/tokens';

export default function HomeScreen() {
  const router = useRouter();
  const searchParams = useLocalSearchParams<{ flyStar?: string }>();
  const { colors, isDark } = useTheme();

  const [pack, setPack] = useState<PackDefinition | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [puzzleState, setPuzzleState] = useState<PuzzleState | null>(null);
  const [sealedCard, setSealedCard] = useState<CardDefinition | null>(null);
  const [sealedInstance, setSealedInstance] = useState<UserCardInstance | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [showFlyingStar, setShowFlyingStar] = useState(false);

  useEffect(() => {
    if (searchParams.flyStar === '1') {
      setShowFlyingStar(true);
    }
  }, [searchParams.flyStar]);

  const loadData = useCallback(async () => {
    try {
      const dailyPack = await PackRepository.getDailyPack();
      const dailyTasks = await TaskRepository.getDailyTasks();
      const puzzle = await TaskRepository.getPuzzleState();

      // Check if there is an active sealed card drawn today
      const latestInst = await CollectionRepository.getLatestSealedOrActiveInstance();
      if (latestInst && latestInst.status === 'SEALED') {
        const c = await CardRepository.getCardById(latestInst.cardId);
        if (c) {
          setSealedCard(c);
          setSealedInstance(latestInst);
        } else {
          setSealedCard(null);
          setSealedInstance(null);
        }
      } else {
        setSealedCard(null);
        setSealedInstance(null);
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

  const handleOpenPack = () => {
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
  };

  const handlePressTaskDetail = (taskId: string) => {
    router.push(`/task/${taskId}` as any);
  };

  const handlePressPuzzle = () => {
    Alert.alert(
      '今日拼图',
      '完成今日小事即可收集拼图片段！集齐 5 片将合成一张特别限定纪念海报。',
      [{ text: '知道了' }]
    );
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

      {/* 2. 顶部手绘品牌与日期状态栏 (适配安全区) */}
      <BrandHeader
        dateText="10月27日 星期二"
        onPressNotification={() => {
          Alert.alert('每日奇遇提醒', '今天还有微习惯小事未完成，卡包等待开启！');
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
            tintColor={colors.holoBlue}
          />
        }
      >
        {/* 3. 中间区域：居中卡包与毛玻璃操作区域 */}
        <HolographicPackCard
          onOpenPack={handleOpenPack}
          packImage={pack?.sealedImage}
          quote={pack?.dailyQuote || '今天也会有好事发生吧'}
          packTitle={pack?.subtitle || '城市漫游 · 生活奇遇卡包'}
          isSealedCard={!!sealedCard}
          sealedCard={sealedCard || undefined}
          onPressCard={handlePressSealedCard}
        />

        {/* 4. 每日小事任务面板 (左右 20px 边距，圆角 22px) */}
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

        {/* 5. 今日拼图进度预览 */}
        {puzzleState && (
          <PuzzlePreviewPanel
            puzzleState={puzzleState}
            onPress={handlePressPuzzle}
          />
        )}

        {/* 6. 今日抽卡快捷入口长条 (圆角 18px，左右 20px) */}
        <TouchableOpacity
          style={[
            styles.todayDrawBanner,
            {
              backgroundColor: isDark
                ? 'rgba(16, 38, 64, 0.88)'
                : 'rgba(255, 253, 247, 0.92)',
              borderColor: colors.border,
              marginHorizontal: componentSizes.pageHorizontalPadding, // 20 px
            },
          ]}
          onPress={handleOpenPack}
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
              今日抽卡
            </Text>
            <Text style={[styles.todayDrawSubtitle, { color: colors.textSecondary }]}>
              让生活成为一种收藏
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
      </ScrollView>

      {/* Flying Star into Album TabBar Animation */}
      {showFlyingStar && (
        <FlyingStarToAlbum onComplete={handleFlyingStarComplete} />
      )}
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
    paddingBottom: 36,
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
