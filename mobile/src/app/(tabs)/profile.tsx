import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { MOCK_USER } from '../../data/mockUser';
import { DoodleCat, DoodleSparkle } from '../../components/DoodleDeco';
import { SettingsRepository, DEFAULT_USER_SETTINGS } from '../../services/SettingsRepository';
import { CollectionRepository } from '../../services/CollectionRepository';
import { TaskRepository } from '../../services/TaskRepository';
import { useTheme } from '../../theme/ThemeContext';
import { FullscreenThemeBackground } from '../../components/FullscreenThemeBackground';
import { componentSizes, typography } from '../../theme/tokens';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark, themeMode, setThemeMode } = useTheme();

  const [reduceMotion, setReduceMotion] = useState(DEFAULT_USER_SETTINGS.reduceMotion);
  const [hapticsEnabled, setHapticsEnabled] = useState(DEFAULT_USER_SETTINGS.hapticsEnabled);
  const [soundEnabled, setSoundEnabled] = useState(DEFAULT_USER_SETTINGS.soundEnabled);

  // 动态真实用户统计
  const [collectedCount, setCollectedCount] = useState<number>(0);
  const [completedTaskCount, setCompletedTaskCount] = useState<number>(0);
  const [memoryCount, setMemoryCount] = useState<number>(0);

  // 加载持久化设置
  useEffect(() => {
    let mounted = true;
    SettingsRepository.getSettings().then((s) => {
      if (!mounted) return;
      setReduceMotion(s.reduceMotion);
      setHapticsEnabled(s.hapticsEnabled);
      setSoundEnabled(s.soundEnabled);
    });

    const unsubscribe = SettingsRepository.subscribe((s) => {
      if (!mounted) return;
      setReduceMotion(s.reduceMotion);
      setHapticsEnabled(s.hapticsEnabled);
      setSoundEnabled(s.soundEnabled);
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  // 页面聚焦时刷新真实收集与任务统计
  const refreshStats = useCallback(async () => {
    try {
      const [instances, tasks] = await Promise.all([
        CollectionRepository.getUserCardInstances(),
        TaskRepository.getDailyTasks(),
      ]);

      const realCollected = instances.filter((i) => i && i.status === 'COLLECTED').length;
      const realTasks = tasks.filter((t) => t && t.status === 'COMPLETED').length;
      const realMemories = instances.filter((i) => i && (i.memoryText || i.memoryPhotoUri)).length;

      setCollectedCount(realCollected);
      setCompletedTaskCount(realTasks);
      setMemoryCount(realMemories);
    } catch {
      // ignore
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refreshStats();
    }, [refreshStats])
  );

  const handleToggleReduceMotion = async (val: boolean) => {
    setReduceMotion(val);
    await SettingsRepository.updateSettings({ reduceMotion: val });
  };

  const handleToggleHaptics = async (val: boolean) => {
    setHapticsEnabled(val);
    await SettingsRepository.updateSettings({ hapticsEnabled: val });
  };

  const handleToggleSound = async (val: boolean) => {
    setSoundEnabled(val);
    await SettingsRepository.updateSettings({ soundEnabled: val });
  };

  const handleResetData = () => {
    Alert.alert(
      '重置本地体验数据',
      '确认清空本地任务进度与已收集卡片状态，并恢复初始演示状态吗？\n（系统偏好设置与连接配置将被完好保留）',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '确定重置',
          style: 'destructive',
          onPress: async () => {
            try {
              await Promise.all([
                CollectionRepository.resetProgression(),
                TaskRepository.resetProgression(),
              ]);
              await refreshStats();
              Alert.alert('已重置', '本地任务与卡片进度已重置回初始状态，您的偏好设置已保留。');
            } catch (err: any) {
              Alert.alert('重置异常', err?.message || '重置过程中发生错误');
            }
          },
        },
      ]
    );
  };

  const cardBg = isDark ? 'rgba(16, 38, 64, 0.90)' : 'rgba(255, 253, 247, 0.94)';

  return (
    <View style={styles.screen}>
      {/* 独立全屏双主题背景 */}
      <FullscreenThemeBackground />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, 16),
            paddingHorizontal: componentSizes.pageHorizontalPadding, // 20 px
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Card */}
        <View style={[styles.profileCard, { backgroundColor: cardBg, borderColor: colors.border }]}>
          <Image source={MOCK_USER.avatar} style={[styles.avatar, { borderColor: colors.border }]} contentFit="cover" />
          <View style={styles.profileInfo}>
            <View style={styles.nameRow}>
              <Text style={[styles.nickname, { color: colors.textPrimary }]}>{MOCK_USER.nickname}</Text>
              <DoodleCat size={18} color={colors.textPrimary} />
            </View>
            <Text style={[styles.bio, { color: colors.textSecondary }]}>{MOCK_USER.bio}</Text>
            <Text style={[styles.joinDate, { color: colors.textSecondary }]}>加入于 {MOCK_USER.joinedDate}</Text>
          </View>
        </View>

        {/* Stats Row - 真实统计数据 */}
        <View style={[styles.statsCard, { backgroundColor: cardBg, borderColor: colors.border }]}>
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: colors.gold }]}>{collectedCount}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>已正式入册</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: colors.gold }]}>{completedTaskCount}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>完成小事</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: colors.gold }]}>{memoryCount}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>留存手账</Text>
          </View>
        </View>

        {/* Settings Section */}
        <Text style={[styles.sectionHeader, { color: colors.textPrimary }]}>偏好设置</Text>
        <View style={[styles.settingsGroup, { backgroundColor: cardBg, borderColor: colors.border }]}>
          {/* 主题选择器 (白天/黑夜快捷切换) */}
          <View style={styles.settingItem}>
            <View>
              <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>视觉主题</Text>
              <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>白天手账清新风 / 黑夜深邃星空风</Text>
            </View>
            <View style={styles.themeToggleRow}>
              <TouchableOpacity
                style={[
                  styles.themeTabBtn,
                  themeMode === 'day' && [styles.themeTabBtnActive, { backgroundColor: colors.brand, borderColor: colors.gold }],
                ]}
                onPress={() => setThemeMode('day')}
                activeOpacity={0.7}
              >
                <Text style={[styles.themeTabText, themeMode === 'day' ? { color: '#FFFFFF' } : { color: colors.textSecondary }]}>
                  ☀️ 白天
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.themeTabBtn,
                  themeMode === 'night' && [styles.themeTabBtnActive, { backgroundColor: colors.brand, borderColor: colors.holoBlue }],
                ]}
                onPress={() => setThemeMode('night')}
                activeOpacity={0.7}
              >
                <Text style={[styles.themeTabText, themeMode === 'night' ? { color: '#F4F1E9' } : { color: colors.textSecondary }]}>
                  🌙 黑夜
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={[styles.settingDivider, { backgroundColor: colors.border }]} />

          <View style={styles.settingItem}>
            <View>
              <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>减少动态效果</Text>
              <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>开启后开包动效和卡片翻转将简化</Text>
            </View>
            <Switch
              value={reduceMotion}
              onValueChange={handleToggleReduceMotion}
              trackColor={{ false: colors.border, true: colors.brand }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[styles.settingDivider, { backgroundColor: colors.border }]} />

          <View style={styles.settingItem}>
            <View>
              <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>触感震动反馈</Text>
              <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>撕开封口与完成任务时的轻触微震</Text>
            </View>
            <Switch
              value={hapticsEnabled}
              onValueChange={handleToggleHaptics}
              trackColor={{ false: colors.border, true: colors.brand }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[styles.settingDivider, { backgroundColor: colors.border }]} />

          <View style={styles.settingItem}>
            <View>
              <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>音效反馈</Text>
              <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>卡包撕开声与清脆入册声效</Text>
            </View>
            <Switch
              value={soundEnabled}
              onValueChange={handleToggleSound}
              trackColor={{ false: colors.border, true: colors.brand }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* Product philosophy info */}
        <Text style={[styles.sectionHeader, { color: colors.textPrimary }]}>关于 LIFE PACK</Text>
        <View style={[styles.infoCard, { backgroundColor: cardBg, borderColor: colors.border }]}>
          <View style={styles.infoTitleRow}>
            <DoodleSparkle size={18} color={colors.gold} />
            <Text style={[styles.infoTitle, { color: colors.textPrimary }]}>把生活，收藏成卡片</Text>
          </View>
          <Text style={[styles.infoText, { color: colors.textSecondary }]}>
            不做打卡压力，不做连续签到惩罚。我们相信每一个微小瞬间的体验才是核心。只要你愿意，随时拆开一个卡包，去生活中遇见一段轻盈的奇遇。
          </Text>
        </View>

        {/* Reset button: 规范次按钮高度 46 px, 圆角 23 px */}
        <TouchableOpacity
          style={[
            styles.resetButton,
            {
              backgroundColor: isDark ? 'rgba(16, 38, 64, 0.75)' : 'rgba(255, 253, 247, 0.85)',
              borderColor: colors.border,
            },
          ]}
          onPress={handleResetData}
          activeOpacity={0.7}
        >
          <Text style={[styles.resetText, { color: colors.textSecondary }]}>清空本地演示数据</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  scroll: {
    flex: 1,
    zIndex: 10,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: componentSizes.panelRadius, // 22 px
    padding: 18,
    borderWidth: 1.2,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 3,
    marginBottom: 16,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    marginRight: 16,
  },
  profileInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  nickname: {
    fontSize: 18,
    fontWeight: '800',
  },
  bio: {
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 6,
  },
  joinDate: {
    fontSize: 11,
  },
  statsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderRadius: componentSizes.panelRadius, // 22 px
    paddingVertical: 14,
    borderWidth: 1.2,
    marginBottom: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 11,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 24,
  },
  sectionHeader: {
    fontSize: typography.sectionTitle.fontSize, // 18 px
    fontWeight: '600',
    lineHeight: typography.sectionTitle.lineHeight,
    marginBottom: 10,
    marginLeft: 4,
  },
  settingsGroup: {
    borderRadius: componentSizes.panelRadius, // 22 px
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderWidth: 1.2,
    marginBottom: 24,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  settingTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 2,
  },
  settingDesc: {
    fontSize: 12,
  },
  themeToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  themeTabBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  themeTabBtnActive: {
    borderWidth: 1.2,
  },
  themeTabText: {
    fontSize: 12,
    fontWeight: '700',
  },
  settingDivider: {
    height: 1,
  },
  infoCard: {
    borderRadius: componentSizes.panelRadius, // 22 px
    padding: 16,
    borderWidth: 1.2,
    marginBottom: 24,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  infoTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  infoText: {
    fontSize: 13,
    lineHeight: 20,
  },
  resetButton: {
    height: componentSizes.buttonSecondaryHeight, // 严格规范 46 px
    borderRadius: componentSizes.buttonSecondaryRadius, // 严格规范 23 px
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.2,
  },
  resetText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
