import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  RefreshControl,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Circle, Rect, G } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
} from 'react-native-reanimated';
import { LingMoodStamp } from '../../components/LingMoodStamp';
import { StaticCardView } from '../../components/StaticCardView';
import {
  MemoryCastingStage,
  type MemoryCastingResult,
} from '../../components/MemoryCastingStage';
import { Series3DRewardModal } from '../../components/Series3DRewardModal';
import {
  LetterToPlayersModal,
  hasUnreadPlayerLetter,
  markPlayerLetterRead,
} from '../../components/LetterToPlayersModal';
import { PackRepository } from '../../services/PackRepository';
import { CollectionRepository } from '../../services/CollectionRepository';
import { CardRepository } from '../../services/CardRepository';
import { MemoryRepository } from '../../services/MemoryRepository';
import { PhotoJournalRepository } from '../../services/PhotoJournalRepository';
import { MoodService } from '../../services/MoodService';
import { SplashState } from '../../services/SplashState';
import {
  CardDefinition,
  SeriesDefinition,
  UserCardInstance,
} from '../../types/card';
import {
  getLingMoodSpec,
  type LingMoodId,
  type MoodIntensityLevel,
} from '../../types/mood';
import { formatPersonalSerial, type MemoryRecord } from '../../types/memory';
import { showNotice } from '../../services/NoticeService';
import { MicroSound } from '../../services/MicroSoundService';

const PACK_FRONT_ASSET = require('../../../assets/packs/lifepack_series01_front.png');
const LING_AVATAR = require('../../../assets/spirit/ling_spirit.jpg');

const TOP_MARQUEE_CHIPS = [
  { e: '✨', bg: '#F4F0DC' },
  { e: '🫧', bg: '#E2EBF4' },
  { e: '🫐', bg: '#EAE6F7' },
  { e: '🌿', bg: '#E3F1E5' },
  { e: '📸', bg: '#F8E9F2' },
  { e: '☕', bg: '#F7EADC' },
  { e: '🌙', bg: '#E5ECF2' },
  { e: '🥨', bg: '#F4EBE1' },
];

const BOTTOM_MARQUEE_CHIPS = [
  { e: '🍄', bg: '#FCE8EE' },
  { e: '🌈', bg: '#E6F2FA' },
  { e: '🧁', bg: '#F7E6EF' },
  { e: '☁️', bg: '#E3F3E6' },
  { e: '🎧', bg: '#F7E9E4' },
  { e: '📮', bg: '#E8E9F7' },
  { e: '🍋', bg: '#F9EFDE' },
  { e: '⭐', bg: '#F4E6F5' },
];

const CHIP_SIZE = 34;
const CHIP_GAP = 8;
const SINGLE_LOOP_W = TOP_MARQUEE_CHIPS.length * (CHIP_SIZE + CHIP_GAP);

/** 14 道柔和放射状日光射线（对应 Transit 首页背景 sunburst-rays） */
function buildSunburstWedges(): string[] {
  const count = 14;
  const cx = 300;
  const cy = 300;
  const r = 300;
  const wedges: string[] = [];
  for (let i = 0; i < count; i++) {
    const startDeg = (i * 360) / count;
    const endDeg = startDeg + 12.2;
    const a1 = (startDeg * Math.PI) / 180;
    const a2 = (endDeg * Math.PI) / 180;
    const x1 = cx + r * Math.cos(a1);
    const y1 = cy + r * Math.sin(a1);
    const x2 = cx + r * Math.cos(a2);
    const y2 = cy + r * Math.sin(a2);
    wedges.push(`M${cx},${cy} L${x1.toFixed(1)},${y1.toFixed(1)} L${x2.toFixed(1)},${y2.toFixed(1)} Z`);
  }
  return wedges;
}

const SUNBURST_WEDGES = buildSunburstWedges();

