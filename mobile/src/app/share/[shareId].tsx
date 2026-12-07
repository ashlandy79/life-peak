import React, { useEffect, useState } from 'react';
import {
  Dimensions,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CardRepository } from '../../services/CardRepository';
import { CollectionRepository } from '../../services/CollectionRepository';
import { DrawService, type DrawResult } from '../../services/DrawService';
import { AchievementService } from '../../services/AchievementService';
import { CardDefinition, UserCardInstance } from '../../types/card';
import { TcgHoloCard } from '../../components/TcgHoloCard';
import { StaticCardView } from '../../components/StaticCardView';
import { HoloPackTearStage } from '../../components/HoloPackTearStage';
import { FullscreenThemeBackground } from '../../components/FullscreenThemeBackground';
import { loadShareSnapshot } from '../../utils/shareCodec';
import { resolveMobilePackRarity } from '../../utils/mobilePackStageHtml';
import { useTheme } from '../../theme/ThemeContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = Math.min(SCREEN_WIDTH * 0.72, 290);
const CARD_HEIGHT = Math.round(CARD_WIDTH * 1.4);
const PACK_WIDTH = Math.min(SCREEN_WIDTH * 0.68, 260);
const PACK_HEIGHT = Math.round(PACK_WIDTH * (924 / 565));

type GiftStage = 'IDLE' | 'TEARING' | 'OPENED';

