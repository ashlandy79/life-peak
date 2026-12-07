import React, { useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  UNLOCKABLE_BACK_THEMES,
  UNLOCKABLE_RIMS,
  type AchievementCategory,
  type PolaroidThemeId,
} from '../config/achievements';
import type {
  AchievementSnapshot,
  EquippedRimId,
} from '../services/AchievementService';
import { useTheme } from '../theme/ThemeContext';

interface AchievementCabinetModalProps {
  visible: boolean;
  snapshot: AchievementSnapshot | null;
  onClose: () => void;
  onClaimReward: (achievementId: string) => void;
  onSelectRim: (rim: EquippedRimId) => void;
  onSelectBackTheme: (theme: PolaroidThemeId) => void;
  onOpenDraftPack?: () => void;
}

const FILTER_TABS: Array<{ key: 'all' | AchievementCategory; label: string }> = [
  { key: 'all', label: '全部成就' },
  { key: 'series_collection', label: '系列集齐' },
  { key: 'ip_collection', label: 'IP 收集' },
  { key: 'milestone', label: '趣味里程碑' },
];

export const AchievementCabinetModal: React.FC<AchievementCabinetModalProps> = ({
  visible,
  snapshot,
  onClose,
  onClaimReward,
  onSelectRim,
  onSelectBackTheme,
  onOpenDraftPack,
}) => {
  const { colors, isDark } = useTheme();
  const [category, setCategory] = useState<'all' | AchievementCategory>('all');

  if (!snapshot) return null;

  const { levelInfo, achievements, state } = snapshot;
  const filtered =
    category === 'all'
      ? achievements
      : achievements.filter((item) => item.definition.category === category);

  const modalBg = isDark ? '#0D1322' : '#FCF9F2';
  const cardBg = isDark ? 'rgba(255, 255, 255, 0.05)' : '#FFFFFF';
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: modalBg, borderColor: colors.border },
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={[styles.eyebrow, { color: isDark ? colors.holoBlue : colors.brand }]}>
                EXPLORER ACHIEVEMENTS
              </Text>
              <Text style={[styles.title, { color: colors.textPrimary }]}>
                奇遇成就馆 ({unlockedCount}/{achievements.length})
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.closeBtn, { borderColor: colors.border }]}
              onPress={onClose}
            >
              <Text style={[styles.closeText, { color: colors.textPrimary }]}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Explorer Level Banner */}
          <View
            style={[
              styles.levelBanner,
              {
                backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(36, 68, 92, 0.08)',
                borderColor: isDark ? 'rgba(56, 189, 248, 0.35)' : colors.border,
              },
            ]}
          >
            <View style={styles.levelTopRow}>
              <Text style={[styles.levelTitle, { color: colors.textPrimary }]}>
                {levelInfo.badgeEmoji} Lv.{levelInfo.level} · {levelInfo.title}
              </Text>
              <Text style={[styles.xpText, { color: colors.gold }]}>
                {levelInfo.nextLevelXp
                  ? `${levelInfo.totalXp} / ${levelInfo.nextLevelXp} XP`
                  : `${levelInfo.totalXp} XP · MAX`}
              </Text>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${levelInfo.progressPercent}%`,
                    backgroundColor: isDark ? colors.holoBlue : colors.gold,
                  },
                ]}
              />
            </View>
            <Text style={[styles.levelHint, { color: colors.textSecondary }]}>
              仅完成现实奇遇并解封卡片、或记忆二维码首次被好友扫码才会获得经验值
            </Text>
          </View>

          {/* Category Filter */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterScroll}
            style={styles.filterBar}
          >
            {FILTER_TABS.map((tab) => {
              const active = category === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: active
                        ? isDark
                          ? colors.holoBlue
                          : colors.brand
                        : cardBg,
                      borderColor: active
                        ? isDark
                          ? colors.holoBlue
                          : colors.brand
                        : colors.border,
                    },
                  ]}
                  onPress={() => setCategory(tab.key)}
                >
                  <Text
                    style={[
                      styles.filterText,
                      {
                        color: active
                          ? isDark
                            ? '#08090D'
                            : '#FFFFFF'
                          : colors.textSecondary,
                      },
                    ]}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <ScrollView showsVerticalScrollIndicator={false} style={styles.listScroll}>
            {/* Achievements List */}
            {filtered.map((item) => {
              const { definition, currentValue, targetValue, progressPercent, unlocked, claimed } =
                item;
              return (
                <View
                  key={definition.id}
                  style={[
                    styles.achCard,
                    {
                      backgroundColor: cardBg,
                      borderColor: unlocked
                        ? colors.gold
                        : colors.border,
                    },
                  ]}
                >
                  <View style={styles.achTopRow}>
                    <Text style={styles.achIcon}>{definition.icon}</Text>
                    <View style={styles.achTitleWrap}>
                      <Text style={[styles.achTitle, { color: colors.textPrimary }]}>
                        {definition.title}
                      </Text>
                      <Text style={[styles.achReward, { color: colors.gold }]}>
                        奖励：{definition.rewardText}
                      </Text>
                    </View>
                    <View style={styles.achRightAction}>
                      {unlocked && !claimed ? (
                        <TouchableOpacity
                          style={[styles.claimBtn, { backgroundColor: colors.gold }]}
                          onPress={() => onClaimReward(definition.id)}
                        >
                          <Text style={styles.claimBtnText}>领取</Text>
                        </TouchableOpacity>
                      ) : unlocked && claimed ? (
                        definition.rewardType === 'destiny_draft_pack' && onOpenDraftPack ? (
                          <TouchableOpacity
                            style={[
                              styles.claimedPill,
                              { borderColor: isDark ? colors.holoBlue : colors.brand },
                            ]}
                            onPress={onOpenDraftPack}
                          >
                            <Text
                              style={[
                                styles.claimedText,
                                { color: isDark ? colors.holoBlue : colors.brand },
                              ]}
                            >
                              去拆包 →
                            </Text>
                          </TouchableOpacity>
                        ) : (
                          <View style={[styles.claimedPill, { borderColor: colors.border }]}>
                            <Text style={[styles.claimedText, { color: colors.textSecondary }]}>
                              已领取 ✓
                            </Text>
                          </View>
                        )
                      ) : (
                        <Text style={[styles.progressNum, { color: colors.textSecondary }]}>
                          {currentValue}/{targetValue}
                        </Text>
                      )}
                    </View>
                  </View>

                  <Text style={[styles.achDesc, { color: colors.textSecondary }]}>
                    {definition.roastDescription}
                  </Text>

                  <View style={[styles.achBarTrack, { backgroundColor: colors.border }]}>
                    <View
                      style={[
                        styles.achBarFill,
                        {
                          width: `${progressPercent}%`,
                          backgroundColor: unlocked
                            ? colors.gold
                            : isDark
                            ? colors.holoBlue
                            : colors.brand,
                        },
                      ]}
                    />
                  </View>
                </View>
              );
            })}

            {/* Cosmetics Equip Area */}
            <Text style={[styles.cosmeticHeading, { color: colors.textPrimary }]}>
              已解锁装扮穿戴
            </Text>

            <View style={[styles.cosmeticBox, { backgroundColor: cardBg, borderColor: colors.border }]}>
              <Text style={[styles.cosmeticSub, { color: colors.textSecondary }]}>
                专属全息流光边框
              </Text>
              <View style={styles.cosmeticRow}>
                {UNLOCKABLE_RIMS.map((rim) => {
                  const isUnlocked = state.unlockedRims.includes(rim.id);
                  const isEquipped = state.equippedRim === rim.id;
                  return (
                    <TouchableOpacity
                      key={rim.id}
                      disabled={!isUnlocked}
                      style={[
                        styles.cosmeticChip,
                        {
                          borderColor: isEquipped ? colors.gold : colors.border,
                          opacity: isUnlocked ? 1 : 0.45,
                        },
                      ]}
                      onPress={() => onSelectRim(rim.id)}
                    >
                      <View style={[styles.colorDot, { backgroundColor: rim.previewHex }]} />
                      <Text style={[styles.cosmeticChipText, { color: colors.textPrimary }]}>
                        {rim.label}
                        {!isUnlocked ? ' 🔒' : isEquipped ? ' ✓' : ''}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.cosmeticSub, { color: colors.textSecondary, marginTop: 12 }]}>
                拍立得卡背内衬
              </Text>
              <View style={styles.cosmeticRow}>
                {UNLOCKABLE_BACK_THEMES.map((bt) => {
                  const isUnlocked = state.unlockedBackThemes.includes(bt.id);
                  const isEquipped = state.equippedBackTheme === bt.id;
                  return (
                    <TouchableOpacity
                      key={bt.id}
                      disabled={!isUnlocked}
                      style={[
                        styles.cosmeticChip,
                        {
                          borderColor: isEquipped ? colors.gold : colors.border,
                          opacity: isUnlocked ? 1 : 0.45,
                        },
                      ]}
                      onPress={() => onSelectBackTheme(bt.id)}
                    >
                      <View style={[styles.colorDot, { backgroundColor: bt.previewHex }]} />
                      <Text style={[styles.cosmeticChipText, { color: colors.textPrimary }]}>
                        {bt.label}
                        {!isUnlocked ? ' 🔒' : isEquipped ? ' ✓' : ''}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 8, 16, 0.78)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    padding: 18,
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontSize: 15,
    fontWeight: '700',
  },
  levelBanner: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    marginBottom: 12,
  },
  levelTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  levelTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  xpText: {
    fontSize: 12,
    fontWeight: '800',
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 6,
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  levelHint: {
    fontSize: 11,
  },
  filterBar: {
    flexGrow: 0,
    marginBottom: 10,
  },
  filterScroll: {
    gap: 8,
    paddingRight: 10,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '700',
  },
  listScroll: {
    maxHeight: 460,
  },
  achCard: {
    borderRadius: 16,
    borderWidth: 1.2,
    padding: 12,
    marginBottom: 10,
  },
  achTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 6,
  },
  achIcon: {
    fontSize: 24,
  },
  achTitleWrap: {
    flex: 1,
  },
  achTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  achReward: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  achRightAction: {
    alignItems: 'flex-end',
  },
  claimBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
  },
  claimBtnText: {
    color: '#08090D',
    fontSize: 12,
    fontWeight: '800',
  },
  claimedPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  claimedText: {
    fontSize: 11,
    fontWeight: '700',
  },
  progressNum: {
    fontSize: 12,
    fontWeight: '700',
  },
  achDesc: {
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 8,
  },
  achBarTrack: {
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  achBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  cosmeticHeading: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 8,
    marginBottom: 8,
  },
  cosmeticBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    marginBottom: 12,
  },
  cosmeticSub: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  cosmeticRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  cosmeticChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
  },
  colorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 0.5,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  cosmeticChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
