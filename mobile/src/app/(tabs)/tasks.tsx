import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  LayoutAnimation,
  UIManager,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../theme/ThemeContext';
import { FullscreenThemeBackground } from '../../components/FullscreenThemeBackground';
import { CollectionRepository } from '../../services/CollectionRepository';
import { CardRepository } from '../../services/CardRepository';
import { DrawService } from '../../services/DrawService';
import { TaskRepository } from '../../services/TaskRepository';
import { SettingsRepository } from '../../services/SettingsRepository';
import { CardDefinition, UserCardInstance } from '../../types/card';
import { formatPersonalSerial } from '../../types/memory';
import { TaskItem, PuzzleState } from '../../types/task';
import { DoodleSparkle, DoodlePuzzlePiece } from '../../components/DoodleDeco';
import { showNotice } from '../../services/NoticeService';
import { MicroSound } from '../../services/MicroSoundService';
import { componentSizes, spacing, typography } from '../../theme/tokens';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface PendingCardQuest {
  instance: UserCardInstance;
  card: CardDefinition;
}

/**
 * LIFE PACK V1.0 一级 Tab「任务」：
 * - 第一主责：展示当前已抽出待完成的卡片奇遇（提供「接受 / 继续奇遇 / 稍后再做」轻操作）
 * - 第二补充（可折叠/可在设置默认关闭）：轻量今日小事，绝不和抽卡形成两套强迫作业
 * - 完整适配暖纸白 Light 与柔和深墨蓝 Dark 双主题
 */
