import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { MicroSound } from '../services/MicroSoundService';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export interface ExpandableFilterGroup {
  groupKey: string;
  title: string;
  activeKey: string;
  options: { key: string; label: string; count?: number }[];
  onSelect: (key: string) => void;
}

interface ExpandableFilterBarProps {
  groups: ExpandableFilterGroup[];
  summaryText?: string;
}

/**
 * 源自参考视频 07 · Expandable Tabs 分类标签展开面板：
 * - 默认收起为清爽单行胶囊条，节省卡册首屏空间
 * - 点击右侧「展开 ∨」平滑铺开为多列网格面板，选中后自动收回单行并高亮当前已选项
 */
export const ExpandableFilterBar: React.FC<ExpandableFilterBarProps> = ({
  groups,
  summaryText,
}) => {
  const { colors, isDark } = useTheme();
  const [expanded, setExpanded] = useState(false);

  const toggleExpand = () => {
    MicroSound.tick();
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded((prev) => !prev);
  };

  const handleSelectOption = (group: ExpandableFilterGroup, key: string) => {
    MicroSound.tick();
    group.onSelect(key);
    if (expanded) {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setExpanded(false);
    }
  };

  const primaryGroup = groups[0];
  const activeBadges = groups
    .map((g) => {
      const found = g.options.find((o) => o.key === g.activeKey);
      return found ? { groupTitle: g.title, label: found.label, isDefault: g.options[0]?.key === g.activeKey } : null;
    })
    .filter((b): b is { groupTitle: string; label: string; isDefault: boolean } => Boolean(b));

  const activeNonDefaultCount = activeBadges.filter((b) => !b.isDefault).length;

  return (
    <View
      style={[
        styles.wrapper,
        {
          backgroundColor: isDark
            ? 'rgba(17, 19, 27, 0.86)'
            : 'rgba(255, 255, 255, 0.94)',
          borderColor: expanded
            ? isDark
              ? 'rgba(124, 232, 255, 0.38)'
              : 'rgba(14, 165, 233, 0.35)'
            : colors.border,
        },
      ]}
    >
      {/* 顶部单行胶囊栏 + 右侧展开按钮 */}
      <View style={styles.collapsedRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.singleScrollContent}
          style={styles.singleScroll}
        >
          {primaryGroup?.options.map((opt) => {
            const isActive = opt.key === primaryGroup.activeKey;
            return (
              <TouchableOpacity
                key={opt.key}
                activeOpacity={0.8}
                onPress={() => handleSelectOption(primaryGroup, opt.key)}
                style={[
                  styles.pill,
                  {
                    backgroundColor: isActive
                      ? isDark
                        ? colors.holoBlue
                        : colors.brand
                      : isDark
                      ? 'rgba(255, 255, 255, 0.06)'
                      : 'rgba(13, 16, 23, 0.05)',
                    borderColor: isActive
                      ? isDark
                        ? colors.holoBlue
                        : colors.brand
                      : 'transparent',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.pillText,
                    {
                      color: isActive
                        ? isDark
                          ? '#08090D'
                          : '#FFFFFF'
                        : colors.textSecondary,
                      fontWeight: isActive ? '800' : '600',
                    },
                  ]}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={toggleExpand}
          style={[
            styles.expandToggleBtn,
            {
              backgroundColor:
                expanded || activeNonDefaultCount > 0
                  ? isDark
                    ? 'rgba(124, 232, 255, 0.16)'
                    : 'rgba(14, 165, 233, 0.12)'
                  : isDark
                  ? 'rgba(255, 255, 255, 0.07)'
                  : 'rgba(13, 16, 23, 0.06)',
              borderColor:
                expanded || activeNonDefaultCount > 0
                  ? isDark
                    ? 'rgba(124, 232, 255, 0.4)'
                    : 'rgba(14, 165, 233, 0.35)'
                  : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.expandToggleText,
              {
                color:
                  expanded || activeNonDefaultCount > 0
                    ? isDark
                      ? colors.holoBlue
                      : '#0284C7'
                    : colors.textPrimary,
              },
            ]}
          >
            {expanded
              ? '收起 ▴'
              : activeNonDefaultCount > 0
              ? `筛选(${activeNonDefaultCount}) ▾`
              : '全部 ▾'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* 展开后的网格选择面板 */}
      {expanded && (
        <View
          style={[
            styles.gridPanel,
            { borderTopColor: colors.border },
          ]}
        >
          {groups.map((group) => (
            <View key={group.groupKey} style={styles.groupBlock}>
              <Text style={[styles.groupTitle, { color: colors.textSecondary }]}>
                {group.title}
              </Text>
              <View style={styles.gridWrap}>
                {group.options.map((opt) => {
                  const isActive = opt.key === group.activeKey;
                  return (
                    <TouchableOpacity
                      key={opt.key}
                      activeOpacity={0.82}
                      onPress={() => handleSelectOption(group, opt.key)}
                      style={[
                        styles.gridChip,
                        {
                          backgroundColor: isActive
                            ? isDark
                              ? 'rgba(124, 232, 255, 0.20)'
                              : colors.brand
                            : isDark
                            ? 'rgba(255, 255, 255, 0.045)'
                            : 'rgba(13, 16, 23, 0.04)',
                          borderColor: isActive
                            ? isDark
                              ? colors.holoBlue
                              : colors.brand
                            : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.gridChipText,
                          {
                            color: isActive
                              ? isDark
                                ? colors.holoBlue
                                : '#FFFFFF'
                              : colors.textPrimary,
                            fontWeight: isActive ? '800' : '600',
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {opt.label}
                        {typeof opt.count === 'number' ? ` · ${opt.count}` : ''}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ))}
          {summaryText ? (
            <Text style={[styles.summaryHint, { color: colors.textSecondary }]}>
              {summaryText}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginBottom: 12,
  },
  collapsedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  singleScroll: {
    flex: 1,
  },
  singleScrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingRight: 4,
  },
  pill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 12,
  },
  expandToggleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    flexShrink: 0,
  },
  expandToggleText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  gridPanel: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 12,
  },
  groupBlock: {
    gap: 6,
  },
  groupTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  gridChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  gridChipText: {
    fontSize: 12,
  },
  summaryHint: {
    fontSize: 11,
    marginTop: 2,
  },
});
