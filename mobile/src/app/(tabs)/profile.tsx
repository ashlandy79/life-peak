import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
  Alert,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { MOCK_USER } from '../../data/mockUser';
import { DoodleCat, DoodleSparkle } from '../../components/DoodleDeco';
import { SettingsRepository, DEFAULT_USER_SETTINGS } from '../../services/SettingsRepository';
import { CollectionRepository } from '../../services/CollectionRepository';
import { CardRepository } from '../../services/CardRepository';
import { TaskRepository } from '../../services/TaskRepository';
import { MemoryRepository } from '../../services/MemoryRepository';
import {
  AchievementService,
  type AchievementSnapshot,
  type EquippedRimId,
} from '../../services/AchievementService';
import { AchievementCabinetModal } from '../../components/AchievementCabinetModal';
import {
  LetterToPlayersModal,
  hasUnreadPlayerLetter,
  markPlayerLetterRead,
} from '../../components/LetterToPlayersModal';
import type { PolaroidThemeId } from '../../config/achievements';
import { DESTINY_DRAFT_PACK_ID } from '../../data/mockPacks';
import { useTheme } from '../../theme/ThemeContext';
import { FullscreenThemeBackground } from '../../components/FullscreenThemeBackground';
import { componentSizes, typography } from '../../theme/tokens';
import { showNotice } from '../../services/NoticeService';
import { ActivityHeatmapCard } from '../../components/ActivityHeatmapCard';
import { DailyAtmosphereSheet } from '../../components/DailyAtmosphereSheet';
import type { DailyJournalEntry } from '../../services/DailyJournalService';
import { getTodayIsoDate } from '../../services/ContextDrawEngine';
import type { UserCardInstance } from '../../types/card';

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isDesktop = windowWidth >= 960;
  const { colors, isDark, themeMode, setThemeMode } = useTheme();

  const [reduceMotion, setReduceMotion] = useState(DEFAULT_USER_SETTINGS.reduceMotion);
  const [hapticsEnabled, setHapticsEnabled] = useState(DEFAULT_USER_SETTINGS.hapticsEnabled);
  const [soundEnabled, setSoundEnabled] = useState(DEFAULT_USER_SETTINGS.soundEnabled);

  // 动态真实用户统计与探险成就档案
  const [collectedCount, setCollectedCount] = useState<number>(0);
  const [completedTaskCount, setCompletedTaskCount] = useState<number>(0);
  const [memoryCount, setMemoryCount] = useState<number>(0);
  const [userInstances, setUserInstances] = useState<UserCardInstance[]>([]);
  const [achievementSnapshot, setAchievementSnapshot] = useState<AchievementSnapshot | null>(null);
  const [cabinetVisible, setCabinetVisible] = useState(false);
  const [letterVisible, setLetterVisible] = useState(false);
  const [hasUnreadLetter, setHasUnreadLetter] = useState(false);
  const [calendarSheetOpen, setCalendarSheetOpen] = useState(false);
  const [calendarEditDate, setCalendarEditDate] = useState<string>(getTodayIsoDate());
  const [calendarEditEntry, setCalendarEditEntry] = useState<DailyJournalEntry | null>(null);
  const [calendarAutoFocus, setCalendarAutoFocus] = useState(false);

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

  // 页面聚焦时刷新真实收集、任务统计与探险成就档案
  const refreshStats = useCallback(async () => {
    try {
      const [instances, tasks, cards, memories] = await Promise.all([
        CollectionRepository.getUserCardInstances(),
        TaskRepository.getDailyTasks(),
        CardRepository.getAllCards(),
        MemoryRepository.getAllMemories(),
      ]);

      const realCollected = instances.filter((i) => i && i.status === 'COLLECTED').length;
      const realTasks = tasks.filter((t) => t && t.status === 'COMPLETED').length;
      const realMemories = memories.length;

      setCollectedCount(realCollected);
      setCompletedTaskCount(realTasks);
      setMemoryCount(realMemories);
      setUserInstances(Array.isArray(instances) ? instances : []);

      const snapshot = await AchievementService.getSnapshot(cards, instances);
      setAchievementSnapshot(snapshot);
      const unread = await hasUnreadPlayerLetter();
      setHasUnreadLetter(unread);
    } catch {
      // ignore
    }
  }, []);

  const handleClaimAchievement = async (achievementId: string) => {
    const res = await AchievementService.claimReward(achievementId);
    await refreshStats();
    if (res.ok) {
      showNotice({
        title: '已领取成就奖励',
        subtitle: res.rewardText || '奖励已发放',
        tone: 'achievement',
        icon: '🏆',
      });
    }
  };

  const handleSelectRim = async (rim: EquippedRimId) => {
    await AchievementService.setEquippedCosmetics({ rim });
    await refreshStats();
  };

  const handleSelectBackTheme = async (backTheme: PolaroidThemeId) => {
    await AchievementService.setEquippedCosmetics({ backTheme });
    await refreshStats();
  };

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

  const cardBg = isDark ? 'rgba(17, 19, 27, 0.88)' : 'rgba(255, 255, 255, 0.94)';

  return (
    <View style={styles.screen}>
      {/* 独立全屏双主题背景 */}
      <FullscreenThemeBackground />

      {(() => {
        const profileCardNode = (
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
        );

        const statsCardNode = (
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
        );

        const heatmapNode = (
          <ActivityHeatmapCard
            instances={userInstances}
            onPressFillGap={() => router.push('/pack/opening' as any)}
            onOpenDateEditor={(isoDate, autoFocus, entry) => {
              setCalendarEditDate(isoDate);
              setCalendarEditEntry(entry || null);
              setCalendarAutoFocus(autoFocus);
              setCalendarSheetOpen(true);
            }}
          />
        );

        const explorerCardNode = achievementSnapshot ? (
          <View style={[styles.explorerCard, { backgroundColor: cardBg, borderColor: colors.border }]}>
            <View style={styles.explorerTopRow}>
              <View>
                <Text style={[styles.explorerEyebrow, { color: isDark ? colors.holoBlue : colors.brand }]}>
                  EXPLORER LEVEL · 奇遇成就系统
                </Text>
                <Text style={[styles.explorerLevelTitle, { color: colors.textPrimary }]}>
                  {achievementSnapshot.levelInfo.badgeEmoji} Lv.{achievementSnapshot.levelInfo.level}{' '}
                  {achievementSnapshot.levelInfo.title}
                </Text>
              </View>
              <TouchableOpacity
                style={[
                  styles.cabinetBtn,
                  {
                    backgroundColor:
                      achievementSnapshot.unclaimedCount > 0
                        ? colors.gold
                        : isDark
                        ? 'rgba(56, 189, 248, 0.16)'
                        : 'rgba(36, 68, 92, 0.1)',
                    borderColor:
                      achievementSnapshot.unclaimedCount > 0
                        ? colors.gold
                        : isDark
                        ? colors.holoBlue
                        : colors.brand,
                  },
                ]}
                onPress={() => setCabinetVisible(true)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.cabinetBtnText,
                    {
                      color:
                        achievementSnapshot.unclaimedCount > 0
                          ? '#08090D'
                          : isDark
                          ? colors.holoBlue
                          : colors.brand,
                    },
                  ]}
                >
                  {achievementSnapshot.unclaimedCount > 0
                    ? `🏆 领奖励 (${achievementSnapshot.unclaimedCount})`
                    : '🏆 奇遇成就馆 →'}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.xpBarRow}>
              <View style={[styles.xpTrack, { backgroundColor: colors.border }]}>
                <View
                  style={[
                    styles.xpFill,
                    {
                      width: `${achievementSnapshot.levelInfo.progressPercent}%`,
                      backgroundColor: isDark ? colors.holoBlue : colors.gold,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.xpNumText, { color: colors.gold }]}>
                {achievementSnapshot.levelInfo.nextLevelXp
                  ? `${achievementSnapshot.levelInfo.totalXp}/${achievementSnapshot.levelInfo.nextLevelXp} XP`
                  : `${achievementSnapshot.levelInfo.totalXp} XP`}
              </Text>
            </View>

            <View style={styles.achPreviewRow}>
              {achievementSnapshot.achievements.slice(0, 3).map((item) => (
                <TouchableOpacity
                  key={item.definition.id}
                  style={[
                    styles.achMiniChip,
                    {
                      borderColor: item.unlocked ? colors.gold : colors.border,
                      backgroundColor: isDark
                        ? 'rgba(255, 255, 255, 0.04)'
                        : 'rgba(13, 16, 23, 0.03)',
                    },
                  ]}
                  onPress={() => setCabinetVisible(true)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.achMiniIcon}>{item.definition.icon}</Text>
                  <Text style={[styles.achMiniTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                    {item.definition.title}
                  </Text>
                  <Text
                    style={[
                      styles.achMiniStatus,
                      { color: item.unlocked ? colors.gold : colors.textSecondary },
                    ]}
                  >
                    {item.unlocked ? (item.claimed ? '已领取' : '可领取!') : `${item.currentValue}/${item.targetValue}`}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : null;

        const settingsGroupNode = (
          <>
            <Text style={[styles.sectionHeader, isDesktop && { marginTop: 0 }, { color: colors.textPrimary }]}>偏好设置</Text>
            <View style={[styles.settingsGroup, { backgroundColor: cardBg, borderColor: colors.border }]}>
              {/* 主题选择器 (白天/黑夜快捷切换) */}
              <View style={styles.settingItem}>
                <View>
                  <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>视觉主题</Text>
                  <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>白天手账清新风 / 黑夜深邃星空风</Text>
                </View>
                <View style={styles.themeToggleRow}>
                  {(
                    [
                      { key: 'day', label: '浅色' },
                      { key: 'night', label: '暗色' },
                      { key: 'system', label: '系统' },
                    ] as const
                  ).map((opt) => {
                    const active = themeMode === opt.key;
                    return (
                      <TouchableOpacity
                        key={opt.key}
                        style={[
                          styles.themeTabBtn,
                          active && [
                            styles.themeTabBtnActive,
                            {
                              backgroundColor: colors.textPrimary,
                              borderColor: colors.textPrimary,
                            },
                          ],
                        ]}
                        onPress={() => setThemeMode(opt.key)}
                        activeOpacity={0.75}
                      >
                        <Text
                          style={[
                            styles.themeTabText,
                            active
                              ? { color: colors.surface }
                              : { color: colors.textSecondary },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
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

              <View style={[styles.settingDivider, { backgroundColor: colors.border }]} />

              <TouchableOpacity
                style={styles.settingItem}
                activeOpacity={0.75}
                onPress={() => router.push('/settings' as any)}
              >
                <View>
                  <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>
                    完整设置、画质降级与隐私说明
                  </Text>
                  <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>
                    渲染档位、每日小事开关与个人记忆隐私承诺
                  </Text>
                </View>
                <Text style={{ color: colors.textSecondary, fontSize: 18, fontWeight: '700' }}>›</Text>
              </TouchableOpacity>
            </View>
          </>
        );

        const aboutGroupNode = (
          <>
            <Text style={[styles.sectionHeader, { color: colors.textPrimary }]}>关于 LIFE PACK</Text>
            <TouchableOpacity
              style={[
                styles.infoCard,
                {
                  backgroundColor: cardBg,
                  borderColor: hasUnreadLetter ? colors.gold : colors.border,
                  marginBottom: 12,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                },
              ]}
              activeOpacity={0.82}
              onPress={() => {
                setLetterVisible(true);
                setHasUnreadLetter(false);
                void markPlayerLetterRead();
              }}
            >
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={[styles.infoTitle, { color: colors.textPrimary }]}>
                    💌 给玩家的一封信（v1.2 更新日志）
                  </Text>
                  {hasUnreadLetter && <View style={styles.unreadDot} />}
                </View>
                <Text style={[styles.infoText, { color: colors.textSecondary, marginTop: 3 }]}>
                  主理人碎碎念、4 位 IP 彩蛋与官方小红书 / B站传送门
                </Text>
              </View>
              <Text style={{ color: colors.gold, fontSize: 16, fontWeight: '800' }}>→</Text>
            </TouchableOpacity>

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
          </>
        );

        return (
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={[
              styles.scrollContent,
              {
                paddingTop: Math.max(insets.top, isDesktop ? 28 : 16),
                paddingHorizontal: componentSizes.pageHorizontalPadding, // 20 px
              },
            ]}
            showsVerticalScrollIndicator={false}
          >
            {isDesktop ? (
              <View style={styles.desktopGrid}>
                <View style={styles.desktopCol}>
                  {profileCardNode}
                  {statsCardNode}
                  {heatmapNode}
                  {explorerCardNode}
                </View>
                <View style={styles.desktopCol}>
                  {settingsGroupNode}
                  {aboutGroupNode}
                </View>
              </View>
            ) : (
              <>
                {profileCardNode}
                {statsCardNode}
                {heatmapNode}
                {explorerCardNode}
                {settingsGroupNode}
                {aboutGroupNode}
              </>
            )}
          </ScrollView>
        );
      })()}

      <AchievementCabinetModal
        visible={cabinetVisible}
        snapshot={achievementSnapshot}
        onClose={() => setCabinetVisible(false)}
        onClaimReward={handleClaimAchievement}
        onSelectRim={handleSelectRim}
        onSelectBackTheme={handleSelectBackTheme}
        onOpenDraftPack={() => {
          setCabinetVisible(false);
          router.push(`/pack/opening?packId=${DESTINY_DRAFT_PACK_ID}` as any);
        }}
      />

      <LetterToPlayersModal
        visible={letterVisible}
        onClose={() => setLetterVisible(false)}
      />

      {/* 源自参考视频 03 + 04：五周贴纸月历点击空格/已记日期弹出的不压暗补写面板 */}
      <DailyAtmosphereSheet
        sheetId="profile-calendar-gap-sheet"
        visible={calendarSheetOpen}
        isoDate={calendarEditDate}
        entry={calendarEditEntry}
        autoFocusInput={calendarAutoFocus}
        onClose={() => setCalendarSheetOpen(false)}
        onUpdated={(saved) => setCalendarEditEntry(saved)}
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
  scroll: {
    flex: 1,
    zIndex: 10,
  },
  scrollContent: {
    paddingBottom: 118,
  },
  desktopGrid: {
    width: '100%',
    maxWidth: 1080,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 28,
  },
  desktopCol: {
    flex: 1,
    minWidth: 0,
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
  explorerCard: {
    borderRadius: componentSizes.panelRadius,
    padding: 16,
    borderWidth: 1.2,
    marginBottom: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  explorerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  explorerEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  explorerLevelTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 2,
  },
  cabinetBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
  },
  cabinetBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  xpBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  xpTrack: {
    flex: 1,
    height: 7,
    borderRadius: 4,
    overflow: 'hidden',
  },
  xpFill: {
    height: '100%',
    borderRadius: 4,
  },
  xpNumText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  achPreviewRow: {
    flexDirection: 'row',
    gap: 8,
  },
  achMiniChip: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 8,
    alignItems: 'center',
  },
  achMiniIcon: {
    fontSize: 18,
    marginBottom: 3,
  },
  achMiniTitle: {
    fontSize: 11,
    fontWeight: '700',
  },
  achMiniStatus: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
});
