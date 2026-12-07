import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { colors } from '../../../theme/colors';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../../../theme/ThemeContext';
import { FullscreenThemeBackground } from '../../../components/FullscreenThemeBackground';
import { DoodleSparkle, DoodlePuzzlePiece } from '../../../components/DoodleDeco';

export default function TaskCompleteScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { instanceId, title } = useLocalSearchParams<{ instanceId: string; title?: string }>();

  const isTaskTemp = !instanceId || instanceId.startsWith('task-');

  const handleRecordMemory = () => {
    if (isTaskTemp) {
      router.replace('/(tabs)/album');
      return;
    }
    router.replace(`/memory/${instanceId}` as any);
  };

  const handleSkipToCollection = () => {
    router.replace('/(tabs)/album');
  };

  const panelBg = isDark ? 'rgba(17, 19, 27, 0.88)' : 'rgba(255, 255, 255, 0.94)';

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: colors.bg,
          paddingTop: Math.max(insets.top, 24),
          paddingBottom: Math.max(insets.bottom, 24),
        },
      ]}
    >
      <FullscreenThemeBackground />
      {/* Top Section */}
      <View style={styles.topContent}>
        {/* Checkmark circle */}
        <View style={[styles.checkCircle, { backgroundColor: colors.brand, shadowColor: colors.brand }]}>
          <Svg width={40} height={40} viewBox="0 0 24 24">
            <Path
              d="M20 6 L9 17 L4 12"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </View>

        <Text style={[styles.congratsTitle, { color: colors.textPrimary }]}>小奇遇已达成！</Text>
        <Text style={[styles.congratsSubtitle, { color: colors.textSecondary }]}>
          {title ? `“${title}”` : '今日微小的改变'}
        </Text>

        {/* Puzzle piece reward badge */}
        <View style={[styles.rewardPill, { backgroundColor: panelBg, borderColor: colors.border }]}>
          <DoodlePuzzlePiece size={18} color={colors.gold} filled />
          <Text style={[styles.rewardText, { color: colors.gold }]}>获得拼图片段 +1</Text>
          <DoodleSparkle size={16} color={colors.gold} />
        </View>
      </View>

      {/* Middle Card: Philosophy note */}
      <View style={[styles.noteCard, { backgroundColor: panelBg, borderColor: colors.border }]}>
        <Text style={[styles.noteTitle, { color: colors.textPrimary }]}>记录完全自愿</Text>
        <Text style={[styles.noteBody, { color: colors.textSecondary }]}>
          每一份真实的完成体验本身就是最珍贵的。你可以留下几句随笔或照片，也可以直接收下卡片入册，纯粹由你决定。
        </Text>
      </View>

      {/* Action Buttons */}
      <View style={styles.actionGroup}>
        <TouchableOpacity
          style={[styles.recordButton, { backgroundColor: isDark ? '#F4F6FA' : '#0D1017' }]}
          onPress={handleRecordMemory}
          activeOpacity={0.85}
        >
          <Text style={[styles.recordButtonText, { color: isDark ? '#08090D' : '#F4F6FA' }]}>
            {isTaskTemp ? '前往卡册查看收藏 ✦' : '留下这次手账回忆 ✎'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.skipButton, { backgroundColor: panelBg, borderColor: colors.border }]}
          onPress={handleSkipToCollection}
          activeOpacity={0.7}
        >
          <Text style={[styles.skipButtonText, { color: colors.textPrimary }]}>直接领取拼图返回 →</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
  },
  topContent: {
    alignItems: 'center',
    marginTop: 30,
  },
  checkCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.moss,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    shadowColor: colors.moss,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 6,
  },
  congratsTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: 0.5,
  },
  congratsSubtitle: {
    fontSize: 15,
    color: colors.inkMuted,
    marginTop: 6,
  },
  rewardPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF9E6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#EFE2C1',
    marginTop: 18,
  },
  rewardText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.bronze,
  },
  noteCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1.2,
    borderColor: '#ECE5D8',
    width: '100%',
  },
  noteTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: 8,
  },
  noteBody: {
    fontSize: 13,
    color: colors.inkMuted,
    lineHeight: 20,
  },
  actionGroup: {
    width: '100%',
    gap: 12,
  },
  recordButton: {
    backgroundColor: colors.moss,
    paddingVertical: 15,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.moss,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  recordButtonText: {
    color: '#FAF7F2',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 1,
  },
  skipButton: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 15,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.2,
    borderColor: '#E2DAD0',
  },
  skipButtonText: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: '700',
  },
});
