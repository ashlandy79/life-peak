import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Rect, Path, Circle } from 'react-native-svg';
import { CardRepository } from '../../services/CardRepository';
import { CollectionRepository } from '../../services/CollectionRepository';
import { MemoryRepository } from '../../services/MemoryRepository';
import {
  PhotoJournalRepository,
  type PhotoJournalEntry,
} from '../../services/PhotoJournalRepository';
import { getTodayIsoDate } from '../../services/PackRepository';
import { SplashState } from '../../services/SplashState';
import { MOCK_USER } from '../../data/mockUser';
import { IP_PROFILES } from '../../utils/cardDimensions';
import { CardDefinition, UserCardInstance } from '../../types/card';
import type { MemoryRecord } from '../../types/memory';
import { StaticCardView } from '../../components/StaticCardView';
import { RetroShareQrModal } from '../../components/RetroShareQrModal';
import { LetterToPlayersModal } from '../../components/LetterToPlayersModal';
import { MicroSound } from '../../services/MicroSoundService';

const LING_AVATAR = require('../../../assets/spirit/ling_spirit.jpg');

interface DaySlotInfo {
  dateKey: string;
  monthShort: string;
  dayNum: number;
  dowShort: string;
  isToday: boolean;
}

interface WeekGroup {
  weekNumber: number;
  label: string;
  days: DaySlotInfo[];
}

const MONTH_SHORTS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW_SHORTS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getIsoWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

function buildRecentWeeks(todayKey: string): WeekGroup[] {
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0=Sun..6=Sat
  const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const mondayThisWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon);

  const buildWeek = (startMonday: Date, offsetIdx: number): WeekGroup => {
    const days: DaySlotInfo[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(
        startMonday.getFullYear(),
        startMonday.getMonth(),
        startMonday.getDate() + i
      );
      const key = toLocalDateKey(d);
      days.push({
        dateKey: key,
        monthShort: MONTH_SHORTS[d.getMonth()],
        dayNum: d.getDate(),
        dowShort: DOW_SHORTS[d.getDay()],
        isToday: key === todayKey,
      });
    }
    const wkNum = getIsoWeekNumber(startMonday);
    return {
      weekNumber: wkNum,
      label: offsetIdx === 0 ? `Week ${wkNum} · 本周` : `Week ${wkNum} · 上周`,
      days,
    };
  };

  const mondayPrevWeek = new Date(
    mondayThisWeek.getFullYear(),
    mondayThisWeek.getMonth(),
    mondayThisWeek.getDate() - 7
  );

  return [buildWeek(mondayThisWeek, 0), buildWeek(mondayPrevWeek, 1)];
}

/**
 * LIFE PACK V4.0「我的」档案页（1:1 复刻素材库 Retro 排版 + 3D Share 名片 + 日期下方真实记录墙）：
 * - 顶部：Retro 衬线体账号头 + 圆形「灵」头像 + 真实足迹元信息 + 3 颗描边药丸按钮（含 3D 透视 Share Profile 名片）；
 * - 中部：Retro 按周日期条（本周 / 上周），选中任意日期后，日期下方完整呈现当天拍的拍立得照片、收集/抽到的卡牌、写过的文案；
 * - 底部：四位 IP 角色档案与玩家来信入口。
 */
