import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CardRepository } from '../../services/CardRepository';
import {
  CardDefinition,
  EVENT_MATERIAL_STYLES,
  SEASONAL_MATERIAL_STYLE,
} from '../../types/card';
import { TcgHoloCard } from '../../components/TcgHoloCard';
import { FullscreenThemeBackground } from '../../components/FullscreenThemeBackground';
import { loadShareSnapshot } from '../../utils/shareCodec';
import { useTheme } from '../../theme/ThemeContext';

/**
 * LIFE PACK V2.1 分享卡片落地页：
 * - 严格移除扫码加 XP 与免费多抽一包漏洞
 * - 仅安全展示官方 2.5D 卡面 + 分享者主动勾选附带的寄语（若有）
 * - 引导访客回到首页开启属于自己的每日一抽
 */
export default function ShareLandingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: winWidth } = useWindowDimensions();
  const { colors, isDark } = useTheme();
  const params = useLocalSearchParams<{
    shareId: string;
    c?: string;
    n?: string;
    d?: string;
  }>();

  const cardWidth = Math.min(Math.round(winWidth * 0.72), 292);
  const [sharedCard, setSharedCard] = useState<CardDefinition | null>(null);
  const [optedInNote, setOptedInNote] = useState<string>('');
  const [dateText, setDateText] = useState<string>('');

  useEffect(() => {
    let active = true;
    async function hydrate() {
      const snap = params.shareId ? await loadShareSnapshot(params.shareId) : null;
      const targetCardId = params.c || snap?.cardId;
      const all = await CardRepository.getAllCards();
      const card =
        (targetCardId
          ? all.find((x) => x.id === targetCardId || x.cardCode === targetCardId)
          : null) ||
        all[0] ||
        null;

      if (!active) return;
      setSharedCard(card);
      setOptedInNote((params.n || snap?.sharedNote || '').trim());
      setDateText(params.d || snap?.recordDate || '');
    }
    void hydrate();
    return () => {
      active = false;
    };
  }, [params.shareId, params.c, params.n, params.d]);

  const editionMeta = sharedCard
    ? sharedCard.editionType === 'seasonal'
      ? `时节限定 · ${sharedCard.seasonalLabel || SEASONAL_MATERIAL_STYLE.label}`
      : `日常小事 · ${EVENT_MATERIAL_STYLES[sharedCard.eventCategory]?.label || '慢时光'}`
    : '';

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      <FullscreenThemeBackground />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, 16),
            paddingBottom: Math.max(insets.bottom, 24) + 24,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topRow}>
          <TouchableOpacity
            style={[
              styles.backBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            onPress={() => router.replace('/(tabs)')}
          >
            <Text style={[styles.backText, { color: colors.textPrimary }]}>← 返回应用</Text>
          </TouchableOpacity>
          <Text style={[styles.brandMark, { color: colors.textMuted }]}>LIFE PACK</Text>
        </View>

        <Text style={[styles.heading, { color: colors.textPrimary }]}>
          分享给你一张生活收藏卡
        </Text>
        {dateText ? (
          <Text style={[styles.subDate, { color: colors.textMuted }]}>
            {dateText} · {editionMeta}
          </Text>
        ) : null}

        <View style={styles.cardStage}>
          {sharedCard && (
            <TcgHoloCard
              card={sharedCard}
              isSealed={false}
              cardWidth={cardWidth}
            />
          )}
        </View>

        {sharedCard && (
          <View
            style={[
              styles.copyCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.taskTitle, { color: colors.textPrimary }]}>
              {sharedCard.taskTitle}
            </Text>
            {optedInNote ? (
              <Text style={[styles.sharedNote, { color: colors.textSecondary }]}>
                “{optedInNote}”
              </Text>
            ) : (
              <Text style={[styles.sharedNote, { color: colors.textSecondary }]}>
                “{sharedCard.completionEcho}”
              </Text>
            )}
          </View>
        )}

        <TouchableOpacity
          style={[
            styles.ctaBtn,
            { backgroundColor: isDark ? '#F4F2EC' : '#18181B' },
          ]}
          onPress={() => router.replace('/(tabs)')}
          activeOpacity={0.85}
        >
          <Text
            style={[
              styles.ctaText,
              { color: isDark ? '#0E1015' : '#FFFFFF' },
            ]}
          >
            回到 LIFE PACK，开启你的今日一抽
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollContent: {
    alignItems: 'center',
    paddingHorizontal: 22,
    gap: 14,
  },
  topRow: {
    width: '100%',
    maxWidth: 440,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: { fontSize: 12.5, fontWeight: '600' },
  brandMark: { fontSize: 12, fontWeight: '800', letterSpacing: 1.2 },
  heading: { fontSize: 20, fontWeight: '800', textAlign: 'center', marginTop: 4 },
  subDate: { fontSize: 12, fontWeight: '500', textAlign: 'center' },
  cardStage: { marginVertical: 8 },
  copyCard: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    gap: 8,
  },
  taskTitle: { fontSize: 16, fontWeight: '700', lineHeight: 23 },
  sharedNote: { fontSize: 13.5, lineHeight: 21 },
  ctaBtn: {
    width: '100%',
    maxWidth: 440,
    height: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  ctaText: { fontSize: 14.5, fontWeight: '700' },
});
