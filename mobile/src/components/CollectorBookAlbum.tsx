import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import Svg, { Path, Defs, LinearGradient, Stop } from 'react-native-svg';
import type { SeriesProgressSnapshot } from '../services/contracts';
import type { CardDefinition, UserCardInstance } from '../types/card';
import { StaticCardView } from './StaticCardView';
import {
  MINDSTONE_SWIRL_PATH,
  STAR4_CONCAVE_PATH,
} from '../utils/mindstoneVectors';
import { MicroSound } from '../services/MicroSoundService';

interface CollectorBookAlbumProps {
  seriesProgress: SeriesProgressSnapshot[];
  cardMap: Map<string, CardDefinition>;
  collectedByCardId: Map<string, UserCardInstance>;
  activeByCardId: Map<string, UserCardInstance>;
  totalCards: number;
  totalCollected: number;
  onPressCard: (card: CardDefinition) => void;
  onPress3DStamp: (snapshot: SeriesProgressSnapshot) => void;
  onDarkStageChange?: (isDarkStage: boolean) => void;
}

interface FolioPageData {
  folio: string;
  chapter: string;
  versoTitle: string;
  versoNote: string;
  cards: { card: CardDefinition; slotLabel: string }[];
}

const LOCK_PATH =
  'M11.5 7h-.75V5.25a2.75 2.75 0 0 0-5.5 0V7H4.5A1.5 1.5 0 0 0 3 8.5v4A1.5 1.5 0 0 0 4.5 14h7a1.5 1.5 0 0 0 1.5-1.5v-4A1.5 1.5 0 0 0 11.5 7zm-4.75-1.75a1.25 1.25 0 0 1 2.5 0V7h-2.5V5.25z';

const SERIES_SHORT_LABELS: Record<string, string> = {
  'series-01-lanmei': 'S1 蓝莓',
  'series-02-roam': 'S2 云梦',
  'series-03-taste': 'S3 蘑乐',
  'series-04-seasonal': '限定 水滴',
};

const VERSO_NOTES = [
  {
    title: '一页藏下两件微光小事',
    note: '每一张卡都封存着一次真实迈出的小步。悬停卡册可感受轻浮质感，左右轻滑或点击页边翻动厚棉纸页，点开任意卡片即可全屏赏玩。',
  },
  {
    title: '把日常折进棉纸卡槽',
    note: '无需刻意打卡，也不必追赶进度。未启封的银灰云纹卡背安静等待与你相遇，抽到的当日卡牌会泛起暖金光晕提醒启封。',
  },
  {
    title: '集齐六张解锁 3D 手办',
    note: '同一系列全部 6 张卡片留影启封后，即可永久点亮该系列主角的 3D 潮玩毕业手办，在展台中自由 360° 旋转观赏。',
  },
];

/**
 * 1:1 移植素材库「护照」Heavyweight 3D Collector's Folio Album：
 * - 午夜海军蓝压纹布面精装硬壳（四角星徽、全息徽章、薰衣草丝带书签、立体纸叠厚度）
 * - Flighty 风格配重 3D 整书扭转惯性 + 悬停浮起与实时接触投影（Web 60fps 物理引擎）
 * - 每一页横向并排摆放 2 张 MindStone 卡牌（嵌入式模切卡槽），支持 4 大系列 24 张真卡与 3D 毕业手办展台
 */
