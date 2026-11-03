import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import Svg, { Path } from 'react-native-svg';
import { TaskItem } from '../types/task';
import { useTheme } from '../theme/ThemeContext';
import { DoodleCat, DoodleSparkle } from './DoodleDeco';
import { typography, componentSizes } from '../theme/tokens';
import { SettingsRepository } from '../services/SettingsRepository';

interface DailyTasksPanelProps {
  tasks: TaskItem[];
  onToggleTask: (taskId: string) => void;
  onPressTaskDetail?: (taskId: string) => void;
  onPressAllTasks?: () => void;
}

export const DailyTasksPanel: React.FC<DailyTasksPanelProps> = ({
  tasks,
  onToggleTask,
  onPressTaskDetail,
  onPressAllTasks,
}) => {
  const { colors, isDark } = useTheme();
  const completedCount = tasks.filter((t) => t.status === 'COMPLETED').length;
  const totalCount = tasks.length;

  const handleToggle = async (taskId: string) => {
    try {
      const s = await SettingsRepository.getSettings();
      if (s.hapticsEnabled && Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    } catch {
      // ignore
    }
    onToggleTask(taskId);
  };

  const containerBg = isDark
    ? 'rgba(16, 38, 64, 0.90)'
    : 'rgba(255, 253, 247, 0.94)';
  const itemBg = isDark
    ? 'rgba(255, 255, 255, 0.04)'
    : 'rgba(243, 237, 226, 0.55)';
  const itemBorder = isDark
    ? 'rgba(255, 255, 255, 0.06)'
    : 'rgba(217, 203, 183, 0.45)';

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: containerBg,
          borderColor: colors.border,
          marginHorizontal: componentSizes.pageHorizontalPadding, // 严格规范 20 px
        },
      ]}
    >
      {/* 顶部微光装饰 */}
      {isDark && <div className="golden-sheen-beam-night" />}
      {!isDark && <div className="golden-sheen-beam-day" />}

      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Text style={[styles.titleText, { color: colors.textPrimary }]}>
            今日小事
          </Text>
        </View>

        <View style={styles.headerRightActions}>
          <View
            style={[
              styles.badge,
              {
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(36, 68, 92, 0.08)',
                borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(36, 68, 92, 0.15)',
              },
            ]}
          >
            <Text style={[styles.badgeText, { color: isDark ? colors.textPrimary : colors.brand }]}>
              {completedCount}/{totalCount}
            </Text>
          </View>
          {onPressAllTasks && (
            <TouchableOpacity
              style={[
                styles.allTasksBtn,
                {
                  backgroundColor: isDark ? 'rgba(101, 189, 242, 0.12)' : 'rgba(36, 68, 92, 0.06)',
                  borderColor: isDark ? 'rgba(101, 189, 242, 0.3)' : 'rgba(36, 68, 92, 0.2)',
                },
              ]}
              onPress={onPressAllTasks}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text
                style={[
                  styles.allTasksBtnText,
                  { color: isDark ? colors.holoBlue : colors.brand },
                ]}
              >
                全部任务 →
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <Text style={[styles.subtitleText, { color: colors.textSecondary }]}>
        完成小任务，积累你的小确幸
      </Text>

      {/* Task list */}
      <View style={styles.listContainer}>
        {tasks.map((task) => {
          const isDone = task.status === 'COMPLETED';
          return (
            <TouchableOpacity
              key={task.id}
              style={[
                styles.taskItem,
                {
                  backgroundColor: itemBg,
                  borderColor: itemBorder,
                },
                isDone && { opacity: 0.68 },
              ]}
              onPress={() => (onPressTaskDetail ? onPressTaskDetail(task.id) : handleToggle(task.id))}
              activeOpacity={0.75}
            >
              {/* Checkbox (图3 圆形勾选框) */}
              <TouchableOpacity
                style={[
                  styles.checkbox,
                  {
                    borderColor: isDone
                      ? colors.gold
                      : isDark
                      ? 'rgba(255, 255, 255, 0.3)'
                      : 'rgba(38, 56, 74, 0.35)',
                    backgroundColor: isDone
                      ? colors.brand
                      : isDark
                      ? 'rgba(0, 0, 0, 0.2)'
                      : 'rgba(255, 255, 255, 0.6)',
                  },
                ]}
                onPress={() => handleToggle(task.id)}
                activeOpacity={0.8}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                {isDone ? (
                  <Svg width={12} height={12} viewBox="0 0 24 24">
                    <Path
                      d="M20 6 L9 17 L4 12"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Svg>
                ) : null}
              </TouchableOpacity>

              {/* Title & Tag */}
              <View style={styles.taskTextWrapper}>
                <Text
                  style={[
                    styles.taskTitle,
                    { color: colors.textPrimary },
                    isDone && {
                      textDecorationLine: 'line-through',
                      color: colors.textSecondary,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {task.title}
                </Text>
              </View>

              {/* Reward indicator */}
              {task.rewardPuzzlePieceIndex !== undefined && (
                <View
                  style={[
                    styles.rewardTag,
                    {
                      backgroundColor: isDone
                        ? isDark
                          ? 'rgba(229, 194, 125, 0.15)'
                          : 'rgba(214, 174, 114, 0.18)'
                        : isDark
                        ? 'rgba(255, 255, 255, 0.05)'
                        : 'rgba(0, 0, 0, 0.04)',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.rewardTagText,
                      { color: isDone ? colors.gold : colors.textSecondary },
                    ]}
                  >
                    {isDone ? '✦ 拼图已得' : '+1 拼图'}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* 底部暖心寄语与小猫 (图3 规范) */}
      <View style={styles.footerRow}>
        <Text style={[styles.footerText, { color: colors.textSecondary }]}>
          今天又是元气满满的一天！
        </Text>
        <DoodleCat size={22} color={colors.textSecondary} />
      </View>

      <style>{`
        .golden-sheen-beam-night {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 1.5px;
          border-radius: 22px 22px 0 0;
          background: linear-gradient(90deg, rgba(229, 194, 125, 0) 0%, rgba(229, 194, 125, 0.7) 50%, rgba(229, 194, 125, 0) 100%);
          pointer-events: none;
        }
        .golden-sheen-beam-day {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 1.5px;
          border-radius: 22px 22px 0 0;
          background: linear-gradient(90deg, rgba(214, 174, 114, 0) 0%, rgba(214, 174, 114, 0.6) 50%, rgba(214, 174, 114, 0) 100%);
          pointer-events: none;
        }
      `}</style>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: componentSizes.panelRadius, // 严格规范 22 px
    padding: 18,
    marginTop: 6,
    marginBottom: 16,
    borderWidth: 1.2,
    position: 'relative',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  titleText: {
    fontSize: typography.sectionTitle.fontSize, // 18 px
    fontWeight: '600',
    lineHeight: typography.sectionTitle.lineHeight, // 26 px
    letterSpacing: 0.5,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  allTasksBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
  },
  allTasksBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  subtitleText: {
    fontSize: typography.caption.fontSize, // 12 px
    lineHeight: typography.caption.lineHeight, // 18 px
    marginTop: 2,
    marginBottom: 12,
    letterSpacing: 0.2,
  },
  listContainer: {
    gap: 8,
  },
  taskItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: componentSizes.cardRadius, // 16 px
    borderWidth: 1,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  taskTextWrapper: {
    flex: 1,
  },
  taskTitle: {
    fontSize: typography.body.fontSize, // 14 px
    lineHeight: typography.body.lineHeight, // 22 px
    fontWeight: '500',
  },
  rewardTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  rewardTagText: {
    fontSize: 11,
    fontWeight: '600',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(150, 150, 150, 0.12)',
  },
  footerText: {
    fontSize: 12,
    fontWeight: '400',
    letterSpacing: 0.3,
  },
});
