import React, { useState, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { CardRepository } from '../../services/CardRepository';
import { CollectionRepository } from '../../services/CollectionRepository';
import { CardDefinition, UserCardInstance } from '../../types/card';
import { DoodleSparkle, DoodleCat } from '../../components/DoodleDeco';
import { CosmicParticles } from '../../components/cosmic/CosmicParticles';
import { FullscreenThemeBackground } from '../../components/FullscreenThemeBackground';
import { useTheme } from '../../theme/ThemeContext';
import { V1_50_FEATURED_CARDS } from '../../data/featured50Cards';
import {
  IP_FILTERS,
  LIFE_CATEGORY_FILTERS,
  cardMatchesIpFilter,
  cardMatchesLifeCategory,
  getCardDimensionScores,
  type IpFilterKey,
  type LifeCategoryKey,
} from '../../utils/cardDimensions';
import { ElasticIndicator, type IndicatorLayoutRect } from '../../components/motion/ElasticIndicator';
import { CardSwapDeck, type CardSwapDeckRef } from '../../components/motion/CardSwapDeck';
import { HoverSpotlightCard } from '../../components/motion/HoverSpotlightCard';
import { MicroSound } from '../../services/MicroSoundService';
import { CollectionMixBar } from '../../components/CollectionMixBar';
import { ExpandableFilterBar } from '../../components/ExpandableFilterBar';
import { SwipeableShowcaseHero } from '../../components/SwipeableShowcaseHero';
import { ScrimlessSheet } from '../../components/ScrimlessSheet';
import { ArrowRightGlyph, CloseGlyph } from '../../components/VideoStyleIcons';

// 响应式画廊尺寸在组件内部动态计算，适配移动 3 列与 PC 4~5 列展柜
const PADDING = 14;
const GAP = 8;

type TopNavTab = 'album' | 'achievement' | 'favorite';
type FilterType = 'ALL' | 'COLLECTED' | 'UNCOLLECTED' | 'RARE';
type RankSortMode = 'DEFAULT' | 'ABSURD' | 'HEALING' | 'FAST_5MIN' | 'SOCIAL';
type CategoryDimension = 'ALL' | 'STAR' | 'DAILY' | 'LIFE' | 'RARE';

const RANK_SORT_OPTIONS: { key: RankSortMode; label: string }[] = [
  { key: 'DEFAULT', label: '默认收集' },
  { key: 'ABSURD', label: '🤪 最荒谬' },
  { key: 'HEALING', label: '🌿 最治愈' },
  { key: 'FAST_5MIN', label: '⚡ 5分钟速通' },
  { key: 'SOCIAL', label: '🫣 最社死' },
];

const CATEGORY_DIMENSIONS: { key: CategoryDimension; label: string }[] = [
  { key: 'ALL', label: '全部分类' },
  { key: 'STAR', label: '星空漫游' },
  { key: 'DAILY', label: '治愈日常' },
  { key: 'LIFE', label: '生活奇遇' },
  { key: 'RARE', label: '稀有典藏' },
];

export default function AlbumScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();

  const [topTab] = useState<TopNavTab>('album');
  const [viewMode, setViewMode] = useState<'timeline' | 'grid'>('grid');
  const [ipFilter, setIpFilter] = useState<IpFilterKey>('all');
  const [lifeCategory, setLifeCategory] = useState<LifeCategoryKey>('all');
  const [rankSort, setRankSort] = useState<RankSortMode>('DEFAULT');
  const [categoryDimension, setCategoryDimension] = useState<CategoryDimension>('ALL');
  const [deckIndex, setDeckIndex] = useState(0);

  const [filter, setFilter] = useState<FilterType>('ALL');
  const [allCards, setAllCards] = useState<CardDefinition[]>(V1_50_FEATURED_CARDS);
  const [userInstances, setUserInstances] = useState<UserCardInstance[]>([]);
  const [ipLayouts, setIpLayouts] = useState<Record<string, IndicatorLayoutRect>>({});
  const [filterLayouts, setFilterLayouts] = useState<Record<string, IndicatorLayoutRect>>({});
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);
  const [heroIndex, setHeroIndex] = useState(0);
  const [previewSheetOpen, setPreviewSheetOpen] = useState(false);
  const deckRef = useRef<CardSwapDeckRef | null>(null);

  const loadData = useCallback(async () => {
    try {
      const cards = await CardRepository.getAllCards();
      const instances = await CollectionRepository.getUserCardInstances();
      if (Array.isArray(cards) && cards.length > 0) {
        setAllCards(cards);
      }
      if (Array.isArray(instances)) {
        setUserInstances(instances);
      }
    } catch (e) {
      console.warn('[Album] Failed to load album data:', e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const triggerHaptic = (style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.impactAsync(style);
      } catch {
        // ignore
      }
    }
  };

  // 构建已正式解封/入册卡片集合与实例映射
  const instanceByCardId = useMemo(() => {
    const map = new Map<string, UserCardInstance>();
    if (Array.isArray(userInstances)) {
      userInstances.forEach((inst) => {
        if (!inst || !inst.cardId) return;
        const prev = map.get(inst.cardId);
        if (!prev || (inst.status === 'COLLECTED' && prev.status !== 'COLLECTED')) {
          map.set(inst.cardId, inst);
        }
      });
    }
    return map;
  }, [userInstances]);

  const collectedCardIdSet = useMemo(() => {
    const set = new Set<string>();
    if (Array.isArray(userInstances)) {
      userInstances.forEach((inst) => {
        if (inst && inst.status === 'COLLECTED' && inst.cardId) {
          set.add(inst.cardId);
        }
      });
    }
    return set;
  }, [userInstances]);

  // 安全计算真实统计数量：下架卡片 (deprecated) 仅对已收藏用户保持可见，不计入未解锁图鉴
  const safeCards = useMemo(() => {
    const raw = Array.isArray(allCards) ? allCards.filter(Boolean) : V1_50_FEATURED_CARDS;
    return raw.filter(
      (c) => c.editorialStatus !== 'deprecated' || collectedCardIdSet.has(c.id)
    );
  }, [allCards, collectedCardIdSet]);
  const totalCount = safeCards.length;
  const collectedCount = safeCards.filter((c) => c && collectedCardIdSet.has(c.id)).length;
  const uncollectedCount = Math.max(0, totalCount - collectedCount);
  const rareCount = safeCards.filter(
    (c) => c && (c.rarityTag === 'UR' || c.rarityTag === 'SSR')
  ).length;
  const rareCollectedCount = safeCards.filter(
    (c) => c && collectedCardIdSet.has(c.id) && (c.rarityTag === 'UR' || c.rarityTag === 'SSR')
  ).length;

  const sortCardsByRank = useCallback(
    (list: CardDefinition[]) => {
      const cloned = [...list];
      if (rankSort === 'ABSURD') {
        return cloned.sort(
          (a, b) => getCardDimensionScores(b).absurdity - getCardDimensionScores(a).absurdity
        );
      }
      if (rankSort === 'HEALING') {
        return cloned.sort(
          (a, b) => getCardDimensionScores(b).healing - getCardDimensionScores(a).healing
        );
      }
      if (rankSort === 'FAST_5MIN') {
        return cloned.sort(
          (a, b) => (a.taskDurationMinutes || 15) - (b.taskDurationMinutes || 15)
        );
      }
      if (rankSort === 'SOCIAL') {
        return cloned.sort(
          (a, b) => getCardDimensionScores(b).social - getCardDimensionScores(a).social
        );
      }
      // 默认收集：已收集优先 + 按获得时间倒序
      return cloned.sort((a, b) => {
        const instA = instanceByCardId.get(a.id);
        const instB = instanceByCardId.get(b.id);
        const aCol = instA?.status === 'COLLECTED' ? 1 : 0;
        const bCol = instB?.status === 'COLLECTED' ? 1 : 0;
        if (aCol !== bCol) return bCol - aCol;
        const timeA = instA?.obtainedAt ? new Date(instA.obtainedAt).getTime() : 0;
        const timeB = instB?.obtainedAt ? new Date(instB.obtainedAt).getTime() : 0;
        return timeB - timeA;
      });
    },
    [rankSort, instanceByCardId]
  );

  const getRankBadgeLabel = useCallback(
    (card: CardDefinition, index: number): string | null => {
      if (rankSort === 'DEFAULT') return null;
      const scores = getCardDimensionScores(card);
      if (rankSort === 'ABSURD') return `TOP ${index + 1} · 荒谬 ${scores.absurdity}`;
      if (rankSort === 'HEALING') return `TOP ${index + 1} · 治愈 ${scores.healing}`;
      if (rankSort === 'FAST_5MIN') {
        return `TOP ${index + 1} · ${card.taskDurationMinutes || 15}min`;
      }
      if (rankSort === 'SOCIAL') return `TOP ${index + 1} · 社死 ${scores.social}`;
      return null;
    },
    [rankSort]
  );

  // 响应式筛选 + IP 过滤 + 生活类别过滤 + 趣味维度排行
  const filteredCards = useMemo(() => {
    const ipMatched = safeCards.filter(
      (c) =>
        c &&
        cardMatchesIpFilter(c, ipFilter) &&
        cardMatchesLifeCategory(c, lifeCategory)
    );
    let list = ipMatched;
    if (topTab === 'favorite') {
      list = ipMatched.filter((c) => c && collectedCardIdSet.has(c.id));
    } else {
      switch (filter) {
        case 'COLLECTED':
          list = ipMatched.filter((c) => c && collectedCardIdSet.has(c.id));
          break;
        case 'UNCOLLECTED':
          list = ipMatched.filter((c) => c && !collectedCardIdSet.has(c.id));
          break;
        case 'RARE':
          list = ipMatched.filter((c) => c && (c.rarityTag === 'UR' || c.rarityTag === 'SSR'));
          break;
        case 'ALL':
        default:
          list = ipMatched;
      }
    }
    return sortCardsByRank(list);
  }, [safeCards, filter, topTab, ipFilter, lifeCategory, collectedCardIdSet, sortCardsByRank]);

  // 类别维度 + IP 过滤 + 排行榜排序 (漫游时光模式)
  const timelineCards = useMemo(() => {
    const matched = safeCards.filter((c) => {
      if (!cardMatchesIpFilter(c, ipFilter)) return false;
      if (!cardMatchesLifeCategory(c, lifeCategory)) return false;
      if (categoryDimension === 'STAR') {
        return c.seriesId === 'starlight' || c.seriesName?.includes('星空') || c.tags?.some((t) => t.includes('星') || t.includes('夜'));
      }
      if (categoryDimension === 'DAILY') {
        return c.tags?.some((t) => t.includes('日常') || t.includes('独处') || t.includes('治愈') || t.includes('疗愈') || t.includes('自我'));
      }
      if (categoryDimension === 'LIFE') {
        return c.tags?.some((t) => t.includes('自然') || t.includes('生活') || t.includes('散步') || t.includes('食物') || t.includes('出行'));
      }
      if (categoryDimension === 'RARE') {
        return c.rarityTag === 'SSR' || c.rarityTag === 'UR';
      }
      return true;
    });
    return sortCardsByRank(matched);
  }, [safeCards, categoryDimension, ipFilter, lifeCategory, sortCardsByRank]);

  const handlePrevCard = () => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    if (timelineCards.length <= 1) return;
    deckRef.current?.prev();
  };

  const handleNextCard = () => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    if (timelineCards.length <= 1) return;
    deckRef.current?.next();
  };

  const activeDeckCard = timelineCards.length > 0 ? timelineCards[deckIndex % timelineCards.length] : null;

  // 源自参考视频 06 · 精选可左右滑动翻篇的头图藏品（优先分层 IP 旗舰卡与已入册卡）
  const heroShowcaseCards = useMemo(() => {
    const sorted = [...safeCards].sort((a, b) => {
      const aScore = (a.hasLayeredArt ? 4 : 0) + (collectedCardIdSet.has(a.id) ? 2 : 0) + (a.rarityTag === 'UR' || a.rarityTag === 'SSR' ? 1 : 0);
      const bScore = (b.hasLayeredArt ? 4 : 0) + (collectedCardIdSet.has(b.id) ? 2 : 0) + (b.rarityTag === 'UR' || b.rarityTag === 'SSR' ? 1 : 0);
      return bScore - aScore;
    });
    return sorted.slice(0, 8);
  }, [safeCards, collectedCardIdSet]);

  const activeHeroCard =
    heroShowcaseCards.length > 0
      ? heroShowcaseCards[Math.min(heroIndex, heroShowcaseCards.length - 1)]
      : null;

  // 为不压暗速览面板提供 3 张同系列/相近卡片缩略条
  const previewRelatedCards = useMemo(() => {
    if (!activeHeroCard) return heroShowcaseCards.slice(0, 3);
    const others = heroShowcaseCards.filter((c) => c.id !== activeHeroCard.id);
    return [activeHeroCard, ...others.slice(0, 2)];
  }, [activeHeroCard, heroShowcaseCards]);

  const handleCardPress = (card: CardDefinition) => {
    if (!card || !card.id) return;
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    const inst = instanceByCardId.get(card.id);
    const targetPath = inst
      ? `/card/${inst.instanceId}${inst.status === 'COLLECTED' ? '?from=album' : ''}`
      : `/card/${card.id}?from=album`;
    try {
      router.push(targetPath as any);
    } catch {
      router.navigate(targetPath as any);
    }
  };

  const handleBannerPress = () => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    const list = safeCards.length > 0 ? safeCards : V1_50_FEATURED_CARDS;
    const featuredCard = list.find((c) => c && c.hasLayeredArt) || list[0];
    if (featuredCard && featuredCard.id) {
      try {
        router.push(`/card/${featuredCard.id}?from=album` as any);
      } catch {
        router.navigate(`/card/${featuredCard.id}?from=album` as any);
      }
    }
  };

  const { width: windowWidth } = useWindowDimensions();

  // 安全计算响应式多列卡片尺寸：移动端 3 列(440px)，平板 4 列(880px)，PC 桌面 5 列(1120px)
  const screenW = windowWidth && windowWidth > 0 ? windowWidth : 390;
  const isDesktopWide = screenW >= 1100;
  const isTabletWide = screenW >= 768 && screenW < 1100;
  const containerMaxWidth = isDesktopWide ? 1120 : isTabletWide ? 880 : 440;
  const colCount = isDesktopWide ? 5 : isTabletWide ? 4 : 3;
  const gridGap = isDesktopWide ? 16 : isTabletWide ? 12 : GAP;
  const contentWidth = Math.min(screenW, containerMaxWidth);
  const cardWidth = Math.max(
    90,
    Math.floor((contentWidth - PADDING * 2 - gridGap * (colCount - 1)) / colCount)
  );
  const cardHeight = Math.floor(cardWidth * 1.44);

  return (
    <View style={styles.screen}>
      {/* 1. 独立全屏双主题背景：白天手账水彩 / 黑夜深邃星空 */}
      <FullscreenThemeBackground />

      {/* 2. Twinkling cosmic particles (黑夜模式专属) */}
      {isDark && <CosmicParticles particleCount={36} />}

      {/* 3. Main Scrollable Container */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, 14),
            paddingBottom: Math.max(insets.bottom, 24) + 114,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.mainWrapper, { maxWidth: containerMaxWidth }]}>
          {/* Header Bar (图4 大标题卡册 + 寄语 + 右侧星芒) */}
          <View style={styles.headerBar}>
            <View style={styles.headerTitleGroup}>
              <Text style={[styles.albumMainTitle, { color: colors.textPrimary }]}>卡册</Text>
              <Text style={[styles.albumSubtitle, { color: colors.textSecondary }]}>收藏每一个值得纪念的瞬间</Text>
            </View>

            <View style={styles.headerRightSparkle}>
              <Text style={[styles.bigSparkleIcon, { color: colors.gold }]}>✦</Text>
            </View>
          </View>

          {/* Mode Switcher: 漫游时光 (探探式时间线) vs 网格图鉴 (3列展示) */}
          <View
            style={[
              styles.modeSwitchRow,
              {
                backgroundColor: isDark ? 'rgba(17, 19, 27, 0.82)' : 'rgba(255, 255, 255, 0.90)',
                borderColor: colors.border,
              },
            ]}
          >
            <TouchableOpacity
              style={[
                styles.modeSwitchBtn,
                viewMode === 'timeline' && {
                  backgroundColor: isDark ? colors.holoBlue : colors.brand,
                },
              ]}
              onPress={() => {
                triggerHaptic();
                setViewMode('timeline');
              }}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.modeSwitchText,
                  { color: colors.textSecondary },
                  viewMode === 'timeline' && {
                    color: isDark ? '#08090D' : '#FFFFFF',
                    fontWeight: '800',
                  },
                ]}
              >
                🎴 漫游时光
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.modeSwitchBtn,
                viewMode === 'grid' && {
                  backgroundColor: isDark ? colors.holoBlue : colors.brand,
                },
              ]}
              onPress={() => {
                triggerHaptic();
                setViewMode('grid');
              }}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.modeSwitchText,
                  { color: colors.textSecondary },
                  viewMode === 'grid' && {
                    color: isDark ? '#08090D' : '#FFFFFF',
                    fontWeight: '800',
                  },
                ]}
              >
                ⊞ 网格图鉴
              </Text>
            </TouchableOpacity>
          </View>

          {/* 源自参考视频 06 · Traffic Mix 动态藏品占比条 */}
          <CollectionMixBar
            totalCount={totalCount}
            collectedCount={collectedCount}
            rareCollectedCount={rareCollectedCount}
            uncollectedCount={uncollectedCount}
            onSelectFilter={(nextFilter) => {
              triggerHaptic();
              setViewMode('grid');
              setFilter(nextFilter);
            }}
          />

          {/* 源自参考视频 07 · Expandable Tabs 单行可展开网格筛选面板（合并 IP 主演 / 状态 / 维度排序） */}
          <ExpandableFilterBar
            groups={[
              {
                groupKey: 'ip',
                title: 'IP 主演与无角色筛选',
                activeKey: ipFilter,
                options: IP_FILTERS.map((item) => ({ key: item.key, label: item.label })),
                onSelect: (key) => {
                  triggerHaptic();
                  setIpFilter(key as IpFilterKey);
                  setDeckIndex(0);
                },
              },
              {
                groupKey: 'category',
                title: '生活类别',
                activeKey: lifeCategory,
                options: LIFE_CATEGORY_FILTERS.map((item) => ({ key: item.key, label: item.label })),
                onSelect: (key) => {
                  triggerHaptic();
                  setLifeCategory(key as LifeCategoryKey);
                  setDeckIndex(0);
                },
              },
              {
                groupKey: 'status',
                title: '藏品状态',
                activeKey: filter,
                options: [
                  { key: 'ALL', label: '全部藏品', count: totalCount },
                  { key: 'COLLECTED', label: '已入册', count: collectedCount },
                  { key: 'UNCOLLECTED', label: '未解锁', count: uncollectedCount },
                  { key: 'RARE', label: '稀有典藏', count: rareCount },
                ],
                onSelect: (key) => {
                  triggerHaptic();
                  setFilter(key as FilterType);
                  setDeckIndex(0);
                },
              },
              {
                groupKey: 'rank',
                title: '趣味维度排行榜',
                activeKey: rankSort,
                options: RANK_SORT_OPTIONS.map((item) => ({ key: item.key, label: item.label })),
                onSelect: (key) => {
                  triggerHaptic();
                  setRankSort(key as RankSortMode);
                  setDeckIndex(0);
                },
              },
            ]}
            summaryText={
              rankSort === 'DEFAULT'
                ? '轻触任意筛选胶囊即可收起并返回居中视图'
                : '✦ 趣味排行徽章已开启 · 已按当前维度重新排序'
            }
          />

          {/* 模式 1：漫游时光 (探探式 3D 层叠卡片 + 类别多维切换) */}
          {viewMode === 'timeline' ? (
            <View style={styles.timelineContainer}>
              {/* 类别维度筛选栏 */}
              <View style={[styles.dimensionSection, { marginBottom: 14 }]}>
                <View style={styles.dimensionHeader}>
                  <Text style={[styles.dimensionTitle, { color: colors.textPrimary }]}>类别维度</Text>
                  <Text style={[styles.dimensionBadge, { color: isDark ? colors.holoBlue : colors.brand }]}>主题探索</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dimensionPillsScroll}>
                  {CATEGORY_DIMENSIONS.map((item) => {
                    const isActive = categoryDimension === item.key;
                    return (
                      <TouchableOpacity
                        key={item.key}
                        style={[
                          styles.dimensionPill,
                          {
                            backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 253, 247, 0.85)',
                            borderColor: colors.border,
                          },
                          isActive && {
                            backgroundColor: isDark ? 'rgba(56, 189, 248, 0.18)' : 'rgba(36, 68, 92, 0.12)',
                            borderColor: isDark ? colors.holoBlue : colors.brand,
                          },
                        ]}
                        onPress={() => {
                          triggerHaptic();
                          setCategoryDimension(item.key);
                          setDeckIndex(0);
                        }}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.dimensionPillText,
                            { color: colors.textSecondary },
                            isActive && {
                              color: isDark ? colors.holoBlue : colors.brand,
                              fontWeight: '700',
                            },
                          ]}
                        >
                          {item.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* 探探风 3D 层叠卡片展台 */}
              {timelineCards.length === 0 ? (
                <View style={styles.emptyDeckBox}>
                  <Text style={[styles.emptyDeckText, { color: colors.textPrimary }]}>✦ 暂无该维度切片下的卡片 ✦</Text>
                  <Text style={[styles.emptyDeckSub, { color: colors.textSecondary }]}>切换上方时间或类别维度试试吧</Text>
                </View>
              ) : (
                <View style={styles.deckSection}>
                  <View style={styles.stackedDeckWrapper}>
                    <CardSwapDeck
                      ref={deckRef}
                      items={timelineCards}
                      getKey={(c, i) => c.id || `deck-${i}`}
                      index={deckIndex % timelineCards.length}
                      onIndexChange={setDeckIndex}
                      cardWidth={252}
                      cardHeight={355}
                      maxVisible={3}
                      keyboardEnabled={viewMode === 'timeline'}
                      onPressFront={(c) => handleCardPress(c)}
                      renderCard={(card, { isFront, itemIndex }) => {
                        const badgeText = isFront ? getRankBadgeLabel(card, itemIndex) : null;
                        return (
                          <View
                            style={[
                              styles.deckCardLayer1,
                              {
                                backgroundColor: isDark ? '#11131B' : '#FFFFFF',
                                borderColor: isFront
                                  ? isDark
                                    ? 'rgba(255, 255, 255, 0.55)'
                                    : colors.gold
                                  : isDark
                                  ? 'rgba(255, 255, 255, 0.24)'
                                  : colors.border,
                                shadowColor: isDark ? '#38BDF8' : colors.gold,
                              },
                            ]}
                          >
                            <Image
                              source={card.previewImage || require('../../../assets/cards/album/card_01.png')}
                              style={StyleSheet.absoluteFill}
                              contentFit="cover"
                            />
                            <View
                              style={[
                                styles.holoRainbowSheenNative,
                                { borderColor: isDark ? 'rgba(255, 255, 255, 0.48)' : 'rgba(214, 174, 114, 0.65)' },
                              ]}
                              pointerEvents="none"
                            />
                            <View style={styles.deckCardRarityTag}>
                              <Text style={styles.deckCardRarityText}>
                                {card.rarityTag || 'SSR'}
                              </Text>
                            </View>
                            {badgeText ? (
                              <View style={styles.rankBadgePill}>
                                <Text style={styles.rankBadgeText}>{badgeText}</Text>
                              </View>
                            ) : null}
                          </View>
                        );
                      }}
                    />
                  </View>

                  {/* 活跃卡片故事胶囊 */}
                  {activeDeckCard && (
                    <View
                      style={[
                        styles.deckStoryCapsule,
                        {
                          backgroundColor: isDark ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 253, 247, 0.92)',
                          borderColor: isDark ? 'rgba(56, 189, 248, 0.22)' : colors.border,
                        },
                      ]}
                    >
                      <View style={styles.deckStoryHeader}>
                        <Text style={[styles.deckStoryCode, { color: isDark ? colors.holoBlue : colors.gold }]}>
                          {activeDeckCard.cardCode || '#027'}
                        </Text>
                        <Text style={[styles.deckStoryTitle, { color: colors.textPrimary }]}>
                          {activeDeckCard.title}
                        </Text>
                        <View
                          style={[
                            styles.deckStoryDot,
                            { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.4)' : colors.border },
                          ]}
                        />
                        <Text style={[styles.deckStoryDate, { color: colors.textSecondary }]}>
                          {collectedCardIdSet.has(activeDeckCard.id) ? '已珍藏入册' : '待邂逅收集'}
                        </Text>
                      </View>
                      <Text style={[styles.deckStoryQuote, { color: colors.textSecondary }]}>
                        {activeDeckCard.quote || '一张卡，就是一次小小的出发。'}
                      </Text>
                    </View>
                  )}

                  {/* 探探式左右悬浮切卡控制栏 */}
                  <View style={styles.tantanControlRow}>
                    <TouchableOpacity
                      style={[
                        styles.tantanCircleBtn,
                        {
                          backgroundColor: isDark ? 'rgba(15, 23, 42, 0.85)' : 'rgba(255, 253, 247, 0.95)',
                          borderColor: isDark ? 'rgba(56, 189, 248, 0.4)' : colors.border,
                          shadowColor: isDark ? '#38BDF8' : colors.gold,
                        },
                      ]}
                      onPress={handlePrevCard}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.tantanCircleBtnArrow, { color: colors.textPrimary }]}>◀</Text>
                    </TouchableOpacity>

                    <View
                      style={[
                        styles.tantanProgressPill,
                        {
                          backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 253, 247, 0.92)',
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.tantanProgressText, { color: colors.gold }]}>
                        {String((deckIndex % Math.max(1, timelineCards.length)) + 1).padStart(2, '0')}{' '}
                        <Text style={[styles.tantanProgressTextSub, { color: colors.textSecondary }]}>
                          / {String(timelineCards.length).padStart(2, '0')}
                        </Text>
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={[
                        styles.tantanCircleBtn,
                        {
                          backgroundColor: isDark ? 'rgba(15, 23, 42, 0.85)' : 'rgba(255, 253, 247, 0.95)',
                          borderColor: isDark ? 'rgba(56, 189, 248, 0.4)' : colors.border,
                          shadowColor: isDark ? '#38BDF8' : colors.gold,
                        },
                      ]}
                      onPress={handleNextCard}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.tantanCircleBtnArrow, { color: colors.textPrimary }]}>▶</Text>
                    </TouchableOpacity>
                  </View>

                  {/* 查看卡片详情与3D全息翻看 */}
                  {activeDeckCard && (
                    <TouchableOpacity
                      style={styles.deckViewDetailBtn}
                      onPress={() => handleCardPress(activeDeckCard)}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.deckViewDetailText, { color: isDark ? colors.holoBlue : colors.brand }]}>
                        查看 3D 全息鉴赏与拍立得卡背 →
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>
          ) : (
            /* 模式 2：网格图鉴 (视频 06 头图左右滑翻篇 + 视频 03 不压暗速览面板 + 多列图鉴) */
            <View style={styles.gridModeContainer}>
              <SwipeableShowcaseHero
                cards={heroShowcaseCards}
                activeIndex={heroIndex}
                collectedSet={collectedCardIdSet}
                onIndexChange={setHeroIndex}
                onPressPreviewSheet={() => setPreviewSheetOpen(true)}
                onPressOpenCard={(card) => handleCardPress(card)}
              />

              {/* Filter Pills (图4 4个圆角胶囊药丸：全部 / 已收集 / 未收集 / 稀有) */}
              <View style={[styles.filterRow, { position: 'relative' }]}>
                <ElasticIndicator
                  layout={filterLayouts[filter] || null}
                  backgroundColor={isDark ? colors.textPrimary : colors.brand}
                  borderColor={isDark ? colors.textPrimary : colors.brand}
                  borderRadius={18}
                  iridescent
                />
                {[
                  { key: 'ALL', label: `全部 (${totalCount})` },
                  { key: 'COLLECTED', label: `已收集 (${collectedCount})` },
                  { key: 'UNCOLLECTED', label: `未收集 (${uncollectedCount})` },
                  { key: 'RARE', label: `稀有 (${rareCount})` },
                ].map((item) => {
                  const isActive = filter === item.key;
                  return (
                    <TouchableOpacity
                      key={item.key}
                      onLayout={(e) => {
                        const rect = e.nativeEvent.layout;
                        setFilterLayouts((prev) => {
                          const cur = prev[item.key];
                          if (
                            cur &&
                            Math.abs(cur.x - rect.x) < 0.5 &&
                            Math.abs(cur.width - rect.width) < 0.5
                          ) {
                            return prev;
                          }
                          return { ...prev, [item.key]: rect };
                        });
                      }}
                      style={[
                        styles.filterPill,
                        {
                          backgroundColor: isActive
                            ? 'transparent'
                            : isDark
                            ? 'rgba(255, 255, 255, 0.06)'
                            : 'rgba(255, 253, 247, 0.85)',
                          borderColor: isActive ? 'transparent' : colors.border,
                        },
                      ]}
                      onPress={() => {
                        MicroSound.tick();
                        triggerHaptic();
                        setFilter(item.key as FilterType);
                      }}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.filterPillText,
                          { color: colors.textSecondary },
                          isActive && {
                            color: isDark ? '#08090D' : '#FFFFFF',
                            fontWeight: '800',
                          },
                        ]}
                      >
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* 3-Column Card Grid (图4 大卡片 + 彩虹全息边框 + 底部居中编号与标题) */}
              {filteredCards.length === 0 ? (
                <View style={styles.emptyDeckBox}>
                  <Text style={[styles.emptyDeckText, { color: colors.textPrimary }]}>✦ 暂无符合条件的卡片 ✦</Text>
                  <Text style={[styles.emptyDeckSub, { color: colors.textSecondary }]}>切换筛选药丸或前往首页开启今日奇遇卡包吧</Text>
                </View>
              ) : (
                <View style={[styles.gridContainer, { gap: gridGap }]}>
                  {filteredCards.map((card, idx) => {
                    if (!card) return null;
                    const inst = instanceByCardId.get(card.id);
                    const isCollected = collectedCardIdSet.has(card.id);
                    const rankBadge = getRankBadgeLabel(card, idx);
                    const dimmed = hoveredCardId !== null && hoveredCardId !== card.id;

                    return (
                      <HoverSpotlightCard
                        key={card.id || `card-${idx}`}
                        width={cardWidth}
                        height={cardHeight}
                        accentColor={isDark ? '#7CE8FF' : colors.gold}
                        dimmed={dimmed}
                        style={[styles.cardColumnItem, { width: cardWidth }]}
                        onHoverChange={(hovered) => {
                          setHoveredCardId((prev) =>
                            hovered ? card.id : prev === card.id ? null : prev
                          );
                        }}
                        onPress={() => handleCardPress(card)}
                        bottomSlot={
                          <View style={styles.cardBottomMeta}>
                            <Text style={[styles.cardCodeBottomText, { color: colors.textSecondary }]}>
                              {card.cardCode || `#0${idx + 1}`}
                              {!isCollected ? ' · 待解封' : ''}
                            </Text>
                            <Text style={[styles.cardTitleBottomText, { color: colors.textPrimary }]} numberOfLines={1}>
                              {card.title || '神秘奇遇'}
                            </Text>
                          </View>
                        }
                      >
                        {/* Holographic Prismatic Frame */}
                        <View
                          style={[
                            styles.cardBorderFrame,
                            {
                              width: cardWidth,
                              height: cardHeight,
                              backgroundColor: isDark ? '#11131B' : '#FFFFFF',
                              borderColor: isDark ? 'rgba(101, 189, 242, 0.35)' : 'rgba(217, 203, 183, 0.8)',
                            },
                          ]}
                        >
                          {/* Thumbnail Artwork with safe fallback */}
                          <Image
                            source={card.previewImage || require('../../../assets/cards/album/card_01.png')}
                            style={StyleSheet.absoluteFill}
                            contentFit="cover"
                          />

                          {/* 趣味维度排行角标 */}
                          {rankBadge ? (
                            <View
                              style={[
                                styles.gridRankBadge,
                                idx < 3 && styles.gridRankBadgeTop3,
                              ]}
                              pointerEvents="none"
                            >
                              <Text
                                style={[
                                  styles.gridRankBadgeText,
                                  idx < 3 && styles.gridRankBadgeTextTop3,
                                ]}
                                numberOfLines={1}
                              >
                                {rankBadge}
                              </Text>
                            </View>
                          ) : null}

                          {/* 彩虹流光外框光影遮罩（原生/Web 跨端兼容） */}
                          <View
                            style={[
                              styles.holoRainbowSheenNative,
                              { borderColor: isDark ? 'rgba(255, 255, 255, 0.42)' : 'rgba(214, 174, 114, 0.58)' },
                            ]}
                            pointerEvents="none"
                          />
                        </View>
                      </HoverSpotlightCard>
                    );
                  })}
                </View>
              )}
            </View>
          )}
        </View>
      </ScrollView>

      {/* 源自参考视频 03 · 不压暗卡册速览面板：展开期间背后头图依然可左右滑动翻篇 */}
      <ScrimlessSheet
        sheetId="album-collection-preview"
        visible={previewSheetOpen && Boolean(activeHeroCard)}
        onClose={() => setPreviewSheetOpen(false)}
        maxHeightRatio={0.48}
        backgroundColor="rgba(18, 21, 32, 0.96)"
        borderColor="rgba(255, 255, 255, 0.14)"
      >
        {activeHeroCard && (
          <View style={styles.previewSheetBody}>
            <View style={styles.previewHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.previewTitle} numberOfLines={1}>
                  {activeHeroCard.title}
                </Text>
                <Text style={styles.previewSubtitle} numberOfLines={1}>
                  {`${activeHeroCard.cardCode} · ${activeHeroCard.seriesName || '日常奇遇'} · 可继续滑动上方头图`}
                </Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setPreviewSheetOpen(false)}
                style={styles.previewCloseBtn}
              >
                <CloseGlyph size={14} color="#D8DFEC" />
              </TouchableOpacity>
            </View>

            <View style={styles.previewFilmstrip}>
              {previewRelatedCards.map((item, idx) => {
                const isMain = item.id === activeHeroCard.id;
                return (
                  <TouchableOpacity
                    key={`${item.id}-${idx}`}
                    activeOpacity={0.85}
                    onPress={() => {
                      const nextIdx = heroShowcaseCards.findIndex((c) => c.id === item.id);
                      if (nextIdx >= 0) {
                        MicroSound.tick();
                        setHeroIndex(nextIdx);
                      }
                    }}
                    style={[
                      styles.previewThumbCard,
                      isMain && styles.previewThumbCardActive,
                    ]}
                  >
                    <Image
                      source={
                        item.previewImage ||
                        require('../../../assets/cards/album/card_01.png')
                      }
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                    />
                    <View style={styles.previewThumbBadge}>
                      <Text style={styles.previewThumbBadgeText} numberOfLines={1}>
                        {item.title}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() => {
                setPreviewSheetOpen(false);
                handleCardPress(activeHeroCard);
              }}
              style={styles.previewOpenBtn}
            >
              <Text style={styles.previewOpenBtnText}>
                打开完整 2.5D 全息鉴赏与卡背手账
              </Text>
              <ArrowRightGlyph size={16} color="#0D1017" />
            </TouchableOpacity>
          </View>
        )}
      </ScrimlessSheet>

      {/* Web enhancement styles */}
      {Platform.OS === 'web' && (
        <style>{`
          .holo-rainbow-sheen {
            position: absolute;
            inset: 0;
            border-radius: 13px;
            pointer-events: none;
            box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, 0.42),
                        0 0 12px rgba(103, 232, 249, 0.28);
          }
        `}</style>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    alignItems: 'center',
    paddingHorizontal: PADDING,
  },
  mainWrapper: {
    width: '100%',
  },

  /* Header (图4 纯粹现代深空排版) */
  headerBar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 16,
    marginTop: 6,
    paddingHorizontal: 4,
  },
  headerTitleGroup: {
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  albumMainTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: '#FAF7F2',
    letterSpacing: 0.8,
  },
  albumSubtitle: {
    fontSize: 13,
    fontWeight: '500',
    color: '#94A3B8',
    marginTop: 4,
    letterSpacing: 0.3,
  },
  headerRightSparkle: {
    paddingTop: 6,
  },
  bigSparkleIcon: {
    fontSize: 24,
    color: '#FAF7F2',
    textShadowColor: 'rgba(255, 255, 255, 0.75)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },

  /* Showcase Banner (图4 3D 玻璃钟罩展台) */
  showcaseBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(10, 19, 36, 0.82)',
    borderWidth: 1.2,
    borderColor: 'rgba(56, 189, 248, 0.22)',
    borderRadius: 22,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 18,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
    elevation: 8,
  },
  showcaseLeft: {
    width: 145,
    height: 180,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clocheJarImage: {
    width: '100%',
    height: '100%',
  },
  showcaseRight: {
    flex: 1,
    paddingLeft: 10,
    paddingRight: 6,
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  showcaseTopTag: {
    fontSize: 13,
    fontWeight: '600',
    color: '#CBD5E1',
    letterSpacing: 0.5,
  },
  showcaseCardTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#FAF7F2',
    letterSpacing: 0.6,
    marginTop: 4,
    marginBottom: 6,
  },
  showcasePillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  pillGold: {
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  pillGoldText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#FCD34D',
    letterSpacing: 0.3,
  },
  pillDark: {
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    borderWidth: 1,
    borderColor: '#64748B',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  pillDarkText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#E2E8F0',
    letterSpacing: 0.3,
  },
  showcaseQuoteText: {
    fontSize: 11.5,
    color: '#94A3B8',
    lineHeight: 17,
    letterSpacing: 0.2,
    marginBottom: 10,
  },
  showcaseActionBtn: {
    backgroundColor: 'rgba(14, 165, 233, 0.12)',
    borderWidth: 1.2,
    borderColor: '#38BDF8',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 5.5,
  },
  showcaseActionBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#38BDF8',
    letterSpacing: 0.5,
  },

  /* Filter Row (图4 药丸按钮) */
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  filterPill: {
    flex: 1,
    paddingVertical: 7.5,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPillActive: {
    backgroundColor: '#F1ECE1',
    borderColor: '#F1ECE1',
  },
  filterPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#94A3B8',
  },
  filterPillTextActive: {
    color: '#18181B',
    fontWeight: '800',
  },

  /* 3-Column Grid */
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
    justifyContent: 'flex-start',
  },
  cardColumnItem: {
    marginBottom: 16,
    alignItems: 'center',
  },
  cardBorderFrame: {
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.45)',
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    position: 'relative',
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  cardBottomMeta: {
    alignItems: 'center',
    marginTop: 6,
    width: '100%',
  },
  cardCodeBottomText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#94A3B8',
    letterSpacing: 0.5,
  },
  cardTitleBottomText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FAF7F2',
    marginTop: 2,
    letterSpacing: 0.3,
    textAlign: 'center',
  },

  /* View Mode Switcher */
  modeSwitchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 22,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    marginBottom: 16,
  },
  modeSwitchBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeSwitchBtnActive: {
    backgroundColor: '#38BDF8',
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.45,
    shadowRadius: 6,
  },
  modeSwitchText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  modeSwitchTextActive: {
    color: '#060C17',
  },

  /* Timeline Mode Containers */
  timelineContainer: {
    width: '100%',
  },
  gridModeContainer: {
    width: '100%',
  },
  dimensionSection: {
    width: '100%',
  },
  dimensionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginBottom: 8,
  },
  dimensionTitle: {
    color: '#E2E8F0',
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  dimensionBadge: {
    color: '#38BDF8',
    fontSize: 10.5,
    fontWeight: '600',
  },
  dimensionPillsScroll: {
    gap: 8,
    paddingHorizontal: 2,
    paddingVertical: 2,
  },
  dimensionPill: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
  },
  dimensionPillActive: {
    backgroundColor: 'rgba(56, 189, 248, 0.18)',
    borderColor: '#38BDF8',
  },
  dimensionPillText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },
  dimensionPillTextActive: {
    color: '#38BDF8',
    fontWeight: '700',
  },

  /* 3D Stacked Deck */
  deckSection: {
    alignItems: 'center',
    marginTop: 6,
    width: '100%',
  },
  stackedDeckWrapper: {
    width: '100%',
    height: 405,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginVertical: 4,
  },
  deckCardLayer1: {
    width: 252,
    height: 355,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.55)',
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    zIndex: 10,
    position: 'relative',
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
    elevation: 8,
  },
  deckCardRarityTag: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    borderWidth: 1,
    borderColor: '#FDE047',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    zIndex: 15,
  },
  deckCardRarityText: {
    color: '#FDE047',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },

  /* Story Capsule */
  deckStoryCapsule: {
    width: '94%',
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.22)',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginTop: 12,
    alignItems: 'center',
  },
  deckStoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  deckStoryCode: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  deckStoryTitle: {
    color: '#FAF7F2',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  deckStoryDot: {
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
  },
  deckStoryDate: {
    color: '#94A3B8',
    fontSize: 11.5,
    fontWeight: '600',
  },
  deckStoryQuote: {
    color: '#CBD5E1',
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
    letterSpacing: 0.3,
  },

  /* Tantan Control Row */
  tantanControlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 22,
    marginTop: 18,
    marginBottom: 10,
  },
  tantanCircleBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderWidth: 1.5,
    borderColor: 'rgba(56, 189, 248, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 4,
  },
  tantanCircleBtnArrow: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FAF7F2',
  },
  tantanProgressPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  tantanProgressText: {
    color: '#FDE047',
    fontSize: 15,
    fontWeight: '800',
  },
  tantanProgressTextSub: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },

  deckViewDetailBtn: {
    marginTop: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  deckViewDetailText: {
    color: '#38BDF8',
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: 0.5,
  },

  emptyDeckBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 70,
  },
  emptyDeckText: {
    color: '#E2E8F0',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  emptyDeckSub: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 6,
  },
  holoRainbowSheenNative: {
    ...StyleSheet.absoluteFill,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.42)',
  },
  rankBadgePill: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: 'rgba(8, 12, 24, 0.86)',
    borderWidth: 1,
    borderColor: '#FDE047',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    zIndex: 15,
  },
  rankBadgeText: {
    color: '#FDE047',
    fontSize: 10.5,
    fontWeight: '800',
  },
  gridRankBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    right: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(8, 12, 24, 0.82)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(103, 232, 249, 0.55)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    zIndex: 10,
  },
  gridRankBadgeTop3: {
    backgroundColor: 'rgba(245, 158, 11, 0.92)',
    borderColor: '#FEF08A',
  },
  gridRankBadgeText: {
    color: '#67E8F9',
    fontSize: 9,
    fontWeight: '800',
  },
  gridRankBadgeTextTop3: {
    color: '#08090D',
  },
  previewSheetBody: {
    paddingBottom: 4,
  },
  previewHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  previewTitle: {
    color: '#F4F6FA',
    fontSize: 18,
    fontWeight: '900',
  },
  previewSubtitle: {
    color: 'rgba(216, 223, 236, 0.62)',
    fontSize: 11.5,
    marginTop: 2,
    fontWeight: '600',
  },
  previewCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewFilmstrip: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  previewThumbCard: {
    flex: 1,
    height: 92,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    backgroundColor: '#11131B',
    justifyContent: 'flex-end',
  },
  previewThumbCardActive: {
    borderColor: '#F6C28B',
    borderWidth: 2,
  },
  previewThumbBadge: {
    backgroundColor: 'rgba(8, 10, 18, 0.68)',
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  previewThumbBadgeText: {
    color: '#F4F6FA',
    fontSize: 10,
    fontWeight: '800',
  },
  previewOpenBtn: {
    height: 46,
    borderRadius: 23,
    backgroundColor: '#F6C28B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  previewOpenBtnText: {
    color: '#0D1017',
    fontSize: 13.5,
    fontWeight: '900',
  },
});