export function CollectorBookAlbum({
  seriesProgress,
  cardMap,
  collectedByCardId,
  activeByCardId,
  totalCards,
  totalCollected,
  onPressCard,
  onPress3DStamp,
  onDarkStageChange,
}: CollectorBookAlbumProps) {
  const { width: winW, height: winH } = useWindowDimensions();
  const safeW = Math.max(320, winW || 390);
  const safeH = Math.max(600, winH || 844);
  const isWideSpread = Platform.OS === 'web' && safeW >= 880;

  const [activeSeriesIdx, setActiveSeriesIdx] = useState(0);
  // 0 = 精装封面，1..3 = 内页（每页 2 张卡横向并排）
  const [currentPage, setCurrentPage] = useState(0);
  const [shakingCardId, setShakingCardId] = useState<string | null>(null);

  const activeSnap = seriesProgress[activeSeriesIdx] || seriesProgress[0] || null;
  const isSeasonal = activeSnap?.series.editionType === 'seasonal';

  useEffect(() => {
    onDarkStageChange?.(Boolean(isSeasonal));
  }, [isSeasonal, onDarkStageChange]);

  const pages: FolioPageData[] = useMemo(() => {
    if (!activeSnap) return [];
    const cardsInSeries = activeSnap.series.cardIds
      .map((id) => cardMap.get(id))
      .filter(Boolean) as CardDefinition[];

    const result: FolioPageData[] = [];
    for (let p = 0; p < Math.ceil(cardsInSeries.length / 2); p++) {
      const pair = cardsInSeries.slice(p * 2, p * 2 + 2);
      const noteSpec = VERSO_NOTES[p % VERSO_NOTES.length];
      result.push({
        folio: String(p + 1).padStart(2, '0'),
        chapter: `${activeSnap.series.code} · ${activeSnap.series.title}`,
        versoTitle: noteSpec.title,
        versoNote: noteSpec.note,
        cards: pair.map((card, idx) => ({
          card,
          slotLabel: `NO. ${String(p * 2 + idx + 1).padStart(2, '0')}`,
        })),
      });
    }
    return result;
  }, [activeSnap, cardMap]);

  const totalPages = pages.length;

  // 计算精装卡册与内部 2 张横向卡牌尺寸（确保桌面双页与移动端 390px 单页均不拥挤溢出）
  const leafW = isWideSpread
    ? Math.min(440, Math.round(safeW * 0.42))
    : Math.min(346, safeW - 36);
  const leafH = isWideSpread
    ? Math.min(340, Math.round(leafW * 0.78))
    : Math.min(430, Math.max(336, Math.round(safeH * 0.47)));

  const miniCardW = Math.max(
    110,
    Math.min(158, Math.floor((leafW - 64) / 2))
  );
  const miniCardH = Math.round(miniCardW * (328 / 234));

  // =========================================================================
  // Web 端 1:1 复刻素材库护照 60fps Flighty 3D 悬停悬浮 + 翻页配重扭转物理引擎
  // =========================================================================
  const stageDomRef = useRef<any>(null);
  const bookDomRef = useRef<any>(null);
  const shadowDomRef = useRef<any>(null);
  const physRef = useRef({
    isHovered: false,
    targetRx: 4,
    targetRy: -2.5,
    targetRz: 0,
    rx: 4,
    ry: -2.5,
    rz: 0,
    liftY: 0,
    liftZ: 0,
    scale: 1,
    shiftX: 0,
    targetShiftX: 0,
    turnPulseStart: -9999,
    turnPulseDir: 1,
    turnPulseDur: 980,
  });

  const triggerBookImpulse = (dir: number) => {
    physRef.current.turnPulseStart =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    physRef.current.turnPulseDir = dir;
  };

  const goToPage = (target: number) => {
    const clamped = Math.max(0, Math.min(totalPages, target));
    if (clamped === currentPage) return;
    MicroSound.tick();
    triggerBookImpulse(clamped > currentPage ? 1 : -1);
    setCurrentPage(clamped);
  };

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    physRef.current.targetShiftX = isWideSpread && currentPage > 0 ? leafW * 0.5 : 0;
  }, [currentPage, isWideSpread, leafW]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let rafId = 0;

    const tick = (now: number) => {
      const p = physRef.current;
      let swivelZ = 0;
      let swivelX = 0;
      let swivelY = 0;
      let swivelLift = 0;

      const dt = now - p.turnPulseStart;
      if (dt >= 0 && dt < p.turnPulseDur) {
        const t = dt / p.turnPulseDur;
        const wave = Math.sin(Math.PI * Math.pow(t, 0.82));
        const d = p.turnPulseDir;
        swivelZ += -13.5 * d * wave;
        swivelX += 13.5 * wave;
        swivelY += -9.5 * d * wave;
        swivelLift += 28 * wave;
      }

      const floatY = p.isHovered ? -10 : 0;
      const floatZ = (p.isHovered ? 24 : 0) + swivelLift;
      const floatScale = p.isHovered ? 1.02 : 1.0;

      p.rx += (p.targetRx + swivelX - p.rx) * 0.11;
      p.ry += (p.targetRy + swivelY - p.ry) * 0.11;
      p.rz += (p.targetRz + swivelZ - p.rz) * 0.1;
      p.liftY += (floatY - p.liftY) * 0.11;
      p.liftZ += (floatZ - p.liftZ) * 0.11;
      p.scale += (floatScale - p.scale) * 0.1;
      p.shiftX += (p.targetShiftX - p.shiftX) * 0.095;

      const bookEl = bookDomRef.current as HTMLElement | null;
      const shadowEl = shadowDomRef.current as HTMLElement | null;
      if (bookEl) {
        bookEl.style.transform = `translateX(${p.shiftX.toFixed(
          2
        )}px) translateY(${p.liftY.toFixed(2)}px) translateZ(${p.liftZ.toFixed(
          2
        )}px) scale(${p.scale.toFixed(4)}) rotateZ(${p.rz.toFixed(
          2
        )}deg) rotateX(${p.rx.toFixed(2)}deg) rotateY(${p.ry.toFixed(2)}deg)`;
      }
      if (shadowEl) {
        const elev = Math.max(0, (p.liftZ - p.liftY) / 42);
        const shX = -p.ry * 1.4;
        const shY = 22 + elev * 20 + p.rx * 0.8;
        const shScale = 0.98 + elev * 0.05;
        const shOpacity = Math.max(0.18, 0.36 - elev * 0.11);
        shadowEl.style.opacity = shOpacity.toFixed(3);
        shadowEl.style.transform = `translateX(${(p.shiftX * 0.5 + shX).toFixed(
          2
        )}px) translateY(${shY.toFixed(2)}px) scale(${shScale.toFixed(4)})`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    const stageEl = stageDomRef.current as HTMLElement | null;
    const onMove = (e: PointerEvent) => {
      if (!stageEl) return;
      const rect = stageEl.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
      const overBook = Boolean((e.target as HTMLElement | null)?.closest?.('[data-collector-book]'));
      physRef.current.isHovered = overBook;
      if (overBook) {
        const maxY = currentPage === 0 ? 10 : 6.5;
        const maxX = currentPage === 0 ? 8.5 : 5.5;
        physRef.current.targetRy = nx * maxY;
        physRef.current.targetRx = 4 - ny * maxX;
        physRef.current.targetRz = nx * 1.4;
      } else {
        physRef.current.targetRx = 4;
        physRef.current.targetRy = currentPage === 0 ? -2.5 : 0;
        physRef.current.targetRz = 0;
      }
    };
    const onLeave = () => {
      physRef.current.isHovered = false;
      physRef.current.targetRx = 4;
      physRef.current.targetRy = currentPage === 0 ? -2.5 : 0;
      physRef.current.targetRz = 0;
    };

    stageEl?.addEventListener('pointermove', onMove);
    stageEl?.addEventListener('pointerleave', onLeave);

    return () => {
      cancelAnimationFrame(rafId);
      stageEl?.removeEventListener('pointermove', onMove);
      stageEl?.removeEventListener('pointerleave', onLeave);
    };
  }, [currentPage]);

  // 滑动手势翻页（兼容移动端触屏左滑/右滑）
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const handleBookSwipeStart = (x: number, y: number) => {
    swipeStartRef.current = { x, y };
  };

  const handleBookSwipeEnd = (x: number, y: number) => {
    if (!swipeStartRef.current) return;
    const dx = x - swipeStartRef.current.x;
    const dy = y - swipeStartRef.current.y;
    swipeStartRef.current = null;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0 && currentPage < totalPages) goToPage(currentPage + 1);
      else if (dx > 0 && currentPage > 0) goToPage(currentPage - 1);
    }
  };

  const handleCardPress = (card: CardDefinition) => {
    const isOwned = collectedByCardId.has(card.id) || activeByCardId.has(card.id);
    if (!isOwned) {
      MicroSound.tick();
      setShakingCardId(card.id);
      setTimeout(() => setShakingCardId(null), 420);
      // 依然允许轻触查看神秘占位卡详情
      onPressCard(card);
      return;
    }
    MicroSound.tick();
    onPressCard(card);
  };

  const renderCardPocket = (card: CardDefinition, slotLabel: string) => {
    const collectedInst = collectedByCardId.get(card.id);
    const activeInst = activeByCardId.get(card.id);
    const isCollected = Boolean(collectedInst);
    const isReady = !isCollected && Boolean(activeInst);
    const isShaking = shakingCardId === card.id;

    return (
      <View key={card.id} style={styles.cardPocket}>
        <View
          style={[
            styles.pocketMount,
            isSeasonal && styles.pocketMountDark,
            isReady && styles.pocketMountReady,
            isShaking && { transform: [{ translateX: -3 }] },
          ]}
        >
          {/* 模切对角切口装饰 */}
          <View style={styles.pocketCornerTL} pointerEvents="none" />
          <View style={styles.pocketCornerBR} pointerEvents="none" />

          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => handleCardPress(card)}
            style={styles.cardBtn}
            accessibilityLabel={
              isCollected
                ? `已收藏卡牌 ${card.title}`
                : isReady
                ? `待启封卡牌 ${card.title}`
                : `未解锁卡位 ${slotLabel}`
            }
          >
            <StaticCardView
              card={card}
              width={miniCardW}
              height={miniCardH}
              compact={miniCardW < 158}
              isMysteryPlaceholder={!isCollected}
              isSealed={false}
            />
          </TouchableOpacity>
        </View>

        <View style={styles.pocketCaption}>
          <Text
            style={[
              styles.pocketSlotNo,
              isSeasonal && { color: 'rgba(210, 218, 245, 0.72)' },
            ]}
          >
            {slotLabel}
          </Text>
          <View
            style={[
              styles.lockCircle,
              isCollected
                ? styles.lockCircleUnlocked
                : isReady
                ? styles.lockCircleReady
                : isSeasonal
                ? styles.lockCircleDark
                : null,
            ]}
          >
            <Svg width={10} height={10} viewBox="0 0 16 16">
              {isCollected || isReady ? (
                <Path
                  d={STAR4_CONCAVE_PATH}
                  fill={isCollected ? '#FFFFFF' : '#6A4700'}
                />
              ) : (
                <Path
                  d={LOCK_PATH}
                  fill={isSeasonal ? '#9AA6C4' : '#7D889D'}
                />
              )}
            </Svg>
          </View>
        </View>
      </View>
    );
  };

  const renderCoverFront = () => (
    <TouchableOpacity
      activeOpacity={0.96}
      onPress={() => goToPage(1)}
      style={styles.coverFront}
      accessibilityRole="button"
      accessibilityLabel="翻开精装收集卡册"
    >
      {/* 细微布面压纹线框 + 四角星芒 */}
      <View style={styles.coverEmbossedFrame} pointerEvents="none" />
      <View style={[styles.cornerStar, styles.cornerStarTL]} pointerEvents="none">
        <Svg width={10} height={10} viewBox="0 0 16 16">
          <Path d={STAR4_CONCAVE_PATH} fill="rgba(218,204,242,0.55)" />
        </Svg>
      </View>
      <View style={[styles.cornerStar, styles.cornerStarTR]} pointerEvents="none">
        <Svg width={10} height={10} viewBox="0 0 16 16">
          <Path d={STAR4_CONCAVE_PATH} fill="rgba(218,204,242,0.55)" />
        </Svg>
      </View>
      <View style={[styles.cornerStar, styles.cornerStarBL]} pointerEvents="none">
        <Svg width={10} height={10} viewBox="0 0 16 16">
          <Path d={STAR4_CONCAVE_PATH} fill="rgba(218,204,242,0.55)" />
        </Svg>
      </View>
      <View style={[styles.cornerStar, styles.cornerStarBR]} pointerEvents="none">
        <Svg width={10} height={10} viewBox="0 0 16 16">
          <Path d={STAR4_CONCAVE_PATH} fill="rgba(218,204,242,0.55)" />
        </Svg>
      </View>

      {/* 暗纹云涡 */}
      <View style={styles.coverSwirlOverlay} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 220 314" preserveAspectRatio="xMidYMid slice">
          <Path
            d={MINDSTONE_SWIRL_PATH}
            fill="rgba(165, 180, 232, 0.075)"
            fillRule="evenodd"
          />
        </Svg>
      </View>

      <Text style={styles.coverTopKicker}>LIFE PACK · PRIVATE ARCHIVE</Text>

      <View style={styles.coverCenterCrest}>
        <View style={styles.coverSealRing}>
          <Svg width={54} height={54} viewBox="0 0 16 16">
            <Defs>
              <LinearGradient id="coverCrestGrad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor="#F7F2FF" />
                <Stop offset="34%" stopColor="#C8B8F8" />
                <Stop offset="68%" stopColor="#EEB5E2" />
                <Stop offset="100%" stopColor="#E7D9B4" />
              </LinearGradient>
            </Defs>
            <Path d={STAR4_CONCAVE_PATH} fill="url(#coverCrestGrad)" />
          </Svg>
        </View>
        <Text style={styles.coverMainTitle}>LIFE PACK</Text>
        {activeSnap && (
          <Text style={styles.coverSeriesSub}>
            {`${activeSnap.series.code} · ${activeSnap.series.title} (${activeSnap.collectedCount}/${activeSnap.totalCount})`}
          </Text>
        )}
      </View>

      <View style={styles.coverBottomBar}>
        <Text style={styles.coverEdition}>COLLECTOR&apos;S FOLIO · VOL. I</Text>
        <View style={styles.coverOpenHintPill}>
          <Text style={styles.coverOpenHintText}>轻触或左滑翻开卡册 →</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderPageFront = (page: FolioPageData) => (
    <View
      style={[
        styles.pageFront,
        isSeasonal && styles.pageFrontDark,
      ]}
    >
      <View
        style={[
          styles.pageHeaderMeta,
          isSeasonal && { borderBottomColor: 'rgba(180, 194, 235, 0.16)' },
        ]}
      >
        <Text
          style={[
            styles.pageChapterTitle,
            isSeasonal && { color: '#C6D0EA' },
          ]}
          numberOfLines={1}
        >
          {page.chapter}
        </Text>
        <Text
          style={[
            styles.pageFolioNum,
            isSeasonal && { color: '#8E9CC0' },
          ]}
        >
          {`PAGE ${page.folio} / 0${totalPages}`}
        </Text>
      </View>

      {/* 每页横向并排 2 张 MindStone 卡牌 */}
      <View style={styles.pageCardsPair}>
        {page.cards.map((slot) => renderCardPocket(slot.card, slot.slotLabel))}
      </View>

      <View style={styles.pageBottomFoot}>
        <Text
          style={[
            styles.pageFootHint,
            isSeasonal && { color: 'rgba(196,208,240,0.62)' },
          ]}
        >
          点任意卡位全屏赏玩 · 左右滑动翻页
        </Text>
      </View>
    </View>
  );

  const renderPageVerso = (title: string, note: string, folioTag: string, isInsideCover?: boolean) => {
    if (isInsideCover) {
      return (
        <View style={styles.insideCoverVerso}>
          <View style={styles.insideCoverFrame}>
            <Text style={styles.insideKicker}>EX LIBRIS · LIFE PACK ARCHIVE</Text>
            <Text style={styles.insideQuote}>
              “把做过的每一件微小而真诚的事，装订进只属于自己的纯棉收藏卡册。”
            </Text>
            <View style={styles.insideMeta}>
              <Text style={styles.insideMetaText}>EDITION 2026</Text>
              <Text style={styles.insideMetaText}>{`${totalCards} ARCHIVAL SLEEVES`}</Text>
            </View>
          </View>
        </View>
      );
    }

    return (
      <View style={[styles.pageVerso, isSeasonal && styles.pageVersoDark]}>
        <Text style={[styles.versoBadge, isSeasonal && { color: '#9BA8CC' }]}>
          {activeSnap?.series.code || 'FOLIO'}
        </Text>
        <View style={{ gap: 10 }}>
          <Text style={[styles.versoHeading, isSeasonal && { color: '#F0F4FF' }]}>
            {title}
          </Text>
          <Text style={[styles.versoNote, isSeasonal && { color: '#B4C0DC' }]}>
            {note}
          </Text>
        </View>
        <View
          style={[
            styles.versoStamp,
            isSeasonal && { borderTopColor: 'rgba(180, 194, 235, 0.16)' },
          ]}
        >
          <Text style={[styles.versoStampText, isSeasonal && { color: '#8E9CC0' }]}>
            LIFE PACK ARCHIVAL EDITION
          </Text>
          <Text style={[styles.versoStampText, isSeasonal && { color: '#8E9CC0' }]}>
            {folioTag}
          </Text>
        </View>
      </View>
    );
  };

  // =========================================================================
  // 渲染：顶部标头 + 系列切换条 + 3D 精装卡册 + 底部页码玻璃条
  // =========================================================================
  const rightStackW = Math.max(6, 4 + Math.max(1, totalPages + 1 - currentPage) * 3);
  const leftStackW = currentPage >= 2 ? 4 + (currentPage - 1) * 3 : 0;

  const WebDiv = 'div' as any;

  return (
    <View
      style={[
        styles.viewport,
        Platform.OS === 'web'
          ? ({
              backgroundImage: isSeasonal
                ? 'radial-gradient(circle at 50% 42%, #232A42 0%, #151A2C 58%, #0C101C 100%)'
                : 'radial-gradient(circle at 50% 42%, #DDE3ED 0%, #CFD6E0 58%, #C2CBD8 100%)',
            } as any)
          : { backgroundColor: isSeasonal ? '#151A2C' : '#CFD6E0' },
      ]}
    >
      {/* 1. 顶部极简归档栏 */}
      <View style={styles.topbar}>
        <View style={styles.topbarBrand}>
          <Svg width={15} height={15} viewBox="0 0 16 16">
            <Path
              d={STAR4_CONCAVE_PATH}
              fill={isSeasonal ? '#C9D2F2' : '#555F73'}
            />
          </Svg>
          <Text
            style={[
              styles.topbarLabel,
              isSeasonal && { color: '#DDE4FA' },
            ]}
          >
            LIFE PACK ARCHIVE
          </Text>
        </View>
        <View
          style={[
            styles.topbarCounter,
            isSeasonal && styles.topbarCounterDark,
          ]}
        >
          <Text
            style={[
              styles.topbarCounterText,
              isSeasonal && { color: '#D4DCF6' },
            ]}
          >
            {`${totalCollected} / ${totalCards} COLLECTED`}
          </Text>
        </View>
      </View>

      {/* 2. 四大系列切换 + 3D 毕业手办奖杯入口 */}
      <View style={styles.seriesBarWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.seriesBar}
        >
          {seriesProgress.map((snap, idx) => {
            const active = idx === activeSeriesIdx;
            const shortLabel =
              SERIES_SHORT_LABELS[snap.series.id] || snap.series.title;
            return (
              <TouchableOpacity
                key={snap.series.id}
                activeOpacity={0.82}
                onPress={() => {
                  MicroSound.tick();
                  setActiveSeriesIdx(idx);
                  if (currentPage > totalPages) setCurrentPage(1);
                }}
                style={[
                  styles.seriesChip,
                  isSeasonal && styles.seriesChipDark,
                  active && styles.seriesChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.seriesChipText,
                    isSeasonal && { color: '#B8C4E2' },
                    active && styles.seriesChipTextActive,
                  ]}
                >
                  {`${shortLabel} ${snap.collectedCount}/${snap.totalCount}`}
                </Text>
              </TouchableOpacity>
            );
          })}

          {activeSnap && (
            <TouchableOpacity
              activeOpacity={0.84}
              onPress={() => {
                MicroSound.tick();
                onPress3DStamp(activeSnap);
              }}
              style={[
                styles.trophyChip,
                activeSnap.isUnlocked3D && styles.trophyChipUnlocked,
              ]}
            >
              <Text
                style={[
                  styles.trophyChipText,
                  activeSnap.isUnlocked3D && { color: '#452A00' },
                ]}
              >
                {activeSnap.isUnlocked3D ? '✦ 3D 手办已解锁' : '3D 毕业手办'}
              </Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </View>

      {/* 3. 3D 精装实体卡册核心舞台 */}
      {Platform.OS === 'web' ? (
        <WebDiv
          ref={stageDomRef}
          onTouchStart={(e: any) => {
            const t = e.touches?.[0];
            if (t) handleBookSwipeStart(t.clientX, t.clientY);
          }}
          onTouchEnd={(e: any) => {
            const t = e.changedTouches?.[0];
            if (t) handleBookSwipeEnd(t.clientX, t.clientY);
          }}
          style={{
            position: 'relative',
            flex: 1,
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            perspective: '1850px',
            perspectiveOrigin: '50% 48%',
            userSelect: 'none',
          }}
        >
          {/* 动态接触地面投影 */}
          <WebDiv
            ref={shadowDomRef}
            style={{
              position: 'absolute',
              width: `${isWideSpread && currentPage > 0 ? leafW * 1.95 : leafW}px`,
              height: `${leafH}px`,
              borderRadius: '20px',
              background:
                'radial-gradient(ellipse at center, rgba(22, 30, 52, 0.42) 0%, rgba(22, 30, 52, 0.18) 56%, rgba(22, 30, 52, 0) 80%)',
              filter: 'blur(34px)',
              pointerEvents: 'none',
              transition: 'width 460ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          />

          {/* 3D 配重精装书本体 */}
          <WebDiv
            ref={bookDomRef}
            data-collector-book="true"
            style={{
              position: 'relative',
              width: `${leafW}px`,
              height: `${leafH}px`,
              transformStyle: 'preserve-3d',
              willChange: 'transform',
            }}
          >
            {/* 右侧厚纸叠 */}
            <WebDiv
              style={{
                position: 'absolute',
                top: '5px',
                bottom: '5px',
                right: `${-rightStackW}px`,
                width: `${rightStackW}px`,
                borderRadius: '0 10px 10px 0',
                background:
                  'repeating-linear-gradient(90deg, #f3f5f9 0 1.6px, #d3dbe6 1.6px 2.7px)',
                boxShadow:
                  'inset -2px 0 5px rgba(32,42,68,0.16), 4px 10px 22px rgba(28,38,62,0.22)',
                transform: 'translateZ(-8px)',
                transition: 'width 0.5s ease, right 0.5s ease',
                pointerEvents: 'none',
              }}
            />

            {/* 左侧厚纸叠（桌面双页展开且翻过第1页后显现） */}
            {isWideSpread && leftStackW > 0 && (
              <WebDiv
                style={{
                  position: 'absolute',
                  top: '5px',
                  bottom: '5px',
                  left: `calc(-100% - ${leftStackW}px)`,
                  width: `${leftStackW}px`,
                  borderRadius: '10px 0 0 10px',
                  background:
                    'repeating-linear-gradient(90deg, #d3dbe6 0 1.2px, #eff2f7 1.2px 2.7px)',
                  boxShadow:
                    'inset 2px 0 5px rgba(32,42,68,0.16), -4px 10px 22px rgba(28,38,62,0.2)',
                  transform: 'translateZ(-8px)',
                  pointerEvents: 'none',
                }}
              />
            )}

            {/* 底部厚书边 */}
            <WebDiv
              style={{
                position: 'absolute',
                left: '2px',
                right: '-4px',
                bottom: '-9px',
                height: '11px',
                borderRadius: '0 0 11px 6px',
                background:
                  'linear-gradient(90deg, #1b2135 0 14px, transparent 14px), repeating-linear-gradient(180deg, #f3f5f9 0 1.6px, #cfd8e4 1.6px 2.8px)',
                boxShadow: '0 8px 16px rgba(26, 36, 58, 0.24)',
                transform: 'translateZ(-12px)',
                pointerEvents: 'none',
              }}
            />

            {/* 缝线书脊 */}
            <WebDiv
              style={{
                position: 'absolute',
                top: '-1px',
                bottom: '-1px',
                left: '-8px',
                width: '16px',
                borderRadius: '8px 3px 3px 8px',
                background:
                  'linear-gradient(90deg, #14192b 0%, #2b3450 38%, #1e253b 70%, #101524 100%)',
                boxShadow: '-4px 8px 16px rgba(18, 24, 44, 0.32)',
                transform: 'translateZ(-3px)',
                pointerEvents: 'none',
              }}
            />

            {/* 薰衣草紫丝带书签 */}
            <WebDiv
              style={{
                position: 'absolute',
                left: '30px',
                bottom: '-30px',
                width: '15px',
                height: '32px',
                background:
                  'linear-gradient(180deg, #7464a8 0%, #9b88d6 75%, #8472be 100%)',
                clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%)',
                boxShadow: '0 6px 12px rgba(40, 32, 74, 0.28)',
                transform: 'translateZ(-14px)',
                pointerEvents: 'none',
              }}
            />

            {/* 精装硬壳底板 */}
            <WebDiv
              style={{
                position: 'absolute',
                inset: '-4px -5px -4px -2px',
                borderRadius: '4px 16px 16px 4px',
                background: 'linear-gradient(150deg, #21283e 0%, #161b2d 100%)',
                boxShadow: '0 20px 42px -12px rgba(22, 30, 52, 0.42)',
                transform: 'translateZ(-14px)',
                pointerEvents: 'none',
              }}
            />

            {/* 物理双面 3D 书页：Leaf 0（封面）+ Leaves 1..3（每页横向 2 张卡） */}
            {[0, ...pages.map((_, idx) => idx + 1)].map((leafIdx) => {
              const turned = leafIdx < currentPage;
              const angle = turned ? -180 : 0;
              const zOffset = turned
                ? -10 + leafIdx * 1.6
                : (totalPages + 1 - leafIdx) * 1.6;
              const isActiveRight = leafIdx === currentPage;
              const isActiveLeft = leafIdx === currentPage - 1;
              // 窄屏移动端翻过左侧后优雅隐退，防止越界裁切
              const hideTurnedOnMobile = !isWideSpread && turned;

              const pageData = leafIdx > 0 ? pages[leafIdx - 1] : null;
              const nextPageData = leafIdx > 0 ? pages[leafIdx] : null;

              return (
                <WebDiv
                  key={`leaf-${activeSnap?.series.id || 's'}-${leafIdx}`}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    transformStyle: 'preserve-3d',
                    transformOrigin: 'left center',
                    transform: `translateZ(${zOffset}px) rotateY(${angle}deg)`,
                    zIndex: turned ? 10 + leafIdx : 30 - leafIdx,
                    opacity: hideTurnedOnMobile ? 0 : 1,
                    pointerEvents:
                      isActiveRight || (isWideSpread && isActiveLeft)
                        ? 'auto'
                        : 'none',
                    transition:
                      'transform 0.92s cubic-bezier(0.38, 0.08, 0.22, 1), opacity 0.42s ease',
                  }}
                >
                  {/* 正面 Front */}
                  <WebDiv
                    style={{
                      position: 'absolute',
                      inset: 0,
                      display: 'flex',
                      flexDirection: 'column',
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                      borderRadius: leafIdx === 0 ? '4px 16px 16px 4px' : '3px 14px 14px 3px',
                      overflow: 'hidden',
                      transform: 'translateZ(0.8px)',
                    }}
                  >
                    {leafIdx === 0
                      ? renderCoverFront()
                      : pageData
                      ? renderPageFront(pageData)
                      : null}
                  </WebDiv>

                  {/* 背面 Verso */}
                  <WebDiv
                    onClick={() => {
                      if (isWideSpread && isActiveLeft) {
                        goToPage(currentPage - 1);
                      }
                    }}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      display: 'flex',
                      flexDirection: 'column',
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                      borderRadius: leafIdx === 0 ? '16px 4px 4px 16px' : '14px 3px 3px 14px',
                      overflow: 'hidden',
                      transform: 'rotateY(180deg) translateZ(0.8px)',
                      cursor: isWideSpread && isActiveLeft ? 'pointer' : 'default',
                    }}
                  >
                    {leafIdx === 0
                      ? renderPageVerso('', '', '', true)
                      : pageData
                      ? renderPageVerso(
                          nextPageData?.versoTitle || pageData.versoTitle,
                          nextPageData?.versoNote || pageData.versoNote,
                          `FOLIO ${pageData.folio}v`,
                          false
                        )
                      : null}
                  </WebDiv>
                </WebDiv>
              );
            })}
          </WebDiv>
        </WebDiv>
      ) : (
        /* Native 端精装卡册舞台（支持左右翻页与同样双卡模切卡槽） */
        <View style={styles.nativeStage}>
          <View
            style={[
              styles.nativeBookShell,
              { width: leafW, height: leafH },
            ]}
          >
            <View style={styles.nativeRibbon} pointerEvents="none" />
            <View style={styles.nativeSpine} pointerEvents="none" />
            <View style={styles.nativeLeafWrap}>
              {currentPage === 0
                ? renderCoverFront()
                : pages[currentPage - 1]
                ? renderPageFront(pages[currentPage - 1])
                : null}
            </View>
          </View>
        </View>
      )}

      {/* 4. 底部玻璃页码导航条（Cover | 01 | 02 | 03） */}
      <View
        style={[
          styles.albumNav,
          isSeasonal && styles.albumNavDark,
        ]}
      >
        <TouchableOpacity
          style={[
            styles.navArrowBtn,
            currentPage === 0 && { opacity: 0.3 },
          ]}
          disabled={currentPage === 0}
          onPress={() => goToPage(currentPage - 1)}
          accessibilityLabel="上一页"
        >
          <Text
            style={[
              styles.navArrowText,
              isSeasonal && { color: '#DCE3F8' },
            ]}
          >
            ‹
          </Text>
        </TouchableOpacity>

        <View style={styles.navPills}>
          <TouchableOpacity
            onPress={() => goToPage(0)}
            style={[
              styles.navPill,
              currentPage === 0 && styles.navPillActive,
            ]}
          >
            <Text
              style={[
                styles.navPillText,
                isSeasonal && { color: '#B4C0DE' },
                currentPage === 0 && styles.navPillTextActive,
              ]}
            >
              封面
            </Text>
          </TouchableOpacity>

          {pages.map((p, idx) => {
            const pageNum = idx + 1;
            const active = currentPage === pageNum;
            return (
              <TouchableOpacity
                key={p.folio}
                onPress={() => goToPage(pageNum)}
                style={[
                  styles.navPill,
                  active && styles.navPillActive,
                ]}
              >
                <Text
                  style={[
                    styles.navPillText,
                    isSeasonal && { color: '#B4C0DE' },
                    active && styles.navPillTextActive,
                  ]}
                >
                  {p.folio}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity
          style={[
            styles.navArrowBtn,
            currentPage === totalPages && { opacity: 0.3 },
          ]}
          disabled={currentPage === totalPages}
          onPress={() => goToPage(currentPage + 1)}
          accessibilityLabel="下一页"
        >
          <Text
            style={[
              styles.navArrowText,
              isSeasonal && { color: '#DCE3F8' },
            ]}
          >
            ›
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  viewport: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 14,
  },
  topbar: {
    width: '100%',
    maxWidth: 960,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 20,
  },
  topbarBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topbarLabel: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 12.5,
    fontWeight: '600',
    letterSpacing: 2.1,
    color: '#555F73',
  },
  topbarCounter: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.52)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.68)',
  },
  topbarCounterDark: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderColor: 'rgba(255,255,255,0.16)',
  },
  topbarCounterText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: '#5C677B',
    fontVariant: ['tabular-nums'],
  },
  seriesBarWrap: {
    width: '100%',
    maxWidth: 960,
    marginTop: 8,
    marginBottom: 4,
    zIndex: 20,
  },
  seriesBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingRight: 8,
  },
  seriesChip: {
    paddingHorizontal: 11,
    height: 30,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  seriesChipDark: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderColor: 'rgba(255,255,255,0.14)',
  },
  seriesChipActive: {
    backgroundColor: '#232A42',
    borderColor: '#232A42',
  },
  seriesChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#525D72',
  },
  seriesChipTextActive: {
    color: '#F5F7FC',
  },
  trophyChip: {
    paddingHorizontal: 11,
    height: 30,
    borderRadius: 999,
    backgroundColor: 'rgba(130, 114, 198, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(130, 114, 198, 0.34)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trophyChipUnlocked: {
    backgroundColor: '#F6D07A',
    borderColor: '#E5B44C',
  },
  trophyChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#5B4B9E',
  },
  /* Cover Front */
  coverFront: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#1C2236',
    paddingVertical: 24,
    paddingHorizontal: 28,
    alignItems: 'center',
    justifyContent: 'space-between',
    position: 'relative',
    ...(Platform.OS === 'web'
      ? ({
          backgroundImage:
            'radial-gradient(circle at 28% 22%, rgba(92, 108, 168, 0.28) 0%, transparent 56%), linear-gradient(148deg, #262e46 0%, #1c2236 52%, #14192a 100%)',
        } as any)
      : null),
  },
  coverEmbossedFrame: {
    position: 'absolute',
    top: 12,
    bottom: 12,
    left: 18,
    right: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(216, 206, 240, 0.18)',
  },
  cornerStar: {
    position: 'absolute',
  },
  cornerStarTL: { top: 19, left: 25 },
  cornerStarTR: { top: 19, right: 19 },
  cornerStarBL: { bottom: 19, left: 25 },
  cornerStarBR: { bottom: 19, right: 19 },
  coverSwirlOverlay: {
    position: 'absolute',
    inset: 12,
  },
  coverTopKicker: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 2.6,
    color: 'rgba(216, 212, 236, 0.72)',
    zIndex: 2,
  },
  coverCenterCrest: {
    alignItems: 'center',
    gap: 11,
    zIndex: 2,
  },
  coverSealRing: {
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 1,
    borderColor: 'rgba(220, 206, 248, 0.28)',
    backgroundColor: 'rgba(168, 148, 246, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverMainTitle: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 24,
    fontWeight: '600',
    letterSpacing: 4.5,
    color: '#EFE9FF',
  },
  coverSeriesSub: {
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.8,
    color: 'rgba(226, 218, 248, 0.78)',
  },
  coverBottomBar: {
    alignItems: 'center',
    gap: 7,
    zIndex: 2,
  },
  coverEdition: {
    fontSize: 9.5,
    fontWeight: '500',
    letterSpacing: 2.2,
    color: 'rgba(210, 208, 232, 0.65)',
  },
  coverOpenHintPill: {
    paddingHorizontal: 13,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  coverOpenHintText: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(236, 230, 255, 0.86)',
  },
  /* Inside Cover Verso */
  insideCoverVerso: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#1A2034',
    padding: 20,
  },
  insideCoverFrame: {
    flex: 1,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: 'rgba(214, 204, 244, 0.16)',
    padding: 20,
    justifyContent: 'space-between',
    backgroundColor: 'rgba(138, 126, 210, 0.06)',
  },
  insideKicker: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 10,
    letterSpacing: 1.8,
    color: 'rgba(218, 208, 248, 0.66)',
  },
  insideQuote: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontStyle: 'italic',
    fontSize: 17,
    lineHeight: 26,
    color: 'rgba(244, 242, 252, 0.9)',
  },
  insideMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(214, 204, 244, 0.14)',
  },
  insideMetaText: {
    fontSize: 9.5,
    letterSpacing: 1.2,
    color: 'rgba(204, 198, 232, 0.56)',
  },
  /* Archival Interior Page (Front) */
  pageFront: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#F5F7FA',
    paddingTop: 16,
    paddingBottom: 12,
    paddingHorizontal: 18,
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.85)',
  },
  pageFrontDark: {
    backgroundColor: '#1D243A',
    borderColor: 'rgba(180, 196, 240, 0.16)',
  },
  pageHeaderMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(132, 146, 170, 0.18)',
  },
  pageChapterTitle: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 1.4,
    color: '#5F6B80',
    flex: 1,
  },
  pageFolioNum: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#8C97AB',
    fontVariant: ['tabular-nums'],
  },
  pageCardsPair: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    gap: 12,
    paddingVertical: 8,
  },
  cardPocket: {
    alignItems: 'center',
    gap: 7,
  },
  pocketMount: {
    padding: 5,
    borderRadius: 14,
    backgroundColor: 'rgba(210, 218, 232, 0.42)',
    borderWidth: 1,
    borderColor: 'rgba(150, 162, 184, 0.28)',
    position: 'relative',
  },
  pocketMountDark: {
    backgroundColor: 'rgba(10, 14, 28, 0.44)',
    borderColor: 'rgba(170, 186, 232, 0.2)',
  },
  pocketMountReady: {
    borderColor: '#F2C15A',
    shadowColor: '#F6D07A',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.72,
    shadowRadius: 12,
    elevation: 6,
  },
  pocketCornerTL: {
    position: 'absolute',
    top: 2,
    left: 2,
    width: 9,
    height: 9,
    borderTopWidth: 1.5,
    borderLeftWidth: 1.5,
    borderColor: 'rgba(126, 138, 162, 0.42)',
    borderTopLeftRadius: 5,
    zIndex: 5,
  },
  pocketCornerBR: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 9,
    height: 9,
    borderBottomWidth: 1.5,
    borderRightWidth: 1.5,
    borderColor: 'rgba(126, 138, 162, 0.42)',
    borderBottomRightRadius: 5,
    zIndex: 5,
  },
  cardBtn: {
    borderRadius: 10,
    overflow: 'hidden',
  },
  pocketCaption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pocketSlotNo: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: '#737F95',
    fontVariant: ['tabular-nums'],
  },
  lockCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(196, 206, 224, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockCircleDark: {
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  lockCircleUnlocked: {
    backgroundColor: '#7E6DF2',
  },
  lockCircleReady: {
    backgroundColor: '#F6D07A',
  },
  pageBottomFoot: {
    alignItems: 'center',
    paddingTop: 2,
  },
  pageFootHint: {
    fontSize: 10,
    fontWeight: '500',
    color: '#8E99AD',
  },
  /* Interior Page Verso */
  pageVerso: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#EEF1F6',
    padding: 24,
    justifyContent: 'space-between',
  },
  pageVersoDark: {
    backgroundColor: '#181E32',
  },
  versoBadge: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 10.5,
    letterSpacing: 1.6,
    color: '#7A859C',
  },
  versoHeading: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 21,
    fontWeight: '600',
    color: '#2B3448',
  },
  versoNote: {
    fontSize: 12.5,
    lineHeight: 20,
    color: '#5F6A80',
  },
  versoStamp: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(132, 146, 170, 0.2)',
  },
  versoStampText: {
    fontSize: 9.5,
    fontWeight: '600',
    letterSpacing: 1.1,
    color: '#8D98AC',
  },
  /* Native fallback stage */
  nativeStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nativeBookShell: {
    position: 'relative',
    borderRadius: 16,
    shadowColor: '#161E34',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.34,
    shadowRadius: 26,
    elevation: 14,
  },
  nativeLeafWrap: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  nativeSpine: {
    position: 'absolute',
    left: -6,
    top: 2,
    bottom: 2,
    width: 12,
    borderRadius: 6,
    backgroundColor: '#1B2237',
  },
  nativeRibbon: {
    position: 'absolute',
    left: 28,
    bottom: -20,
    width: 14,
    height: 24,
    backgroundColor: '#8472BE',
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
  },
  /* Bottom Page Navigation Pill */
  albumNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.58)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.72)',
    zIndex: 20,
    shadowColor: '#2A364E',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 4,
  },
  albumNavDark: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderColor: 'rgba(255,255,255,0.18)',
  },
  navArrowBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navArrowText: {
    fontSize: 20,
    fontWeight: '500',
    color: '#525D72',
    marginTop: -2,
  },
  navPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  navPill: {
    height: 28,
    paddingHorizontal: 12,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navPillActive: {
    backgroundColor: '#232A42',
  },
  navPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#667185',
  },
  navPillTextActive: {
    color: '#F4F6FB',
  },
});