/**
 * LIFE PACK V4.0 首页（复刻 Transit 绿底射线 Sheet 排版）：
 * - 顶部核心红圈视觉位：今日未抽卡展示实体铝箔卡包（点击直达拆包），已抽卡直接展示今日卡牌（点击赏玩/启封）；
 * - Card 1：纯白胶囊统计卡 + 双行柔和图标跑马灯 + 翠绿记录胶囊；
 * - Card 2：翠绿「灵 · Ling」心境调频横幅（可原地展开心情邮票，或一键触发「完成一件事就很好」拍立得留影）；
 * - Section 3：「探索与记录」双列白色圆角方砖，倾斜双色图标直达「收集卡册」与「随手拍立得」。
 */
export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const safeWinW = Math.max(320, windowWidth || 390);
  const isDesktop = safeWinW >= 900;

  const [moodId, setMoodId] = useState<LingMoodId>('calm');
  const [intensity, setIntensity] = useState<MoodIntensityLevel>(1);
  const [showMoodDrawer, setShowMoodDrawer] = useState(false);

  const [todayCard, setTodayCard] = useState<CardDefinition | null>(null);
  const [todayInstance, setTodayInstance] = useState<UserCardInstance | null>(null);
  const [todayMemory, setTodayMemory] = useState<MemoryRecord | null>(null);
  const [collectedUniqueCount, setCollectedUniqueCount] = useState(0);
  const [totalCardCount, setTotalCardCount] = useState(24);
  const [memoryCount, setMemoryCount] = useState(0);
  const [photoCount, setPhotoCount] = useState(0);
  const [nextSerialPreview, setNextSerialPreview] = useState(1);

  const [refreshing, setRefreshing] = useState(false);
  const [castingVisible, setCastingVisible] = useState(false);
  const [unlockedSeriesModal, setUnlockedSeriesModal] =
    useState<SeriesDefinition | null>(null);
  const [showLetterModal, setShowLetterModal] = useState(false);
  const [hasUnreadLetter, setHasUnreadLetter] = useState(false);

  // 射线旋转 + 跑马灯 + 英雄卡包轻浮呼吸动效
  const rayRotation = useSharedValue(0);
  const marqueeOffset = useSharedValue(0);
  const heroFloat = useSharedValue(0);

  useEffect(() => {
    rayRotation.value = withRepeat(
      withTiming(360, { duration: 44000, easing: Easing.linear }),
      -1,
      false
    );
    marqueeOffset.value = withRepeat(
      withTiming(-SINGLE_LOOP_W, { duration: 15000, easing: Easing.linear }),
      -1,
      false
    );
    heroFloat.value = withRepeat(
      withSequence(
        withTiming(-5, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
        withTiming(3, { duration: 2200, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
  }, [rayRotation, marqueeOffset, heroFloat]);

  const sunburstStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rayRotation.value}deg` }],
  }));

  const marqueeRowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: marqueeOffset.value }],
  }));

  const heroFloatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: heroFloat.value }],
  }));

  const loadData = useCallback(async () => {
    try {
      const [
        savedMood,
        dailyDraw,
        unreadLetter,
        allInstances,
        allCards,
        allMemories,
        allPhotos,
      ] = await Promise.all([
        MoodService.getTodayMood(),
        PackRepository.getDailyDrawState(),
        hasUnreadPlayerLetter(),
        CollectionRepository.getUserCardInstances(),
        CardRepository.getAllCards(),
        MemoryRepository.getAllMemories(),
        PhotoJournalRepository.getAllEntries(),
      ]);

      setMoodId(savedMood.moodId);
      setIntensity(savedMood.intensity);
      setHasUnreadLetter(unreadLetter);
      setTotalCardCount(allCards.length || 24);
      setMemoryCount(allMemories.length);
      setPhotoCount(allPhotos.length);

      const cardMap = new Map<string, CardDefinition>();
      for (const c of allCards) {
        if (c?.id) cardMap.set(c.id, c);
      }
      const memoryMap = new Map<string, MemoryRecord>();
      for (const m of allMemories) {
        if (m?.instanceId) memoryMap.set(m.instanceId, m);
      }

      const collectedSet = new Set<string>();
      let maxSerial = 0;
      for (const inst of allInstances) {
        if (
          typeof inst.personalSerialNumber === 'number' &&
          inst.personalSerialNumber > maxSerial
        ) {
          maxSerial = inst.personalSerialNumber;
        }
        if (inst.status === 'COLLECTED') {
          collectedSet.add(inst.cardId);
        }
      }
      setCollectedUniqueCount(collectedSet.size);
      setNextSerialPreview(maxSerial + 1);

      const todayInst = await CollectionRepository.getTodayInstance(
        dailyDraw.todayInstanceId
      );

      if (todayInst) {
        const def =
          cardMap.get(todayInst.cardId) ||
          (await CardRepository.getCardById(todayInst.cardId));
        if (def) {
          setTodayInstance(todayInst);
          setTodayCard(def);
          setTodayMemory(memoryMap.get(todayInst.instanceId) || null);
        } else {
          setTodayInstance(null);
          setTodayCard(null);
          setTodayMemory(null);
        }
      } else {
        setTodayInstance(null);
        setTodayCard(null);
        setTodayMemory(null);
      }
    } catch (err) {
      console.error('[HomeScreen] loadData failed:', err);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleChangeMood = (nextMood: LingMoodId, nextIntensity: MoodIntensityLevel) => {
    setMoodId(nextMood);
    setIntensity(nextIntensity);
    void MoodService.setTodayMood(nextMood, nextIntensity);
  };

  const handleOpenDailyPack = () => {
    MicroSound.tick();
    router.push(`/pack/opening?mood=${moodId}&intensity=${intensity}` as any);
  };

  const handleOpenPolaroidComplete = async () => {
    if (!todayInstance) return;
    MicroSound.tick();
    if (todayInstance.status === 'SEALED' || todayInstance.status === 'ACTIVE') {
      await CollectionRepository.unlockMemory(todayInstance.instanceId);
    }
    setCastingVisible(true);
  };

  const handleCompletePolaroidCasting = async (result: MemoryCastingResult) => {
    if (!todayInstance) return;
    const collected = await CollectionRepository.collectInstance(
      todayInstance.instanceId,
      {
        memoryText: result.memoryText,
        memoryPhotoUri: result.memoryPhotoUri,
        locationText: result.locationText,
      }
    );
    setCastingVisible(false);
    await loadData();

    if (collected) {
      const serialText = formatPersonalSerial(collected.personalSerialNumber);
      showNotice({
        title: '完成一件事就很好 ✦',
        subtitle: serialText
          ? `${serialText} 已烙下鎏金火漆印并收录进护照`
          : '已烙下鎏金火漆印并收录进护照',
        tone: 'success',
      });
      const newlyUnlocked = CollectionRepository.consumeNewlyUnlockedSeries();
      if (newlyUnlocked) {
        setTimeout(() => setUnlockedSeriesModal(newlyUnlocked), 450);
      }
    }
  };

  const getSinceCaption = () => {
    const now = new Date();
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    return `${months[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}`;
  };

  const moodSpec = getLingMoodSpec(moodId);
  const hasTodayCard = Boolean(todayInstance && todayCard);
  const canQuickUnseal =
    Boolean(todayInstance) &&
    (todayInstance?.status === 'SEALED' ||
      todayInstance?.status === 'ACTIVE' ||
      todayInstance?.status === 'UNLOCKED_MEMORY');

  const todaySerialLabel =
    todayInstance?.status === 'COLLECTED'
      ? formatPersonalSerial(todayInstance.personalSerialNumber) || 'COLLECTED'
      : todayInstance?.status === 'SKIPPED'
      ? 'REST DAY'
      : 'TAP CARD TO UNSEAL';

  const heroCardW = 136;
  const heroCardH = 186;
  const badgeTotalCount = photoCount + memoryCount + collectedUniqueCount;

  return (
    <View
      style={[
        styles.screen,
        Platform.OS === 'web'
          ? ({
              backgroundImage:
                'radial-gradient(circle at 50% 24%, #09ac4f 0%, #08a049 58%, #059342 100%)',
            } as any)
          : null,
      ]}
    >
      {/* 旋转放射状阳光射线（1:1 复刻 Transit 绿底射线背景） */}
      <View style={styles.sunburstWrap} pointerEvents="none">
        <Animated.View style={[styles.sunburstSpinner, sunburstStyle]}>
          <Svg width={600} height={600} viewBox="0 0 600 600">
            <G fill="rgba(255,255,255,0.068)">
              {SUNBURST_WEDGES.map((d, idx) => (
                <Path key={idx} d={d} />
              ))}
            </G>
          </Svg>
        </Animated.View>
      </View>

      {/* 顶部栏：左侧日期微标 + 右上角 Transit 风格圆形玻璃按钮 */}
      <View
        style={[
          styles.topBar,
          { paddingTop: Math.max(insets.top, 12) + 4 },
          isDesktop && styles.desktopFrame,
        ]}
      >
        <TouchableOpacity
          style={styles.datePill}
          activeOpacity={0.8}
          onPress={() => {
            MicroSound.tick();
            SplashState.openReplay();
          }}
          accessibilityLabel="重看开屏页"
        >
          <View style={styles.liveGreenDot} />
          <Text style={styles.datePillText}>LIFE PACK · {getSinceCaption()}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.topCircleBtn}
          activeOpacity={0.8}
          onPress={() => {
            MicroSound.tick();
            setShowLetterModal(true);
            setHasUnreadLetter(false);
            void markPlayerLetterRead();
          }}
          accessibilityLabel="玩家来信"
        >
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
            <Rect
              x="3"
              y="5"
              width="18"
              height="14"
              rx="3"
              stroke="#FFFFFF"
              strokeWidth="2.1"
            />
            <Path
              d="M4.5 7.5L12 13L19.5 7.5"
              stroke="#FFFFFF"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
          {hasUnreadLetter && <View style={styles.unreadDot} />}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          isDesktop && styles.desktopFrame,
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#FFFFFF"
          />
        }
      >
        {/* ============================================================
            HERO 视觉焦点（对应图 1 红圈位：未抽卡放卡包，已抽卡放今日卡牌）
            ============================================================ */}
        <View style={styles.heroSection}>
          {!hasTodayCard ? (
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={handleOpenDailyPack}
              style={styles.heroTouch}
              accessibilityRole="button"
              accessibilityLabel="拆开今日卡包"
            >
              <Animated.View style={[styles.packHeroWrap, heroFloatStyle]}>
                <Image
                  source={PACK_FRONT_ASSET}
                  style={styles.packHeroImg}
                  contentFit="contain"
                />
                <View style={styles.packTapBadge}>
                  <Text style={styles.packTapBadgeText}>点击撕开今日一包 ✦</Text>
                </View>
              </Animated.View>
              <Text style={styles.heroLineTop}>TODAY&apos;S</Text>
              <Text style={styles.heroLineBottom}>LIFE PACK</Text>
              <Text style={styles.heroSubCaption}>
                {`SINCE ${getSinceCaption()} · ${moodSpec.poolName}`}
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              activeOpacity={0.92}
              onPress={() =>
                todayInstance &&
                router.push(`/card/${todayInstance.instanceId}` as any)
              }
              style={styles.heroTouch}
              accessibilityRole="button"
              accessibilityLabel={`查看今日卡牌 ${todayCard?.title || ''}`}
            >
              <Animated.View style={[styles.cardHeroWrap, heroFloatStyle]}>
                {todayCard && (
                  <StaticCardView
                    card={todayCard}
                    width={heroCardW}
                    height={heroCardH}
                    isSealed={
                      todayInstance?.status === 'SEALED' ||
                      todayInstance?.status === 'ACTIVE'
                    }
                  />
                )}
              </Animated.View>
              <Text style={styles.heroLineTop} numberOfLines={1}>
                {(todayCard?.title || 'TODAY CARD').toUpperCase()}
              </Text>
              <Text style={styles.heroLineBottom} numberOfLines={1}>
                {todayInstance?.status === 'COLLECTED' ? 'SEALED ✦' : 'TODAY PACK'}
              </Text>
              <Text style={styles.heroSubCaption} numberOfLines={1}>
                {`${todaySerialLabel} · ${todayCard?.taskTitle || ''}`}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* ============================================================
            CARD 1：纯白胶囊统计卡 + 双行柔和图标跑马灯 + 翠绿记录胶囊
            ============================================================ */}
        <TouchableOpacity
          activeOpacity={0.92}
          onPress={() => {
            MicroSound.tick();
            router.navigate('/(tabs)/album' as any);
          }}
          style={styles.tripsCard}
        >
          {/* 双行无缝连续滚动跑马灯 */}
          <View style={styles.tripsMarquee} pointerEvents="none">
            <Animated.View style={[styles.marqueeRow, marqueeRowStyle]}>
              {[...TOP_MARQUEE_CHIPS, ...TOP_MARQUEE_CHIPS].map((chip, i) => (
                <View
                  key={`t-${i}`}
                  style={[styles.emojiChip, { backgroundColor: chip.bg }]}
                >
                  <Text style={styles.emojiChipText}>{chip.e}</Text>
                </View>
              ))}
            </Animated.View>
            <Animated.View
              style={[styles.marqueeRow, styles.marqueeRowBottom, marqueeRowStyle]}
            >
              {[...BOTTOM_MARQUEE_CHIPS, ...BOTTOM_MARQUEE_CHIPS].map((chip, i) => (
                <View
                  key={`b-${i}`}
                  style={[styles.emojiChip, { backgroundColor: chip.bg }]}
                >
                  <Text style={styles.emojiChipText}>{chip.e}</Text>
                </View>
              ))}
            </Animated.View>
          </View>

          {/* 左侧纯白渐隐蒙层 + 收藏计数 */}
          <View
            style={[
              styles.tripsLeftMask,
              Platform.OS === 'web'
                ? ({
                    backgroundImage:
                      'linear-gradient(90deg, #ffffff 0%, #ffffff 74%, rgba(255,255,255,0) 100%)',
                  } as any)
                : null,
            ]}
          >
            <Text style={styles.tripsCount}>{collectedUniqueCount}</Text>
            <View style={styles.tripsMetaRow}>
              <View style={styles.goPill}>
                <Text style={styles.goPillText}>PACK</Text>
              </View>
              <Text style={styles.tripsLabel}>CARDS</Text>
            </View>
          </View>

          {/* 右侧亮绿浮动胶囊（记忆 + 照片 + 藏卡总数） */}
          <View style={styles.tripsRightPill}>
            <Svg width={18} height={18} viewBox="0 0 20 20">
              <Circle cx="10" cy="10" r="8" fill="#FFFFFF" />
              <Circle cx="7.2" cy="8.7" r="1.15" fill="#08A049" />
              <Circle cx="12.8" cy="8.7" r="1.15" fill="#08A049" />
              <Path
                d="M7.1 11.9C7.8 13 8.9 13.5 10 13.5C11.1 13.5 12.2 13 12.9 11.9"
                fill="none"
                stroke="#08A049"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </Svg>
            <Text style={styles.tripsRightText}>{badgeTotalCount}</Text>
          </View>
        </TouchableOpacity>

        {/* ============================================================
            CARD 2：翠绿横幅（对应 Transit royale + Upgrade 按钮）
            ============================================================ */}
        <View style={styles.royaleCard}>
          <TouchableOpacity
            style={styles.royaleBrand}
            activeOpacity={0.85}
            onPress={() => {
              MicroSound.tick();
              setShowMoodDrawer((prev) => !prev);
            }}
          >
            <View style={styles.lingMiniAvatarWrap}>
              <Image
                source={LING_AVATAR}
                style={styles.lingMiniAvatar}
                contentFit="cover"
              />
            </View>
            <View style={{ flexShrink: 1 }}>
              <Text style={styles.royaleWord} numberOfLines={1}>
                灵 · {moodSpec.shortLabel}
              </Text>
              <Text style={styles.royaleSub} numberOfLines={1}>
                {moodSpec.poolName}
              </Text>
            </View>
          </TouchableOpacity>

          {canQuickUnseal ? (
            <TouchableOpacity
              style={styles.upgradeBtn}
              activeOpacity={0.82}
              onPress={() => void handleOpenPolaroidComplete()}
            >
              <Text style={styles.upgradeBtnText}>留影启封 ✦</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.upgradeBtn}
              activeOpacity={0.82}
              onPress={() => {
                MicroSound.tick();
                setShowMoodDrawer((prev) => !prev);
              }}
            >
              <Text style={styles.upgradeBtnText}>
                {showMoodDrawer ? '收起调频' : '调频心情'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* 可展开的「灵」心境邮票抽屉（不影响默认 Transit 视觉干净度） */}
        {showMoodDrawer && (
          <View style={styles.moodDrawerWrap}>
            <LingMoodStamp
              moodId={moodId}
              intensity={intensity}
              onChangeMood={handleChangeMood}
              compact={true}
            />
          </View>
        )}

        {/* ============================================================
            SECTION 3：「探索与记录」（1:1 复刻 Transit Getting around 双列白砖）
            ============================================================ */}
        <View style={styles.aroundSection}>
          <Text style={styles.aroundHeading}>探索与记录</Text>
          <View style={styles.aroundGrid}>
            {/* 左砖：收集卡册（对应 Transit modes 橙+深蓝倾斜图标） */}
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => {
                MicroSound.tick();
                router.navigate('/(tabs)/album' as any);
              }}
              style={styles.aroundTile}
            >
              <View style={[styles.iconBadge, styles.iconBadgeOrange]}>
                <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M12 3L13.8 8.6L19.4 10.4L13.8 12.2L12 17.8L10.2 12.2L4.6 10.4L10.2 8.6L12 3Z"
                    fill="#FFFFFF"
                  />
                </Svg>
              </View>
              <View style={[styles.iconBadge, styles.iconBadgeBlue]}>
                <Svg width={36} height={36} viewBox="0 0 32 32" fill="none">
                  <Rect
                    x="6"
                    y="4.5"
                    width="19"
                    height="23"
                    rx="3.5"
                    stroke="#FFFFFF"
                    strokeWidth="2.4"
                  />
                  <Path d="M10.5 4.8V27.2" stroke="#FFFFFF" strokeWidth="2.1" />
                  <Circle
                    cx="17.5"
                    cy="14.5"
                    r="3.2"
                    fill="rgba(255,255,255,0.28)"
                    stroke="#FFFFFF"
                    strokeWidth="1.8"
                  />
                  <Path
                    d="M14 21.5H21"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </Svg>
              </View>
              <View style={styles.tileFooter}>
                <Text style={styles.aroundLabel}>收集卡册</Text>
                <Text style={styles.aroundSubMeta}>
                  {collectedUniqueCount}/{totalCardCount}
                </Text>
              </View>
            </TouchableOpacity>

            {/* 右砖：随手拍立得（对应 Accessibility 天蓝+翠绿倾斜图标） */}
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => {
                MicroSound.tick();
                router.navigate('/(tabs)/camera' as any);
              }}
              style={styles.aroundTile}
            >
              <View style={[styles.iconBadge, styles.iconBadgeSky]}>
                <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
                  <Rect
                    x="4"
                    y="3.5"
                    width="16"
                    height="17"
                    rx="2.6"
                    stroke="#FFFFFF"
                    strokeWidth="2.2"
                  />
                  <Rect
                    x="6.6"
                    y="6.2"
                    width="10.8"
                    height="9.2"
                    rx="1.2"
                    fill="rgba(255,255,255,0.28)"
                  />
                  <Path
                    d="M8 18H16"
                    stroke="#FFFFFF"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                  />
                </Svg>
              </View>
              <View style={[styles.iconBadge, styles.iconBadgeEmerald]}>
                <Svg width={28} height={28} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M4.5 8.5C4.5 7.4 5.4 6.5 6.5 6.5H8.5L9.7 4.8C10 4.3 10.5 4 11.1 4H12.9C13.5 4 14 4.3 14.3 4.8L15.5 6.5H17.5C18.6 6.5 19.5 7.4 19.5 8.5V17.5C19.5 18.6 18.6 19.5 17.5 19.5H6.5C5.4 19.5 4.5 18.6 4.5 17.5V8.5Z"
                    stroke="#FFFFFF"
                    strokeWidth="2.1"
                    strokeLinejoin="round"
                  />
                  <Circle
                    cx="12"
                    cy="13"
                    r="3.3"
                    stroke="#FFFFFF"
                    strokeWidth="2.1"
                  />
                </Svg>
              </View>
              <View style={styles.tileFooter}>
                <Text style={styles.aroundLabel}>随手拍立得</Text>
                <Text style={styles.aroundSubMeta}>{photoCount} 张</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {castingVisible && todayInstance && todayCard && (
        <MemoryCastingStage
          visible={true}
          card={todayCard}
          instance={todayInstance}
          initialText={todayMemory?.text || ''}
          initialPhotoUri={todayMemory?.photoUri || ''}
          initialLocationText={todayMemory?.locationText || ''}
          nextSerialNumber={nextSerialPreview}
          onClose={() => setCastingVisible(false)}
          onComplete={handleCompletePolaroidCasting}
        />
      )}

      {Boolean(unlockedSeriesModal) && (
        <Series3DRewardModal
          visible={true}
          series={unlockedSeriesModal}
          isUnlocked={true}
          collectedCount={unlockedSeriesModal?.cardIds.length || 6}
          totalCount={unlockedSeriesModal?.cardIds.length || 6}
          onClose={() => setUnlockedSeriesModal(null)}
        />
      )}

      {showLetterModal && (
        <LetterToPlayersModal
          visible={true}
          onClose={() => setShowLetterModal(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#08A049',
    position: 'relative',
    overflow: 'hidden',
  },
  sunburstWrap: {
    position: 'absolute',
    top: -120,
    left: '50%',
    marginLeft: -300,
    width: 600,
    height: 600,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sunburstSpinner: {
    width: 600,
    height: 600,
  },
  desktopFrame: {
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 6,
    zIndex: 10,
  },
  datePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    height: 32,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  liveGreenDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#A7F3D0',
  },
  datePillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  topCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.19)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  unreadDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#FFDD4D',
  },
  scroll: {
    flex: 1,
    zIndex: 4,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 2,
    paddingBottom: 118,
    gap: 13,
  },
  heroSection: {
    alignItems: 'center',
    marginTop: 2,
    marginBottom: 4,
  },
  heroTouch: {
    alignItems: 'center',
    width: '100%',
  },
  packHeroWrap: {
    width: 146,
    height: 194,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    position: 'relative',
    shadowColor: '#003A17',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.32,
    shadowRadius: 18,
    elevation: 10,
  },
  packHeroImg: {
    width: 136,
    height: 188,
  },
  packTapBadge: {
    position: 'absolute',
    bottom: 6,
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(11, 28, 17, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  packTapBadgeText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  cardHeroWrap: {
    marginBottom: 10,
    shadowColor: '#003A17',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.34,
    shadowRadius: 18,
    elevation: 10,
  },
  heroLineTop: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '900',
    fontStyle: 'italic',
    lineHeight: 35,
    letterSpacing: -0.5,
    textAlign: 'center',
    textShadowColor: 'rgba(0, 82, 34, 0.28)',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 8,
  },
  heroLineBottom: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '900',
    fontStyle: 'italic',
    lineHeight: 35,
    letterSpacing: -0.5,
    textAlign: 'center',
    textShadowColor: 'rgba(0, 82, 34, 0.28)',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 8,
  },
  heroSubCaption: {
    marginTop: 6,
    color: 'rgba(255,255,255,0.74)',
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.5,
    textAlign: 'center',
    paddingHorizontal: 12,
  },
  /* Card 1: White Trips Marquee Pill */
  tripsCard: {
    position: 'relative',
    height: 76,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#004E20',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 6,
  },
  tripsMarquee: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    gap: 6,
    paddingTop: 4,
    overflow: 'hidden',
  },
  marqueeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: CHIP_GAP,
  },
  marqueeRowBottom: {
    marginLeft: -16,
  },
  emojiChip: {
    width: CHIP_SIZE,
    height: CHIP_SIZE,
    borderRadius: CHIP_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.78,
  },
  emojiChipText: {
    fontSize: 17,
  },
  tripsLeftMask: {
    height: '100%',
    paddingLeft: 16,
    paddingRight: 30,
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    zIndex: 3,
  },
  tripsCount: {
    fontSize: 25,
    fontWeight: '800',
    lineHeight: 26,
    color: '#131614',
    fontVariant: ['tabular-nums'],
  },
  tripsMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  goPill: {
    backgroundColor: '#08A049',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 999,
  },
  goPillText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
    fontStyle: 'italic',
    letterSpacing: 0.3,
  },
  tripsLabel: {
    color: '#212522',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  tripsRightPill: {
    position: 'absolute',
    right: 12,
    zIndex: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingLeft: 8,
    paddingRight: 13,
    borderRadius: 999,
    backgroundColor: '#0BB151',
    borderWidth: 2.5,
    borderColor: 'rgba(255,255,255,0.82)',
    shadowColor: '#006E2B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  tripsRightText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  /* Card 2: Royale Accent Banner */
  royaleCard: {
    height: 68,
    borderRadius: 21,
    paddingHorizontal: 16,
    backgroundColor: '#00B365',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    shadowColor: '#004E20',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 6,
  },
  royaleBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  lingMiniAvatarWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.75)',
    overflow: 'hidden',
    backgroundColor: '#1B1B24',
  },
  lingMiniAvatar: {
    width: '100%',
    height: '100%',
  },
  royaleWord: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  royaleSub: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 1,
  },
  upgradeBtn: {
    height: 36,
    paddingHorizontal: 15,
    borderRadius: 999,
    backgroundColor: 'rgba(0, 74, 34, 0.34)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  upgradeBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  moodDrawerWrap: {
    width: '100%',
  },
  /* Section 3: Getting around -> 探索与记录 */
  aroundSection: {
    marginTop: 4,
  },
  aroundHeading: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginBottom: 10,
    paddingLeft: 2,
  },
  aroundGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  aroundTile: {
    flex: 1,
    height: 138,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    justifyContent: 'flex-end',
    padding: 13,
    position: 'relative',
    shadowColor: '#004E20',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 6,
  },
  tileFooter: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    zIndex: 3,
  },
  aroundLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#2C3530',
  },
  aroundSubMeta: {
    fontSize: 11,
    fontWeight: '700',
    color: '#7A857F',
    fontVariant: ['tabular-nums'],
  },
  iconBadge: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F1C14',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 5,
  },
  iconBadgeOrange: {
    top: 10,
    left: 20,
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: '#F56A1E',
    transform: [{ rotate: '-9deg' }],
  },
  iconBadgeBlue: {
    top: 28,
    right: 14,
    width: 66,
    height: 66,
    borderRadius: 18,
    backgroundColor: '#0A48A2',
    transform: [{ rotate: '9deg' }],
  },
  iconBadgeSky: {
    top: 42,
    left: 20,
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#24B5F4',
    transform: [{ rotate: '-7deg' }],
  },
  iconBadgeEmerald: {
    top: 8,
    right: 15,
    width: 54,
    height: 54,
    borderRadius: 15,
    backgroundColor: '#09A34B',
    transform: [{ rotate: '7deg' }],
  },
});