export default function ShareLandingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const params = useLocalSearchParams<{
    shareId: string;
    c?: string;
    n?: string;
    d?: string;
    m?: string;
  }>();

  const [sharedCard, setSharedCard] = useState<CardDefinition | null>(null);
  const [noteText, setNoteText] = useState('在星光与晚风里，把今天的小事变成闪光收藏。');
  const [dateText, setDateText] = useState('2026.12');
  const [mediaType, setMediaType] = useState<'photo' | 'live_photo' | 'video'>('photo');
  const [qrBonusAwarded, setQrBonusAwarded] = useState(false);

  const [giftStage, setGiftStage] = useState<GiftStage>('IDLE');
  const [giftDraw, setGiftDraw] = useState<DrawResult | null>(null);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      const snap = params.shareId ? await loadShareSnapshot(params.shareId) : null;
      const targetCardId = params.c || snap?.cardId;
      const all = await CardRepository.getAllCards();
      const card =
        (targetCardId ? all.find((x) => x.id === targetCardId || x.cardCode === targetCardId) : null) ||
        all[0] ||
        null;

      if (!active) return;
      setSharedCard(card);
      setNoteText(params.n || snap?.userNote || card?.quote || '奇遇手账加载完成');
      setDateText(params.d || snap?.recordDate || '2026.12');
      setMediaType((params.m as any) || snap?.mediaType || 'photo');

      if (params.shareId) {
        const bonus = await AchievementService.awardQrShareScanBonus(params.shareId);
        if (active && bonus.awarded) {
          setQrBonusAwarded(true);
        }
      }
    }
    void hydrate();
    return () => {
      active = false;
    };
  }, [params.shareId, params.c, params.n, params.d, params.m]);

  const handleOpenGiftTear = async () => {
    const res = await DrawService.drawFromPack('pack-series-01');
    setGiftDraw(res);
    setGiftStage('TEARING');
  };

  const handleClaimGiftCard = async () => {
    if (!giftDraw) return;
    const giftInstance: UserCardInstance = {
      ...giftDraw.instance,
      status: 'SEALED',
      sourceType: 'qr_gift',
      fromUserNickname: '奇遇好友赠礼',
    };
    await CollectionRepository.addInstance(giftInstance);
    router.replace(`/card/${giftInstance.instanceId}` as any);
  };

  const panelBg = isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.94)';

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
        {/* Top Navigation & Brand */}
        <View style={styles.topRow}>
          <TouchableOpacity
            style={[styles.backBtn, { borderColor: colors.border, backgroundColor: panelBg }]}
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace('/(tabs)')
            }
          >
            <Text style={[styles.backText, { color: colors.textPrimary }]}>← 返回应用</Text>
          </TouchableOpacity>
          <View style={[styles.guestBadge, { borderColor: colors.gold }]}>
            <Text style={[styles.guestBadgeText, { color: colors.gold }]}>
              免登录好友记忆 H5
            </Text>
          </View>
        </View>

        {qrBonusAwarded && (
          <View style={[styles.xpBanner, { borderColor: colors.gold, backgroundColor: panelBg }]}>
            <Text style={[styles.xpBannerText, { color: colors.gold }]}>
              ✦ 首次分享记忆被扫码访问，探险家经验 +30 XP 已自动入账！
            </Text>
          </View>
        )}

        {/* Shared Card 3D Showcase (strict single WebGL rule: downgrade to StaticCardView while tearing pack) */}
        <Text style={[styles.pageHeading, { color: colors.textPrimary }]}>
          TA 刚刚完成了一张现实奇遇卡
        </Text>
        <Text style={[styles.pageSub, { color: colors.textSecondary }]}>
          {dateText}
          {mediaType !== 'photo' ? '  ·  ▶ 含实况记忆' : ''}
        </Text>

        <View style={styles.holoStage}>
          {sharedCard ? (
            giftStage === 'TEARING' ? (
              <StaticCardView
                card={sharedCard}
                width={CARD_WIDTH}
                height={CARD_HEIGHT}
                isSealed={false}
              />
            ) : (
              <TcgHoloCard
                card={sharedCard}
                isSealed={false}
                tier={(sharedCard.tier as any) || 'rare'}
                cardWidth={CARD_WIDTH}
              />
            )
          ) : null}
        </View>

        {/* Journal & Quote Card */}
        <View style={[styles.journalCard, { backgroundColor: panelBg, borderColor: colors.border }]}>
          <Text style={[styles.journalLabel, { color: colors.gold }]}>
            ✦ TA 留下的奇遇手账
          </Text>
          <Text style={[styles.journalText, { color: colors.textPrimary }]}>
            {noteText}
          </Text>
          {sharedCard?.quote ? (
            <Text style={[styles.quoteText, { color: colors.textSecondary }]}>
              「{sharedCard.quote}」
            </Text>
          ) : null}
        </View>

        {/* Bottom Floating Friend Gift Pack Trial */}
        <View style={[styles.giftDock, { backgroundColor: panelBg, borderColor: colors.gold }]}>
          {giftStage === 'IDLE' && (
            <>
              <Text style={[styles.giftTitle, { color: colors.textPrimary }]}>
                🎁 好友赠礼卡包（先撕再玩）
              </Text>
              <Text style={[styles.giftDesc, { color: colors.textSecondary }]}>
                不用注册就能直接在这里亲手撕一包同款奇遇盲袋，看看今天命运给你发了什么！
              </Text>
              <TouchableOpacity
                style={[styles.primaryCta, { backgroundColor: colors.gold }]}
                onPress={handleOpenGiftTear}
                activeOpacity={0.85}
              >
                <Text style={styles.primaryCtaText}>✦ 免费试撕一包好友赠礼卡包 ▶</Text>
              </TouchableOpacity>
            </>
          )}

          {giftStage === 'TEARING' && giftDraw && (
            <View style={styles.tearContainer}>
              <Text style={[styles.giftTitle, { color: colors.textPrimary, marginBottom: 8 }]}>
                向右滑动卡包，亲手撕开这份奇遇 ▶
              </Text>
              <HoloPackTearStage
                width={PACK_WIDTH}
                height={PACK_HEIGHT}
                frontImage={giftDraw.pack.sealedImage}
                rarity={resolveMobilePackRarity(giftDraw.card)}
                onTearComplete={() => setGiftStage('OPENED')}
              />
            </View>
          )}

          {giftStage === 'OPENED' && giftDraw && (
            <View style={styles.openedContainer}>
              <Text style={[styles.giftTitle, { color: colors.gold, marginBottom: 10 }]}>
                ✦ 撕出封印态奇遇卡：{giftDraw.card.title}
              </Text>
              <StaticCardView
                card={giftDraw.card}
                width={200}
                height={280}
                isSealed={true}
              />
              <Text style={[styles.openedHint, { color: colors.textSecondary }]}>
                任务：{giftDraw.card.taskTitle.replace(/\n/g, ' ')}
              </Text>
              <TouchableOpacity
                style={[styles.primaryCta, { backgroundColor: colors.gold, width: '100%' }]}
                onPress={handleClaimGiftCard}
                activeOpacity={0.85}
              >
                <Text style={styles.primaryCtaText}>领取这张卡并前往解封 →</Text>
              </TouchableOpacity>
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
  scrollContent: {
    alignItems: 'center',
    paddingHorizontal: 18,
  },
  topRow: {
    width: '100%',
    maxWidth: 440,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  backBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
  },
  backText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  guestBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  guestBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  xpBanner: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  xpBannerText: {
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },
  pageHeading: {
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
  },
  pageSub: {
    fontSize: 12,
    marginTop: 4,
    marginBottom: 12,
    textAlign: 'center',
  },
  holoStage: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  journalCard: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    marginBottom: 14,
  },
  journalLabel: {
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 6,
  },
  journalText: {
    fontSize: 14,
    lineHeight: 21,
    fontWeight: '600',
  },
  quoteText: {
    fontSize: 12,
    marginTop: 6,
  },
  giftDock: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 22,
    borderWidth: 1.5,
    padding: 16,
    alignItems: 'center',
  },
  giftTitle: {
    fontSize: 15,
    fontWeight: '900',
    textAlign: 'center',
  },
  giftDesc: {
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 12,
  },
  primaryCta: {
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 22,
    alignItems: 'center',
  },
  primaryCtaText: {
    color: '#08090D',
    fontSize: 14,
    fontWeight: '900',
  },
  tearContainer: {
    alignItems: 'center',
    width: '100%',
  },
  openedContainer: {
    alignItems: 'center',
    width: '100%',
  },
  openedHint: {
    fontSize: 12.5,
    marginVertical: 10,
    textAlign: 'center',
  },
});
