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
import { colors } from '../../theme/colors';
import { DoodleCat, DoodleSparkle } from '../../components/DoodleDeco';
import { SettingsRepository, DEFAULT_USER_SETTINGS } from '../../services/SettingsRepository';
import { CollectionRepository } from '../../services/CollectionRepository';
import { TaskRepository } from '../../services/TaskRepository';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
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

  return (
    <View style={[styles.screen, { paddingTop: Math.max(insets.top, 16) }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Card */}
        <View style={styles.profileCard}>
          <Image source={MOCK_USER.avatar} style={styles.avatar} contentFit="cover" />
          <View style={styles.profileInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.nickname}>{MOCK_USER.nickname}</Text>
              <DoodleCat size={18} color={colors.ink} />
            </View>
            <Text style={styles.bio}>{MOCK_USER.bio}</Text>
            <Text style={styles.joinDate}>加入于 {MOCK_USER.joinedDate}</Text>
          </View>
        </View>

        {/* Stats Row - 真实统计数据 */}
        <View style={styles.statsCard}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{collectedCount}</Text>
            <Text style={styles.statLabel}>已正式入册</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{completedTaskCount}</Text>
            <Text style={styles.statLabel}>完成小事</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{memoryCount}</Text>
            <Text style={styles.statLabel}>留存手账</Text>
          </View>
        </View>

        {/* Settings Section */}
        <Text style={styles.sectionHeader}>偏好设置</Text>
        <View style={styles.settingsGroup}>
          <View style={styles.settingItem}>
            <View>
              <Text style={styles.settingTitle}>减少动态效果</Text>
              <Text style={styles.settingDesc}>开启后开包动效和卡片翻转将简化</Text>
            </View>
            <Switch
              value={reduceMotion}
              onValueChange={handleToggleReduceMotion}
              trackColor={{ false: '#DDD5C7', true: colors.moss }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={styles.settingDivider} />

          <View style={styles.settingItem}>
            <View>
              <Text style={styles.settingTitle}>触感震动反馈</Text>
              <Text style={styles.settingDesc}>撕开封口与完成任务时的轻触微震</Text>
            </View>
            <Switch
              value={hapticsEnabled}
              onValueChange={handleToggleHaptics}
              trackColor={{ false: '#DDD5C7', true: colors.moss }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={styles.settingDivider} />

          <View style={styles.settingItem}>
            <View>
              <Text style={styles.settingTitle}>音效反馈</Text>
              <Text style={styles.settingDesc}>卡包撕开声与清脆入册声效</Text>
            </View>
            <Switch
              value={soundEnabled}
              onValueChange={handleToggleSound}
              trackColor={{ false: '#DDD5C7', true: colors.moss }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* Product philosophy info */}
        <Text style={styles.sectionHeader}>关于 LIFE PACK</Text>
        <View style={styles.infoCard}>
          <View style={styles.infoTitleRow}>
            <DoodleSparkle size={18} color={colors.bronze} />
            <Text style={styles.infoTitle}>把生活，收藏成卡片</Text>
          </View>
          <Text style={styles.infoText}>
            不做打卡压力，不做连续签到惩罚。我们相信每一个微小瞬间的体验才是核心。只要你愿意，随时拆开一个卡包，去生活中遇见一段轻盈的奇遇。
          </Text>
        </View>

        {/* Reset button */}
        <TouchableOpacity
          style={styles.resetButton}
          onPress={handleResetData}
          activeOpacity={0.7}
        >
          <Text style={styles.resetText}>清空本地演示数据</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1.5,
    borderColor: '#EAE3D6',
    shadowColor: '#2D2823',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
    marginBottom: 16,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: '#EFE7DA',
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
    color: colors.ink,
  },
  bio: {
    fontSize: 12,
    color: colors.inkMuted,
    lineHeight: 16,
    marginBottom: 6,
  },
  joinDate: {
    fontSize: 11,
    color: '#A89E8E',
  },
  statsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#EAE3D6',
    marginBottom: 20,
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.moss,
  },
  statLabel: {
    fontSize: 11,
    color: colors.inkMuted,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#ECE5D8',
  },
  sectionHeader: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: 10,
    marginLeft: 4,
  },
  settingsGroup: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#EAE3D6',
    marginBottom: 24,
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
    color: colors.ink,
    marginBottom: 2,
  },
  settingDesc: {
    fontSize: 12,
    color: colors.inkMuted,
  },
  settingDivider: {
    height: 1,
    backgroundColor: '#F2ECE1',
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#EAE3D6',
    marginBottom: 24,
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
    color: colors.ink,
  },
  infoText: {
    fontSize: 13,
    color: colors.inkMuted,
    lineHeight: 20,
  },
  resetButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5D6C5',
    backgroundColor: '#F5EFE6',
  },
  resetText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.inkMuted,
  },
});