export default function TasksTabScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();

  const [pendingQuests, setPendingQuests] = useState<PendingCardQuest[]>([]);
  const [recentCollected, setRecentCollected] = useState<PendingCardQuest[]>([]);
  const [microTasks, setMicroTasks] = useState<TaskItem[]>([]);
  const [puzzleState, setPuzzleState] = useState<PuzzleState | null>(null);
  const [microTasksExpanded, setMicroTasksExpanded] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    SettingsRepository.getSettings().then((s) => {
      if (active) setMicroTasksExpanded(Boolean(s.showDailyMicroTasks));
    });
    const unsub = SettingsRepository.subscribe((s) => {
      if (active) setMicroTasksExpanded(Boolean(s.showDailyMicroTasks));
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const loadData = useCallback(async () => {
    try {
      const [instances, allCards, dailyTasks, puzzle] = await Promise.all([
        CollectionRepository.getUserCardInstances(),
        CardRepository.getAllCards(),
        TaskRepository.getDailyTasks(),
        TaskRepository.getPuzzleState(),
      ]);

      const cardMap = new Map<string, CardDefinition>();
      for (const c of allCards || []) {
        if (c?.id) cardMap.set(c.id, c);
      }

      const pending: PendingCardQuest[] = [];
      const collected: PendingCardQuest[] = [];
      for (const inst of instances || []) {
        const card = cardMap.get(inst.cardId);
        if (!card) continue;
        if (inst.status === 'SEALED' || inst.status === 'ACTIVE' || inst.status === 'COMPLETED') {
          pending.push({ instance: inst, card });
        } else if (inst.status === 'COLLECTED') {
          collected.push({ instance: inst, card });
        }
      }

      setPendingQuests(pending);
      setRecentCollected(collected.slice(0, 4));
      setMicroTasks(dailyTasks.slice(0, 4));
      setPuzzleState(puzzle);
    } catch (err) {
      console.warn('[TasksTab] Failed to load tasks:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData])
  );

  const triggerHaptic = (style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
    if (Platform.OS !== 'web') {
      try {
        void Haptics.impactAsync(style);
      } catch {}
    }
  };

  const handleAcceptQuest = async (instanceId: string) => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    MicroSound.tick();
    await CollectionRepository.acceptTask(instanceId);
    await loadData();
    showNotice({
      title: '已接下这次奇遇',
      subtitle: '按自己的节奏去体验就好，随时回来收藏',
      tone: 'info',
    });
  };

  const handleSwapQuest = async (instanceId: string, cardId: string) => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
    MicroSound.tick();
    const swapped = await DrawService.swapPendingQuest(instanceId, cardId, {
      preferSoloOrIndoor: true,
    });
    if (swapped) {
      await loadData();
      showNotice({
        title: '已换一张更合适的奇遇',
        subtitle: `${swapped.card.title}（零惩罚）`,
        tone: 'info',
      });
    }
  };

  const handleToggleMicroTask = async (taskId: string) => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    const updated = await TaskRepository.toggleTask(taskId);
    setMicroTasks(updated.slice(0, 4));
    const nextPuzzle = await TaskRepository.getPuzzleState();
    setPuzzleState(nextPuzzle);
    const toggled = updated.find((t) => t.id === taskId);
    if (toggled?.status === 'COMPLETED') {
      showNotice({
        title: '小事已完成 ✦',
        subtitle: toggled.title,
        tone: 'success',
        icon: '✓',
      });
    } else {
      MicroSound.tick();
    }
  };

  const handleToggleMicroSection = () => {
    MicroSound.tick();
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setMicroTasksExpanded((prev) => !prev);
  };

  const completedMicroCount = microTasks.filter((t) => t.status === 'COMPLETED').length;

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      <FullscreenThemeBackground />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, 18),
            paddingBottom: Math.max(insets.bottom, 20) + componentSizes.tabBarBottomClearance,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.innerWrap}>
          {/* 顶部页面标题 */}
          <View style={styles.pageHeader}>
            <View style={styles.titleRow}>
              <Text style={[styles.pageTitle, { color: colors.textPrimary }]}>任务</Text>
              <DoodleSparkle size={18} color={colors.gold} />
            </View>
            <Text style={[styles.pageSubtitle, { color: colors.textSecondary }]}>
              任务是生活邀请，不是命令。不完成没有惩罚，不记录也可以收藏。
            </Text>
          </View>

          {/* 1. 核心区：当前抽出的卡片奇遇 */}
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              当前卡片奇遇
            </Text>
            <Text style={[styles.sectionCount, { color: colors.textSecondary }]}>
              {pendingQuests.length > 0 ? `${pendingQuests.length} 张进行中` : '轻松待命中'}
            </Text>
          </View>

          {loading ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                正在整理今日奇遇…
              </Text>
            </View>
          ) : pendingQuests.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                此刻没有待完成的卡片奇遇
              </Text>
              <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                想开启一件小小的新鲜事时，回首页拆开今日卡包就好。
              </Text>
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: colors.textPrimary }]}
                onPress={() => router.navigate('/(tabs)' as any)}
                activeOpacity={0.85}
              >
                <Text style={[styles.primaryBtnText, { color: colors.surface }]}>
                  回首页看看今日卡包 →
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            pendingQuests.map(({ instance, card }) => {
              const isAccepted = instance.status === 'ACTIVE';
              const isCompletedPending = instance.status === 'COMPLETED';
              const locationHint =
                card.contextMatch?.mobility === 'still'
                  ? '室内可做'
                  : card.contextMatch?.mobility === 'explore'
                  ? '适合出门'
                  : '室内外皆可';
              const budgetHint = card.requiresPurchase ? '含可选消费（有免费替代）' : '零预算';

              return (
                <View
                  key={instance.instanceId}
                  style={[
                    styles.questCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.questTopRow}>
                    <Image
                      source={card.previewImage}
                      style={[styles.questThumb, { borderColor: colors.border }]}
                      contentFit="cover"
                    />
                    <View style={styles.questMetaCol}>
                      <View style={styles.statusChipRow}>
                        <View
                          style={[
                            styles.statusPill,
                            {
                              backgroundColor: isCompletedPending
                                ? isDark
                                  ? 'rgba(218, 179, 108, 0.22)'
                                  : 'rgba(196, 137, 46, 0.14)'
                                : isAccepted
                                ? isDark
                                  ? 'rgba(107, 169, 142, 0.22)'
                                  : 'rgba(91, 154, 125, 0.14)'
                                : colors.surfaceSecondary,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusPillText,
                              {
                                color: isCompletedPending
                                  ? colors.gold
                                  : isAccepted
                                  ? colors.success
                                  : colors.textSecondary,
                              },
                            ]}
                          >
                            {isCompletedPending
                              ? '待铸卡收藏 · COMPLETED'
                              : isAccepted
                              ? '进行中 · ACTIVE'
                              : '待接受 · SEALED'}
                          </Text>
                        </View>
                        <Text style={[styles.cardCodeText, { color: colors.textSecondary }]}>
                          {card.cardCode}
                        </Text>
                      </View>

                      <Text style={[styles.questTitle, { color: colors.textPrimary }]}>
                        {card.title}
                      </Text>

                      <View style={styles.hintsRow}>
                        <Text style={[styles.hintTag, { color: colors.textSecondary }]}>
                          约 {card.taskDurationMinutes || 15} 分钟
                        </Text>
                        <Text style={[styles.hintDot, { color: colors.textSecondary }]}>·</Text>
                        <Text style={[styles.hintTag, { color: colors.textSecondary }]}>
                          {locationHint}
                        </Text>
                        <Text style={[styles.hintDot, { color: colors.textSecondary }]}>·</Text>
                        <Text style={[styles.hintTag, { color: colors.textSecondary }]}>
                          {budgetHint}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <Text style={[styles.questTaskBody, { color: colors.textPrimary }]}>
                    {card.taskTitle.replace(/\n/g, ' ')}
                  </Text>

                  {(card.fallbackPlan || card.safetyNotes) ? (
                    <View
                      style={[
                        styles.fallbackBox,
                        { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
                      ]}
                    >
                      {card.fallbackPlan ? (
                        <Text style={[styles.fallbackText, { color: colors.textSecondary }]}>
                          低电量平替：{card.fallbackPlan}
                        </Text>
                      ) : null}
                      {card.safetyNotes ? (
                        <Text style={[styles.fallbackText, { color: colors.textSecondary, marginTop: card.fallbackPlan ? 4 : 0 }]}>
                          安全提醒：{card.safetyNotes}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}

                  <View style={styles.questActionRow}>
                    {instance.status === 'SEALED' && (
                      <TouchableOpacity
                        style={[
                          styles.secondaryBtn,
                          { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
                        ]}
                        onPress={() => void handleAcceptQuest(instance.instanceId)}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.secondaryBtnText, { color: colors.textPrimary }]}>
                          接受邀请
                        </Text>
                      </TouchableOpacity>
                    )}

                    {!isCompletedPending && (
                      <TouchableOpacity
                        style={[
                          styles.secondaryBtn,
                          { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
                        ]}
                        onPress={() => void handleSwapQuest(instance.instanceId, card.id)}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.secondaryBtnText, { color: colors.textSecondary }]}>
                          换一个
                        </Text>
                      </TouchableOpacity>
                    )}

                    <TouchableOpacity
                      style={[
                        styles.primaryBtnFlex,
                        { backgroundColor: colors.textPrimary },
                      ]}
                      onPress={() => router.push(`/card/${instance.instanceId}` as any)}
                      activeOpacity={0.85}
                    >
                      <Text style={[styles.primaryBtnText, { color: colors.surface }]}>
                        {isCompletedPending
                          ? '进入记忆铸卡 →'
                          : isAccepted
                          ? '去完成并铸卡 →'
                          : '查看卡片 →'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}

          {/* 2. 可选折叠区：轻量今日小事（默认收起，不制造第二套作业） */}
          <View
            style={[
              styles.microSectionCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <TouchableOpacity
              onPress={handleToggleMicroSection}
              activeOpacity={0.8}
              style={styles.microHeaderRow}
            >
              <View style={styles.microHeaderLeft}>
                <DoodlePuzzlePiece size={17} color={colors.gold} filled />
                <View>
                  <Text style={[styles.microHeaderTitle, { color: colors.textPrimary }]}>
                    轻量日常灵感（可选）
                  </Text>
                  <Text style={[styles.microHeaderSub, { color: colors.textSecondary }]}>
                    {`已完成 ${completedMicroCount}/${microTasks.length} · 拼图 ${
                      puzzleState?.collectedPieceIndices?.length ?? 0
                    }/${puzzleState?.totalPieces ?? 5}`}
                  </Text>
                </View>
              </View>
              <Text style={[styles.microToggleText, { color: colors.accent }]}>
                {microTasksExpanded ? '收起 ▲' : '展开 ▼'}
              </Text>
            </TouchableOpacity>

            {microTasksExpanded && (
              <View style={styles.microListWrap}>
                {microTasks.map((task) => {
                  const done = task.status === 'COMPLETED';
                  return (
                    <View
                      key={task.id}
                      style={[
                        styles.microRow,
                        {
                          backgroundColor: colors.surfaceSecondary,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <TouchableOpacity
                        onPress={() => void handleToggleMicroTask(task.id)}
                        style={[
                          styles.checkCircle,
                          {
                            borderColor: done ? colors.success : colors.textSecondary,
                            backgroundColor: done ? colors.success : 'transparent',
                          },
                        ]}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        accessibilityLabel={task.title}
                      >
                        {done && <Text style={styles.checkMark}>✓</Text>}
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.microTextCol}
                        activeOpacity={0.75}
                        onPress={() => router.push(`/task/${task.id}` as any)}
                      >
                        <Text
                          style={[
                            styles.microTaskTitle,
                            {
                              color: done ? colors.textSecondary : colors.textPrimary,
                              textDecorationLine: done ? 'line-through' : 'none',
                            },
                          ]}
                        >
                          {task.title}
                        </Text>
                        <Text style={[styles.microTaskMeta, { color: colors.textSecondary }]}>
                          {`${task.categoryLabel} · 约 ${task.durationMinutes} 分钟`}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {/* 3. 最近已收藏回看轻入口 */}
          {recentCollected.length > 0 && (
            <View style={styles.recentBlock}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                  最近完成的奇遇
                </Text>
                <TouchableOpacity onPress={() => router.navigate('/(tabs)/album' as any)}>
                  <Text style={[styles.linkText, { color: colors.accent }]}>查看卡册 ›</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.recentRow}>
                {recentCollected.map(({ instance, card }) => (
                  <TouchableOpacity
                    key={instance.instanceId}
                    activeOpacity={0.85}
                    onPress={() => router.push(`/card/${instance.instanceId}?from=album` as any)}
                    style={[
                      styles.recentMiniCard,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Image
                      source={card.previewImage}
                      style={styles.recentThumb}
                      contentFit="cover"
                    />
                    <Text
                      style={[styles.recentTitle, { color: colors.textPrimary }]}
                      numberOfLines={1}
                    >
                      {card.title}
                    </Text>
                    {instance.personalSerialNumber ? (
                      <Text
                        style={[styles.recentSerial, { color: colors.textSecondary }]}
                        numberOfLines={1}
                      >
                        {formatPersonalSerial(instance.personalSerialNumber)}
                      </Text>
                    ) : null}
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scroll: {
    flex: 1,
    zIndex: 10,
  },
  scrollContent: {
    paddingHorizontal: spacing.pagePadding,
  },
  innerWrap: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
  },
  pageHeader: {
    marginBottom: 20,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pageTitle: {
    fontSize: typography.pageTitle.fontSize,
    fontWeight: '800',
    lineHeight: typography.pageTitle.lineHeight,
  },
  pageSubtitle: {
    fontSize: 13,
    lineHeight: 20,
    marginTop: 4,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: typography.sectionTitle.fontSize,
    fontWeight: '700',
  },
  sectionCount: {
    fontSize: 12,
    fontWeight: '600',
  },
  linkText: {
    fontSize: 13,
    fontWeight: '700',
  },
  emptyCard: {
    borderRadius: componentSizes.panelRadius,
    borderWidth: 1,
    padding: 22,
    alignItems: 'center',
    marginBottom: 18,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 16,
  },
  questCard: {
    borderRadius: componentSizes.panelRadius,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  questTopRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  questThumb: {
    width: 66,
    height: 88,
    borderRadius: 12,
    borderWidth: 1,
  },
  questMetaCol: {
    flex: 1,
    justifyContent: 'center',
  },
  statusChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  cardCodeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  questTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 4,
  },
  hintsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
  },
  hintTag: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  hintDot: {
    fontSize: 11,
  },
  questTaskBody: {
    fontSize: 14.5,
    lineHeight: 22,
    fontWeight: '600',
    marginBottom: 10,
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
    lineHeight: 18,
  },
  questActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryBtn: {
    minHeight: componentSizes.buttonSecondaryHeight,
    paddingHorizontal: 20,
    borderRadius: componentSizes.buttonSecondaryRadius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnFlex: {
    flex: 1,
    minHeight: componentSizes.buttonSecondaryHeight,
    borderRadius: componentSizes.buttonSecondaryRadius,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  primaryBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  secondaryBtn: {
    minHeight: componentSizes.buttonSecondaryHeight,
    paddingHorizontal: 16,
    borderRadius: componentSizes.buttonSecondaryRadius,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  microSectionCard: {
    borderRadius: componentSizes.panelRadius,
    borderWidth: 1,
    padding: 15,
    marginBottom: 20,
  },
  microHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: componentSizes.minTouchTarget,
  },
  microHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  microHeaderTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  microHeaderSub: {
    fontSize: 12,
    marginTop: 2,
  },
  microToggleText: {
    fontSize: 12.5,
    fontWeight: '700',
    paddingLeft: 8,
  },
  microListWrap: {
    marginTop: 12,
    gap: 8,
  },
  microRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  microTextCol: {
    flex: 1,
  },
  microTaskTitle: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  microTaskMeta: {
    fontSize: 11.5,
    marginTop: 2,
  },
  recentBlock: {
    marginTop: 4,
  },
  recentRow: {
    flexDirection: 'row',
    gap: 10,
  },
  recentMiniCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    paddingBottom: 6,
  },
  recentThumb: {
    width: '100%',
    aspectRatio: 3 / 4,
    marginBottom: 5,
  },
  recentTitle: {
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
    paddingHorizontal: 4,
  },
  recentSerial: {
    fontSize: 9.5,
    fontWeight: '600',
    textAlign: 'center',
    paddingHorizontal: 4,
    marginTop: 2,
  },
});
