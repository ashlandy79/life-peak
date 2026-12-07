import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { TaskRepository } from '../../services/TaskRepository';
import { CardRepository } from '../../services/CardRepository';
import { TaskItem } from '../../types/task';
import { CardDefinition } from '../../types/card';
import { useTheme } from '../../theme/ThemeContext';
import { FullscreenThemeBackground } from '../../components/FullscreenThemeBackground';
import { DoodleSparkle, DoodlePuzzlePiece } from '../../components/DoodleDeco';

export default function TaskDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { taskId } = useLocalSearchParams<{ taskId: string }>();

  const [task, setTask] = useState<TaskItem | null>(null);
  const [associatedCard, setAssociatedCard] = useState<CardDefinition | null>(null);

  useEffect(() => {
    async function load() {
      if (taskId) {
        const t = await TaskRepository.getTaskById(taskId);
        if (t) {
          setTask(t);
          if (t.associatedCardId) {
            const c = await CardRepository.getCardById(t.associatedCardId);
            if (c) setAssociatedCard(c);
          }
        }
      }
    }
    load();
  }, [taskId]);

  const handleToggleComplete = async () => {
    if (!task) return;
    if (Platform.OS !== 'web') {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        // ignore
      }
    }
    const updatedTasks = await TaskRepository.toggleTask(task.id);
    const updated = updatedTasks.find((t) => t.id === task.id);
    if (updated) setTask(updated);

    if (task.status !== 'COMPLETED') {
      router.push({
        pathname: `/task/complete/${task.associatedCardId || `task-${task.id}`}` as any,
        params: { title: task.title },
      });
    }
  };

  const panelBg = isDark ? 'rgba(17, 19, 27, 0.88)' : 'rgba(255, 255, 255, 0.94)';

  if (!task) {
    return (
      <View style={[styles.screen, styles.center, { backgroundColor: colors.bg }]}>
        <FullscreenThemeBackground />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>任务加载中...</Text>
      </View>
    );
  }

  const isDone = task.status === 'COMPLETED';

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg, paddingTop: Math.max(insets.top, 16) }]}>
      <FullscreenThemeBackground />
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          activeOpacity={0.7}
        >
          <Text style={[styles.backButtonText, { color: colors.textPrimary }]}>← 返回</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Category & Duration */}
        <View style={styles.metaRow}>
          <View style={[styles.badge, { backgroundColor: isDark ? 'rgba(124, 232, 255, 0.14)' : 'rgba(14, 165, 233, 0.12)' }]}>
            <Text style={[styles.badgeText, { color: colors.holoBlue }]}>{task.categoryLabel}</Text>
          </View>
          <Text style={[styles.durationText, { color: colors.textSecondary }]}>预计用时：{task.durationMinutes} 分钟</Text>
        </View>

        {/* Title */}
        <Text style={[styles.title, { color: colors.textPrimary }]}>{task.title}</Text>
        {task.subtitle && <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{task.subtitle}</Text>}

        {/* Description Card */}
        <View style={[styles.descCard, { backgroundColor: panelBg, borderColor: colors.border }]}>
          <Text style={[styles.descLabel, { color: colors.gold }]}>体验指引</Text>
          <Text style={[styles.descText, { color: colors.textPrimary }]}>{task.description}</Text>
        </View>

        {/* Reward Card */}
        <View style={[styles.rewardCard, { backgroundColor: panelBg, borderColor: colors.border }]}>
          <View style={styles.rewardHeader}>
            <DoodlePuzzlePiece size={18} color={colors.gold} filled />
            <Text style={[styles.rewardTitle, { color: colors.textPrimary }]}>完成奖励</Text>
          </View>
          <Text style={[styles.rewardDesc, { color: colors.textSecondary }]}>
            今日拼图片段 +1。记录完全自愿，即使不写手账也可以直接收获拼图与卡片。
          </Text>
        </View>

        {/* Associated Card preview if any */}
        {associatedCard && (
          <TouchableOpacity
            onPress={() => router.push(`/card/${associatedCard.id}` as any)}
            activeOpacity={0.82}
            style={[styles.associatedCardBox, { backgroundColor: panelBg, borderColor: colors.border }]}
          >
            <View style={styles.associatedHeader}>
              <DoodleSparkle size={16} color={colors.holoBlue} />
              <Text style={[styles.associatedLabel, { color: colors.holoBlue }]}>关联限定卡片 · 点击鉴赏</Text>
            </View>
            <Text style={[styles.associatedCardTitle, { color: colors.textPrimary }]}>
              {associatedCard.cardCode} · {associatedCard.title}
            </Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Action Footer */}
      <View style={[styles.footer, { backgroundColor: panelBg, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 20) }]}>
        <TouchableOpacity
          style={[
            styles.primaryButton,
            { backgroundColor: isDark ? '#F4F6FA' : '#0D1017' },
            isDone && { backgroundColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(13,16,23,0.08)' },
          ]}
          onPress={handleToggleComplete}
          activeOpacity={0.85}
        >
          <Text
            style={[
              styles.buttonText,
              { color: isDone ? colors.gold : isDark ? '#08090D' : '#F4F6FA' },
            ]}
          >
            {isDone ? '已完成这个小事 ✓' : '标记已完成体验 →'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    position: 'relative',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: 14,
  },
  topBar: {
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  backButton: {
    paddingVertical: 6,
  },
  backButtonText: {
    fontSize: 15,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
    marginBottom: 12,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  durationText: {
    fontSize: 12,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 14,
    marginTop: 4,
    marginBottom: 20,
  },
  descCard: {
    borderRadius: 18,
    padding: 18,
    borderWidth: 1.2,
    marginBottom: 16,
  },
  descLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  descText: {
    fontSize: 14,
    lineHeight: 22,
  },
  rewardCard: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    marginBottom: 16,
  },
  rewardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  rewardTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  rewardDesc: {
    fontSize: 12,
    lineHeight: 18,
  },
  associatedCardBox: {
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
  },
  associatedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  associatedLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  associatedCardTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  primaryButton: {
    paddingVertical: 14,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  primaryButtonDone: {},
  buttonText: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 1,
  },
  buttonTextDone: {},
});