export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: winWidth } = useWindowDimensions();
  const isDesktop = winWidth >= 900;

  const todayKey = useMemo(() => getTodayIsoDate(), []);
  const weeks = useMemo(() => buildRecentWeeks(todayKey), [todayKey]);

  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [instances, setInstances] = useState<UserCardInstance[]>([]);
  const [cards, setCards] = useState<CardDefinition[]>([]);
  const [memories, setMemories] = useState<MemoryRecord[]>([]);
  const [photos, setPhotos] = useState<PhotoJournalEntry[]>([]);
  const [completedSeriesCount, setCompletedSeriesCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const [shareOpen, setShareOpen] = useState(false);
  const [showLetterModal, setShowLetterModal] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [allInsts, allCards, allSeries, allMemories, allPhotos] = await Promise.all([
        CollectionRepository.getUserCardInstances(),
        CardRepository.getAllCards(),
        CardRepository.getAllSeries(),
        MemoryRepository.getAllMemories(),
        PhotoJournalRepository.getAllEntries(),
      ]);
      const progressList = await CollectionRepository.getSeriesProgressList(allSeries);
      setInstances(allInsts);
      setCards(allCards);
      setMemories(allMemories);
      setPhotos(allPhotos);
      setCompletedSeriesCount(progressList.filter((s) => s.isUnlocked3D).length);
    } catch (err) {
      console.error('[ProfileScreen] load failed:', err);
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

  const cardMap = useMemo(() => {
    const map = new Map<string, CardDefinition>();
    for (const c of cards) map.set(c.id, c);
    return map;
  }, [cards]);

  const memoryByInstance = useMemo(() => {
    const map = new Map<string, MemoryRecord>();
    for (const m of memories) map.set(m.instanceId, m);
    return map;
  }, [memories]);

  const collectedUniqueCount = useMemo(() => {
    return new Set(
      instances.filter((i) => i.status === 'COLLECTED').map((i) => i.cardId)
    ).size;
  }, [instances]);

  // 按日期聚合所有真实数据：照片、卡牌、文案
  const recordsByDate = useMemo(() => {
    const map = new Map<
      string,
      {
        photos: PhotoJournalEntry[];
        cards: { instance: UserCardInstance; card: CardDefinition }[];
        notes: { id: string; source: string; text: string; time?: string }[];
      }
    >();

    const ensure = (dateKey: string) => {
      let bucket = map.get(dateKey);
      if (!bucket) {
        bucket = { photos: [], cards: [], notes: [] };
        map.set(dateKey, bucket);
      }
      return bucket;
    };

    for (const p of photos) {
      const bucket = ensure(p.dateKey);
      bucket.photos.push(p);
      if (p.caption && p.caption.trim()) {
        bucket.notes.push({
          id: `photo-note-${p.id}`,
          source: '拍立得随记',
          text: p.caption.trim(),
          time: p.timeLabel,
        });
      }
    }

    for (const inst of instances) {
      const dateKey =
        (inst.collectedAt && inst.collectedAt.slice(0, 10)) ||
        inst.drawDate ||
        (inst.drawnAt && inst.drawnAt.slice(0, 10));
      if (!dateKey) continue;
      const def = cardMap.get(inst.cardId);
      const bucket = ensure(dateKey);
      if (def) {
        bucket.cards.push({ instance: inst, card: def });
      }
      const mem = memoryByInstance.get(inst.instanceId);
      if (mem && mem.text && mem.text.trim()) {
        bucket.notes.push({
          id: `card-note-${mem.id}`,
          source: def ? `卡背记忆 · ${def.title}` : '卡背记忆',
          text: mem.text.trim(),
        });
      }
    }

    return map;
  }, [photos, instances, cardMap, memoryByInstance]);

  const activeDayRecords = useMemo(() => {
    return (
      recordsByDate.get(selectedDateKey) || {
        photos: [],
        cards: [],
        notes: [],
      }
    );
  }, [recordsByDate, selectedDateKey]);

  const activeDaysTotal = recordsByDate.size;
  const formattedSelectedDate = useMemo(() => {
    const parts = selectedDateKey.split('-');
    if (parts.length !== 3) return selectedDateKey;
    const isToday = selectedDateKey === todayKey;
    return `${Number(parts[1])}月${Number(parts[2])}日${isToday ? ' · 今天' : ''}`;
  }, [selectedDateKey, todayKey]);

  const renderWeekStrip = (week: WeekGroup, muted?: boolean) => (
    <View
      key={week.weekNumber}
      style={[styles.weekBlock, muted && styles.weekBlockMuted]}
    >
      <View style={styles.weekHeader}>
        <Text style={styles.weekLabel}>{week.label}</Text>
        <Text style={styles.weekMore}>•••</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.daysStrip}
      >
        {week.days.map((d) => {
          const dayRec = recordsByDate.get(d.dateKey);
          const hasPhoto = Boolean(dayRec && dayRec.photos.length > 0);
          const hasCard = Boolean(dayRec && dayRec.cards.length > 0);
          const hasNote = Boolean(dayRec && dayRec.notes.length > 0);
          const selected = d.dateKey === selectedDateKey;
          const coverPhoto = dayRec?.photos[0]?.photoUri;

          return (
            <TouchableOpacity
              key={d.dateKey}
              activeOpacity={0.85}
              onPress={() => {
                MicroSound.tick();
                setSelectedDateKey(d.dateKey);
              }}
              style={[
                styles.daySlot,
                selected && styles.daySlotSelected,
              ]}
            >
              {coverPhoto ? (
                <>
                  <Image
                    source={{ uri: coverPhoto }}
                    style={styles.daySlotBgPhoto}
                    contentFit="cover"
                  />
                  <View style={styles.daySlotPhotoScrim} />
                </>
              ) : null}
              <Text
                style={[
                  styles.dayMon,
                  (selected || coverPhoto) && styles.dayTextBright,
                ]}
              >
                {d.monthShort}
              </Text>
              <Text
                style={[
                  styles.dayNum,
                  (selected || coverPhoto) && styles.dayNumBright,
                ]}
              >
                {d.dayNum}
              </Text>
              <Text
                style={[
                  styles.dayDow,
                  (selected || coverPhoto) && styles.dayTextBright,
                ]}
              >
                {d.isToday ? 'Today' : d.dowShort}
              </Text>

              {(hasPhoto || hasCard || hasNote) && (
                <View style={styles.dayDotsRow}>
                  {hasPhoto && <View style={[styles.recDot, { backgroundColor: '#F59E0B' }]} />}
                  {hasCard && <View style={[styles.recDot, { backgroundColor: '#10B981' }]} />}
                  {hasNote && <View style={[styles.recDot, { backgroundColor: '#A78BFA' }]} />}
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <View style={styles.screen}>
      {/* 主内容区：开启 3D Share QR 时与 Retro 一致虚化微缩 */}
      <View
        style={[
          styles.profileLayer,
          shareOpen && Platform.OS === 'web'
            ? ({
                filter: 'blur(18px) brightness(0.62)',
                transform: [{ scale: 0.975 }],
                transition:
                  'filter 360ms cubic-bezier(0.22, 1, 0.36, 1), transform 360ms cubic-bezier(0.22, 1, 0.36, 1)',
              } as any)
            : Platform.OS === 'web'
            ? ({
                transition:
                  'filter 360ms cubic-bezier(0.22, 1, 0.36, 1), transform 360ms cubic-bezier(0.22, 1, 0.36, 1)',
              } as any)
            : null,
        ]}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingTop: Math.max(insets.top, 16) + 8 },
            isDesktop && styles.desktopContent,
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
          {/* ==========================================================
              RETRO 头部：衬线 Handle + 真实签名 + 圆形头像
              ========================================================== */}
          <View style={styles.profileTop}>
            <View style={styles.profileTitles}>
              <Text style={styles.profileHandle}>life.pack</Text>
              <Text style={styles.profileRealname}>
                {MOCK_USER.nickname} · {MOCK_USER.bio}
              </Text>
            </View>
            <View style={styles.avatarRing}>
              <Image
                source={LING_AVATAR}
                style={styles.profileAvatar}
                contentFit="cover"
              />
            </View>
          </View>

          {/* Retro 风格元信息行 */}
          <View style={styles.profileMeta}>
            <View style={styles.metaRow}>
              <Svg width={18} height={18} viewBox="0 0 18 18" fill="none">
                <Rect
                  x="2.2"
                  y="3.2"
                  width="13.6"
                  height="12.2"
                  rx="2"
                  stroke="#DEDEE0"
                  strokeWidth="1.5"
                />
                <Path
                  d="M2.2 6.8H15.8M6 2V4.4M12 2V4.4"
                  stroke="#DEDEE0"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <Circle cx="6.2" cy="10" r="0.85" fill="#DEDEE0" />
                <Circle cx="9" cy="10" r="0.85" fill="#DEDEE0" />
                <Circle cx="11.8" cy="10" r="0.85" fill="#DEDEE0" />
                <Circle cx="6.2" cy="12.6" r="0.85" fill="#DEDEE0" />
                <Circle cx="9" cy="12.6" r="0.85" fill="#DEDEE0" />
              </Svg>
              <Text style={styles.metaText}>
                已记录天数：{activeDaysTotal} 天 · 已收藏卡牌 {collectedUniqueCount}/24
              </Text>
            </View>

            <View style={styles.metaRow}>
              <Svg width={18} height={18} viewBox="0 0 18 18" fill="none">
                <Circle cx="9" cy="9" r="6.8" stroke="#DEDEE0" strokeWidth="1.5" />
                <Path
                  d="M12.2 5.8L5.4 8.6L8.2 9.8L9.4 12.6L12.2 5.8Z"
                  fill="#DEDEE0"
                />
              </Svg>
              <Text style={styles.metaText}>
                拍立得 {photos.length} 张 · 记忆文案 {memories.length} 篇 · 3D 手办 {completedSeriesCount} 尊
              </Text>
            </View>
          </View>

          {/* Retro 三按钮药丸操作栏：重看开屏 | 分享名片 (Share Profile) | 设置 */}
          <View style={styles.profileActions}>
            <TouchableOpacity
              style={styles.pillBtn}
              activeOpacity={0.82}
              onPress={() => {
                MicroSound.tick();
                SplashState.openReplay();
              }}
            >
              <Text style={styles.pillBtnText}>重看开屏</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.pillBtn, styles.pillBtnShare]}
              activeOpacity={0.82}
              onPress={() => {
                MicroSound.tick();
                setShareOpen(true);
              }}
              accessibilityRole="button"
              accessibilityLabel="分享名片"
            >
              <Text style={styles.pillBtnText}>分享名片</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.pillBtnIcon}
              activeOpacity={0.82}
              onPress={() => {
                MicroSound.tick();
                router.push('/settings' as any);
              }}
              accessibilityLabel="设置"
            >
              <Svg width={20} height={20} viewBox="0 0 22 22" fill="none">
                <Circle cx="11" cy="11" r="3" stroke="#FFFFFF" strokeWidth="1.7" />
                <Path
                  d="M17.8 13.8a1.5 1.5 0 0 0 .3 1.65l.06.06a1.8 1.8 0 1 1-2.55 2.55l-.06-.06a1.5 1.5 0 0 0-1.65-.3 1.5 1.5 0 0 0-.9 1.38V19.2a1.8 1.8 0 1 1-3.6 0v-.1a1.5 1.5 0 0 0-.95-1.37 1.5 1.5 0 0 0-1.65.3l-.06.06a1.8 1.8 0 1 1-2.55-2.55l.06-.06a1.5 1.5 0 0 0 .3-1.65 1.5 1.5 0 0 0-1.37-.9H2.8a1.8 1.8 0 1 1 0-3.6h.1a1.5 1.5 0 0 0 1.37-.95 1.5 1.5 0 0 0-.3-1.65l-.06-.06a1.8 1.8 0 1 1 2.55-2.55l.06.06a1.5 1.5 0 0 0 1.65.3h.07A1.5 1.5 0 0 0 9.1 2.9v-.1a1.8 1.8 0 1 1 3.6 0v.1a1.5 1.5 0 0 0 .9 1.37 1.5 1.5 0 0 0 1.65-.3l.06-.06a1.8 1.8 0 1 1 2.55 2.55l-.06.06a1.5 1.5 0 0 0-.3 1.65v.07a1.5 1.5 0 0 0 1.37.9h.1a1.8 1.8 0 1 1 0 3.6h-.1a1.5 1.5 0 0 0-1.37.95z"
                  stroke="#FFFFFF"
                  strokeWidth="1.65"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </TouchableOpacity>
          </View>

          <View style={styles.profileDivider} />

          {/* ==========================================================
              本周日期条（Retro Week Strip）
              ========================================================== */}
          {renderWeekStrip(weeks[0], false)}

          {/* ==========================================================
              日期下方：选中当日的真实记录面板（当天拍的照片 / 收集的卡牌 / 写过的文案）
              ========================================================== */}
          <View style={styles.dayDetailPanel}>
            <View style={styles.dayDetailHead}>
              <Text style={styles.dayDetailTitle}>{formattedSelectedDate}</Text>
              <Text style={styles.dayDetailCounts}>
                {`${activeDayRecords.photos.length} 照片 · ${activeDayRecords.cards.length} 卡牌 · ${activeDayRecords.notes.length} 文案`}
              </Text>
            </View>

            {activeDayRecords.photos.length === 0 &&
            activeDayRecords.cards.length === 0 &&
            activeDayRecords.notes.length === 0 ? (
              <View style={styles.dayEmptyBox}>
                <Text style={styles.dayEmptyText}>
                  这一天还没有留下记录。去拆一包今日小事，或用拍立得定格此刻吧。
                </Text>
                <View style={styles.dayEmptyBtns}>
                  <TouchableOpacity
                    style={styles.miniActionBtn}
                    onPress={() => router.navigate('/(tabs)/camera' as any)}
                  >
                    <Text style={styles.miniActionBtnText}>去拍一张拍立得</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.miniActionBtn}
                    onPress={() => router.navigate('/(tabs)' as any)}
                  >
                    <Text style={styles.miniActionBtnText}>回今日拆包</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View style={styles.dayRecordsStack}>
                {/* 1. 当天拍的照片 */}
                {activeDayRecords.photos.length > 0 && (
                  <View style={styles.recBlock}>
                    <View style={styles.recBlockHeader}>
                      <View style={[styles.recDotLarge, { backgroundColor: '#F59E0B' }]} />
                      <Text style={styles.recBlockTitle}>
                        当天拍的照片 ({activeDayRecords.photos.length})
                      </Text>
                    </View>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.photoRow}
                    >
                      {activeDayRecords.photos.map((photo) => (
                        <TouchableOpacity
                          key={photo.id}
                          style={styles.polaroidMini}
                          activeOpacity={0.86}
                          onPress={() => router.navigate('/(tabs)/camera' as any)}
                        >
                          <Image
                            source={{ uri: photo.photoUri }}
                            style={styles.polaroidMiniImg}
                            contentFit="cover"
                          />
                          <Text style={styles.polaroidMiniTime} numberOfLines={1}>
                            {photo.caption || photo.timeLabel}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}

                {/* 2. 当天收集 / 抽到的卡牌 */}
                {activeDayRecords.cards.length > 0 && (
                  <View style={styles.recBlock}>
                    <View style={styles.recBlockHeader}>
                      <View style={[styles.recDotLarge, { backgroundColor: '#10B981' }]} />
                      <Text style={styles.recBlockTitle}>
                        当天收集的卡牌 ({activeDayRecords.cards.length})
                      </Text>
                    </View>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.cardsRow}
                    >
                      {activeDayRecords.cards.map(({ instance, card }) => (
                        <TouchableOpacity
                          key={instance.instanceId}
                          style={styles.miniCardWrap}
                          activeOpacity={0.88}
                          onPress={() =>
                            router.push(`/card/${instance.instanceId}?from=album` as any)
                          }
                        >
                          <StaticCardView
                            card={card}
                            width={92}
                            height={126}
                            isSealed={
                              instance.status === 'SEALED' ||
                              instance.status === 'ACTIVE'
                            }
                          />
                          <Text style={styles.miniCardTitle} numberOfLines={1}>
                            {card.title}
                          </Text>
                          <Text style={styles.miniCardStatus}>
                            {instance.status === 'COLLECTED' ? '已启封 ✦' : '进行中'}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}

                {/* 3. 当天写过的文案 */}
                {activeDayRecords.notes.length > 0 && (
                  <View style={styles.recBlock}>
                    <View style={styles.recBlockHeader}>
                      <View style={[styles.recDotLarge, { backgroundColor: '#A78BFA' }]} />
                      <Text style={styles.recBlockTitle}>
                        当天写过的文案 ({activeDayRecords.notes.length})
                      </Text>
                    </View>
                    <View style={styles.notesStack}>
                      {activeDayRecords.notes.map((n) => (
                        <View key={n.id} style={styles.noteCard}>
                          <Text style={styles.noteBody}>“{n.text}”</Text>
                          <Text style={styles.noteSource}>
                            {n.source}
                            {n.time ? ` · ${n.time}` : ''}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            )}
          </View>

          {/* 上周日期条 */}
          {renderWeekStrip(weeks[1], true)}

          {/* 精简版四位 IP 与玩家来信入口 */}
          <View style={styles.ipSection}>
            <View style={styles.weekHeader}>
              <Text style={styles.weekLabel}>系列手办主角</Text>
              <TouchableOpacity onPress={() => setShowLetterModal(true)}>
                <Text style={styles.letterLink}>致认真生活的你 ›</Text>
              </TouchableOpacity>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.ipStrip}
            >
              {IP_PROFILES.map((ip) => (
                <View key={ip.id} style={styles.ipCard}>
                  <Image
                    source={ip.stickerAsset}
                    style={styles.ipAvatar}
                    contentFit="contain"
                  />
                  <Text style={styles.ipName}>{ip.name}</Text>
                  <Text style={[styles.ipRole, { color: ip.accentColor }]} numberOfLines={1}>
                    {ip.roleBadge}
                  </Text>
                </View>
              ))}
            </ScrollView>
          </View>
        </ScrollView>
      </View>

      {/* Retro 3D Perspective Share Profile QR Card Overlay */}
      <RetroShareQrModal
        visible={shareOpen}
        handle="@LIFE.PACK"
        subtitleLines={['LIFE PACK — REAL', 'MOMENTS ARCHIVE']}
        qrPayload={`https://lifepack.app/u/collector?cards=${collectedUniqueCount}&photos=${photos.length}`}
        statsFooter={`${collectedUniqueCount} CARDS · ${photos.length} PHOTOS`}
        onClose={() => setShareOpen(false)}
      />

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
    backgroundColor: '#000000',
  },
  profileLayer: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingBottom: 120,
  },
  desktopContent: {
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 18,
    gap: 14,
  },
  profileTitles: {
    flex: 1,
  },
  profileHandle: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 40,
    fontWeight: '800',
    lineHeight: 42,
    letterSpacing: -0.9,
    color: '#FFFFFF',
  },
  profileRealname: {
    marginTop: 7,
    fontSize: 14,
    fontWeight: '500',
    color: '#7C7C80',
  },
  avatarRing: {
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.18)',
    overflow: 'hidden',
    backgroundColor: '#161619',
  },
  profileAvatar: {
    width: '100%',
    height: '100%',
  },
  profileMeta: {
    gap: 10,
    marginBottom: 20,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  metaText: {
    fontSize: 14,
    color: '#ECECEE',
    fontWeight: '400',
  },
  profileActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 22,
  },
  pillBtn: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    borderWidth: 1.4,
    borderColor: 'rgba(255,255,255,0.44)',
    backgroundColor: 'rgba(255,255,255,0.03)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillBtnShare: {
    borderColor: 'rgba(255,255,255,0.68)',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  pillBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  pillBtnIcon: {
    width: 54,
    height: 44,
    borderRadius: 999,
    borderWidth: 1.4,
    borderColor: 'rgba(255,255,255,0.44)',
    backgroundColor: 'rgba(255,255,255,0.03)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.14)',
    marginBottom: 18,
  },
  weekBlock: {
    marginBottom: 16,
  },
  weekBlockMuted: {
    opacity: 0.72,
    marginTop: 8,
  },
  weekHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  weekLabel: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#F0F0F2',
  },
  weekMore: {
    fontSize: 12,
    letterSpacing: 1.5,
    color: '#8E8E93',
  },
  daysStrip: {
    gap: 6,
    paddingRight: 10,
  },
  daySlot: {
    width: 78,
    height: 118,
    borderRadius: 14,
    backgroundColor: '#1B1B1D',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1.5,
    borderColor: 'transparent',
    overflow: 'hidden',
    position: 'relative',
  },
  daySlotSelected: {
    borderColor: '#FFFFFF',
    backgroundColor: '#26262A',
  },
  daySlotBgPhoto: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.45,
  },
  daySlotPhotoScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.42)',
  },
  dayMon: {
    fontSize: 12,
    fontWeight: '500',
    color: '#636368',
  },
  dayNum: {
    fontSize: 26,
    fontWeight: '700',
    lineHeight: 28,
    color: '#7A7A82',
    fontVariant: ['tabular-nums'],
  },
  dayDow: {
    fontSize: 12,
    fontWeight: '500',
    color: '#636368',
  },
  dayTextBright: {
    color: 'rgba(255,255,255,0.88)',
  },
  dayNumBright: {
    color: '#FFFFFF',
  },
  dayDotsRow: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 4,
  },
  recDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  /* Selected Day Records Panel directly underneath dates */
  dayDetailPanel: {
    borderRadius: 18,
    backgroundColor: '#141416',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    padding: 15,
    marginBottom: 14,
    gap: 14,
  },
  dayDetailHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dayDetailTitle: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '700',
  },
  dayDetailCounts: {
    color: '#8E8E95',
    fontSize: 11.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  dayEmptyBox: {
    paddingVertical: 10,
    gap: 12,
  },
  dayEmptyText: {
    color: '#8A8A92',
    fontSize: 13,
    lineHeight: 19,
  },
  dayEmptyBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  miniActionBtn: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#242428',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  miniActionBtnText: {
    color: '#F4F4F6',
    fontSize: 12,
    fontWeight: '600',
  },
  dayRecordsStack: {
    gap: 14,
  },
  recBlock: {
    gap: 9,
  },
  recBlockHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  recDotLarge: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  recBlockTitle: {
    color: '#D8D8DE',
    fontSize: 12.5,
    fontWeight: '700',
  },
  photoRow: {
    gap: 10,
  },
  polaroidMini: {
    width: 102,
    backgroundColor: '#FAFAFA',
    padding: 5,
    paddingBottom: 9,
    borderRadius: 6,
    gap: 5,
  },
  polaroidMiniImg: {
    width: 92,
    height: 92,
    borderRadius: 3,
    backgroundColor: '#E5E7EB',
  },
  polaroidMiniTime: {
    color: '#27272A',
    fontSize: 10.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  cardsRow: {
    gap: 12,
  },
  miniCardWrap: {
    alignItems: 'center',
    width: 96,
    gap: 4,
  },
  miniCardTitle: {
    color: '#F4F4F6',
    fontSize: 11.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  miniCardStatus: {
    color: '#10B981',
    fontSize: 10,
    fontWeight: '600',
  },
  notesStack: {
    gap: 8,
  },
  noteCard: {
    borderRadius: 12,
    backgroundColor: '#1E1E22',
    padding: 12,
    gap: 5,
    borderLeftWidth: 3,
    borderLeftColor: '#A78BFA',
  },
  noteBody: {
    color: '#F2F2F5',
    fontSize: 13.5,
    lineHeight: 20,
  },
  noteSource: {
    color: '#8E8E95',
    fontSize: 11,
    fontWeight: '500',
  },
  ipSection: {
    marginTop: 8,
  },
  letterLink: {
    color: '#A1A1AA',
    fontSize: 12.5,
    fontWeight: '600',
  },
  ipStrip: {
    gap: 10,
  },
  ipCard: {
    width: 114,
    borderRadius: 16,
    backgroundColor: '#161619',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 11,
    alignItems: 'center',
    gap: 4,
  },
  ipAvatar: {
    width: 50,
    height: 50,
  },
  ipName: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  ipRole: {
    fontSize: 10.5,
    fontWeight: '600',
  },
});
