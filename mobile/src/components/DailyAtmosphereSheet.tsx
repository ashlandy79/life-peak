import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedReaction,
  withSpring,
  withRepeat,
  withSequence,
  withTiming,
  interpolateColor,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { ScrimlessSheet } from './ScrimlessSheet';
import { MinimalMoodFace } from './mood/MinimalMoodFace';
import { ArcMoodDial } from './mood/ArcMoodDial';
import {
  WeatherGlyph,
  CloseGlyph,
  SwapStickerGlyph,
  ArrowRightGlyph,
} from './VideoStyleIcons';
import {
  IP_COMPANIONS,
  LIFE_STICKERS,
  IpMascotSticker,
  LifeStickerSvg,
  getIpCompanion,
  getLifeStickerMeta,
  type IpCompanionId,
  type LifeStickerId,
} from './LifeStickerArt';
import {
  DailyJournalService,
  formatChineseDateLabel,
  type DailyJournalEntry,
} from '../services/DailyJournalService';
import {
  ContextDrawEngine,
  mapScoreToMoodMeta,
  MOOD_CANVAS_STOPS,
  MOOD_CANVAS_COLORS,
  MOBILITY_LABELS,
} from '../services/ContextDrawEngine';
import type { MobilityType, WeatherType } from '../types/card';
import { MicroSound } from '../services/MicroSoundService';

interface DailyAtmosphereSheetProps {
  sheetId?: string;
  visible: boolean;
  isoDate: string;
  entry?: DailyJournalEntry | null;
  autoFocusInput?: boolean;
  onClose: () => void;
  onPressOpenPack?: () => void;
  onUpdated?: (entry: DailyJournalEntry) => void;
}

const MOBILITY_ORDER: MobilityType[] = ['still', 'nearby', 'explore'];

const WEATHER_PRESETS: Array<{ key: WeatherType; label: string }> = [
  { key: 'sunny', label: '晴' },
  { key: 'cloudy', label: '多云' },
  { key: 'rainy', label: '雨' },
  { key: 'windy', label: '风' },
  { key: 'snowy', label: '雪·雾' },
];

const BLOB_LIGHT_COLORS = [
  '#F29A94',
  '#9EB6D0',
  '#AED0BC',
  '#C0B7E4',
  '#FDE096',
] as const;

const BLOB_WARM_COLORS = [
  '#B8524D',
  '#58708A',
  '#628E76',
  '#766AA4',
  '#D99E38',
] as const;

/**
 * 融合版「心情流体背景 × 弧形罗盘调频 × 手账贴纸更换」不压暗底部升起面板：
 * - 延续 ScrimlessSheet 不压暗底部升起形态（升起高度扩展至 82%，顶部三行联动头图依然清晰可见）
 * - 完整保留 LIFE PACK 标志性的五档液体情绪流体背景 + 呼吸色团 + 切档水彩晕染 + 目光追踪极简脸 + 物理磁吸弧形刻度罗盘
 * - 底部暖白手账卡集合：随记输入、5 态天气 SVG 胶囊、官方 IP 守护与 12 枚生活贴纸自由切换、以及一键撕包 CTA
 */
export const DailyAtmosphereSheet: React.FC<DailyAtmosphereSheetProps> = ({
  sheetId = 'daily-atmosphere-sheet',
  visible,
  isoDate,
  entry,
  autoFocusInput = false,
  onClose,
  onPressOpenPack,
  onUpdated,
}) => {
  const { width: winWidth } = useWindowDimensions();
  const blobUpperSize = Math.min(Math.max(winWidth * 0.72, 260), 420);
  const blobLowerSize = Math.min(Math.max(winWidth * 0.64, 220), 360);

  const inputRef = useRef<any>(null);
  const dialPersistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevMoodBucketRef = useRef<string>('');

  const [noteText, setNoteText] = useState(entry?.note || '');
  const [moodScore, setMoodScore] = useState(entry?.moodScore ?? 54);
  const [weather, setWeather] = useState<WeatherType>(entry?.weather ?? 'cloudy');
  const [mobility, setMobility] = useState<MobilityType>('nearby');
  const [companionId, setCompanionId] = useState<IpCompanionId>(entry?.companionId ?? 'lanmei');
  const [stickerId, setStickerId] = useState<LifeStickerId>(entry?.stickerId ?? 'boba');

  // Reanimated 连续共享值：在 60/120fps 帧直接插值流体背景色彩、呼吸光晕团与极简脸目光
  const scoreSV = useSharedValue(entry?.moodScore ?? 54);
  const blobDriftSV = useSharedValue(0);
  const gazeX = useSharedValue(0);
  const gazeY = useSharedValue(0);
  const washScaleSV = useSharedValue(0.45);
  const washOpacitySV = useSharedValue(0);

  useAnimatedReaction(
    () => scoreSV.value,
    (v) => {
      gazeX.value = ((v - 50) / 50) * 0.62;
    }
  );

  useEffect(() => {
    blobDriftSV.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 4800, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 4800, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
  }, []);

  useEffect(() => {
    if (!visible) return;
    const nextScore = entry?.moodScore ?? 54;
    setNoteText(entry?.note || '');
    setMoodScore(nextScore);
    scoreSV.value = withSpring(nextScore, { damping: 18, stiffness: 165 });
    setWeather(entry?.weather ?? 'cloudy');
    setCompanionId(entry?.companionId ?? 'lanmei');
    setStickerId(entry?.stickerId ?? 'boba');

    ContextDrawEngine.getContext().then((ctx) => {
      setMobility(ctx.mobility || 'nearby');
    });
  }, [visible, isoDate, entry?.updatedAt]);

  useEffect(() => {
    if (visible && autoFocusInput) {
      const t = setTimeout(() => {
        inputRef.current?.focus?.();
      }, 480);
      return () => clearTimeout(t);
    }
  }, [visible, autoFocusInput, isoDate]);

  useEffect(() => {
    return () => {
      if (dialPersistTimerRef.current) clearTimeout(dialPersistTimerRef.current);
    };
  }, []);

  const dateInfo = formatChineseDateLabel(isoDate);
  const moodMeta = mapScoreToMoodMeta(moodScore);
  const companion = getIpCompanion(companionId);
  const stickerMeta = getLifeStickerMeta(stickerId);

  // 跨越情绪档位边界时触发一圈柔和径向水彩晕染波纹
  useEffect(() => {
    if (!visible) return;
    if (prevMoodBucketRef.current && prevMoodBucketRef.current !== moodMeta.mood) {
      washScaleSV.value = 0.45;
      washOpacitySV.value = 0.34;
      washScaleSV.value = withTiming(1.8, {
        duration: 620,
        easing: Easing.out(Easing.cubic),
      });
      washOpacitySV.value = withTiming(0, {
        duration: 620,
        easing: Easing.out(Easing.quad),
      });
    }
    prevMoodBucketRef.current = moodMeta.mood;
  }, [moodMeta.mood, visible]);

  // 流体情绪画布主色插值
  const fluidCanvasStyle = useAnimatedStyle(() => {
    const bg = interpolateColor(
      scoreSV.value,
      [...MOOD_CANVAS_STOPS],
      [...MOOD_CANVAS_COLORS]
    );
    return { backgroundColor: bg };
  });

  const upperBlobStyle = useAnimatedStyle(() => {
    const bg = interpolateColor(
      scoreSV.value,
      [...MOOD_CANVAS_STOPS],
      [...BLOB_LIGHT_COLORS]
    );
    return {
      backgroundColor: bg,
      transform: [
        { translateX: (blobDriftSV.value - 0.5) * 32 },
        { translateY: (0.5 - blobDriftSV.value) * 20 },
        { scale: 0.94 + blobDriftSV.value * 0.14 },
      ],
    };
  });

  const lowerBlobStyle = useAnimatedStyle(() => {
    const bg = interpolateColor(
      scoreSV.value,
      [...MOOD_CANVAS_STOPS],
      [...BLOB_WARM_COLORS]
    );
    return {
      backgroundColor: bg,
      transform: [
        { translateX: (0.5 - blobDriftSV.value) * 26 },
        { translateY: (blobDriftSV.value - 0.5) * 18 },
        { scale: 1.08 - blobDriftSV.value * 0.12 },
      ],
    };
  });

  const washRippleStyle = useAnimatedStyle(() => ({
    opacity: washOpacitySV.value,
    transform: [{ scale: washScaleSV.value }],
  }));

  const persistPatch = async (patch: Partial<DailyJournalEntry>) => {
    const nextScore = typeof patch.moodScore === 'number' ? patch.moodScore : moodScore;
    const nextMeta = mapScoreToMoodMeta(nextScore);
    const saved = await DailyJournalService.upsertEntry(isoDate, {
      moodScore: nextScore,
      mood: patch.mood ?? nextMeta.mood,
      weather,
      companionId,
      stickerId,
      note: noteText,
      ...patch,
    });
    onUpdated?.(saved);
  };

  // 拨动弧形罗盘：即时更新本地分数与视觉，跨档位立刻触发首页大标题滚动，同时防抖落盘
  const handleDialScoreChange = (nextScore: number) => {
    const prevMeta = mapScoreToMoodMeta(moodScore);
    const nextMeta = mapScoreToMoodMeta(nextScore);
    setMoodScore(nextScore);

    if (prevMeta.mood !== nextMeta.mood) {
      void persistPatch({ moodScore: nextScore, mood: nextMeta.mood });
      return;
    }

    if (dialPersistTimerRef.current) clearTimeout(dialPersistTimerRef.current);
    dialPersistTimerRef.current = setTimeout(() => {
      void persistPatch({ moodScore: nextScore, mood: nextMeta.mood });
    }, 240);
  };

  const handleSelectWeather = (w: WeatherType) => {
    MicroSound.tick();
    setWeather(w);
    void persistPatch({ weather: w });
  };

  const handleCycleMobility = () => {
    MicroSound.tick();
    if (Platform.OS !== 'web') {
      try {
        void Haptics.selectionAsync();
      } catch {}
    }
    const idx = MOBILITY_ORDER.indexOf(mobility);
    const nextMob = MOBILITY_ORDER[(idx + 1) % MOBILITY_ORDER.length];
    setMobility(nextMob);
    void ContextDrawEngine.updateContext({
      mobility: nextMob,
      location: nextMob === 'still' ? 'home' : 'outdoor',
    });
  };

  const handleSwapCompanion = () => {
    MicroSound.tick();
    const curIdx = IP_COMPANIONS.findIndex((c) => c.id === companionId);
    const nextComp = IP_COMPANIONS[(curIdx + 1) % IP_COMPANIONS.length];
    setCompanionId(nextComp.id);
    void persistPatch({ companionId: nextComp.id });
  };

  const handleSwapSticker = () => {
    MicroSound.tick();
    const curIdx = LIFE_STICKERS.findIndex((s) => s.id === stickerId);
    const nextSticker = LIFE_STICKERS[(curIdx + 1) % LIFE_STICKERS.length];
    setStickerId(nextSticker.id);
    void persistPatch({ stickerId: nextSticker.id });
  };

  const handleCloseWithSave = () => {
    void persistPatch({ note: noteText, moodScore });
    onClose();
  };

  const fluidDecorLayer = (
    <>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.fluidBlobUpper,
          {
            width: blobUpperSize,
            height: blobUpperSize,
            borderRadius: blobUpperSize / 2,
          },
          upperBlobStyle,
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.fluidBlobLower,
          {
            width: blobLowerSize,
            height: blobLowerSize,
            borderRadius: blobLowerSize / 2,
          },
          lowerBlobStyle,
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.washRipple,
          {
            width: blobLowerSize * 0.8,
            height: blobLowerSize * 0.8,
            borderRadius: blobLowerSize * 0.4,
            backgroundColor: moodMeta.blobSecondary,
          },
          washRippleStyle,
        ]}
      />
    </>
  );

  return (
    <ScrimlessSheet
      sheetId={sheetId}
      visible={visible}
      onClose={handleCloseWithSave}
      maxHeightRatio={0.82}
      backgroundColor={moodMeta.canvasBg}
      animatedBgStyle={fluidCanvasStyle}
      borderColor="rgba(255, 253, 248, 0.42)"
      grabberColor="rgba(31, 27, 24, 0.28)"
      contentPaddingHorizontal={16}
      backgroundDecor={fluidDecorLayer}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollBody}
      >
        {/* 1. 顶栏：日期标题 + 行动半径微调胶囊 + 收起按钮（保留原罗盘页温润纸墨质感） */}
        <View style={styles.topBar}>
          <View style={styles.topLeft}>
            <Text style={styles.dateHeading}>
              {dateInfo.isToday
                ? `Today · ${dateInfo.weekdayCn}`
                : `${dateInfo.monthDay} · ${dateInfo.weekdayCn}`}
            </Text>
            <Text style={styles.dateCaption}>
              {`拨动罗盘实时调频 · 下拉收起`}
            </Text>
          </View>

          <View style={styles.topRight}>
            <TouchableOpacity
              activeOpacity={0.82}
              onPress={handleCycleMobility}
              style={styles.mobilityGlassPill}
            >
              <Text style={styles.mobilityGlassText}>
                {`◎ ${MOBILITY_LABELS[mobility]}`}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.82}
              onPress={handleCloseWithSave}
              style={styles.closeGlassCircle}
            >
              <CloseGlyph size={14} color="#1F1B18" />
            </TouchableOpacity>
          </View>
        </View>

        {/* 2. 中央情绪舞台：极简电子萌脸（实时变脸与目光跟随） + 情绪大标题 */}
        <View style={styles.moodHeroStage}>
          <MinimalMoodFace
            score={moodScore}
            scoreSV={scoreSV}
            gazeX={gazeX}
            gazeY={gazeY}
            size={128}
          />
          <View style={styles.moodTitleWrap}>
            <View style={styles.moodTitleRow}>
              <Text style={styles.moodEnTitle}>{moodMeta.enLabel}</Text>
              <View style={styles.scoreGlassChip}>
                <Text style={styles.scoreGlassText}>{moodScore}</Text>
              </View>
            </View>
            <Text style={styles.moodZhSub}>
              {`${moodMeta.label} · ${moodMeta.sub}`}
            </Text>
          </View>
        </View>

        {/* 3. 弧形刻度罗盘：左右拨动无缝联动流体心情背景、极简脸与上方未遮暗头图大标题 */}
        <View style={styles.dialContainer}>
          <ArcMoodDial
            value={moodScore}
            onChange={handleDialScoreChange}
            accentColor="#1F1B18"
            externalValueSV={scoreSV}
            canvasMode={true}
            keyboardEnabled={visible}
          />
        </View>

        {/* 4. 底部暖白手账控制卡（保留之前白卡底座，融入天气、随记与 IP/贴纸更换功能） */}
        <View style={styles.creamDockCard}>
          {/* 4.1 随记输入区 */}
          <View style={styles.noteInputBox}>
            <TextInput
              ref={inputRef}
              value={noteText}
              onChangeText={setNoteText}
              onBlur={() => void persistPatch({ note: noteText })}
              placeholder="写下此刻的一句生活切片，留存在今天的手账里…"
              placeholderTextColor="rgba(120, 113, 108, 0.72)"
              multiline
              maxLength={140}
              style={styles.noteInput}
            />
          </View>

          {/* 4.2 今日天气 5 态 SVG 胶囊（轻触同步驱动上方头图第二行 0.7s 翻滚） */}
          <View style={styles.rowHeader}>
            <Text style={styles.rowHeaderLabel}>今日天气</Text>
            <Text style={styles.rowHeaderHint}>
              {WEATHER_PRESETS.find((w) => w.key === weather)?.label || '多云'}
            </Text>
          </View>
          <View style={styles.weatherRow}>
            {WEATHER_PRESETS.map((w) => {
              const active = weather === w.key;
              return (
                <TouchableOpacity
                  key={w.key}
                  activeOpacity={0.82}
                  onPress={() => handleSelectWeather(w.key)}
                  style={[
                    styles.weatherPill,
                    active ? styles.weatherPillActive : styles.weatherPillIdle,
                  ]}
                >
                  <WeatherGlyph
                    weather={w.key}
                    size={13}
                    color={active ? '#FCFAF5' : '#44403C'}
                  />
                  <Text
                    style={[
                      styles.weatherPillText,
                      { color: active ? '#FCFAF5' : '#44403C' },
                    ]}
                  >
                    {w.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* 4.3 守护 IP 与生活贴纸更换栏 */}
          <View style={styles.stickerSwapRow}>
            <View style={styles.stickerPreviewLeft}>
              <View style={styles.ipAvatarBubble}>
                <IpMascotSticker companionId={companion.id} size={36} />
              </View>
              <View
                style={[
                  styles.miniStickerBubble,
                  { backgroundColor: stickerMeta.orbColorLight },
                ]}
              >
                <LifeStickerSvg stickerId={stickerId} size={26} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.companionTitle} numberOfLines={1}>
                  {`${companion.name} · ${stickerMeta.label}`}
                </Text>
                <Text style={styles.companionDesc} numberOfLines={1}>
                  {companion.tagline}
                </Text>
              </View>
            </View>

            <View style={styles.swapBtnsGroup}>
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={handleSwapCompanion}
                style={styles.swapChipBtn}
              >
                <Text style={styles.swapChipText}>换IP</Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={handleSwapSticker}
                style={styles.swapChipBtnPrimary}
              >
                <SwapStickerGlyph size={12} color="#1F1B18" />
                <Text style={styles.swapChipText}>换贴纸</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* 4.4 主操作按钮（今日：撕开盲袋 / 过往日期：保存补记） */}
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={() => {
              MicroSound.success();
              void persistPatch({ note: noteText, moodScore });
              onClose();
              if (onPressOpenPack && dateInfo.isToday) {
                onPressOpenPack();
              }
            }}
            style={styles.confirmBtn}
          >
            <Text style={styles.confirmBtnText}>
              {onPressOpenPack && dateInfo.isToday
                ? '✦ 带着此刻频率，撕开今日卡包'
                : '✦ 保存此刻频率与贴纸'}
            </Text>
            <ArrowRightGlyph size={16} color="#FCFAF5" />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </ScrimlessSheet>
  );
};

const styles = StyleSheet.create({
  scrollBody: {
    paddingBottom: 6,
    zIndex: 5,
  },
  fluidBlobUpper: {
    position: 'absolute',
    top: -70,
    left: -50,
    opacity: 0.54,
    zIndex: 0,
  },
  fluidBlobLower: {
    position: 'absolute',
    bottom: 80,
    right: -60,
    opacity: 0.38,
    zIndex: 0,
  },
  washRipple: {
    position: 'absolute',
    top: '18%',
    alignSelf: 'center',
    zIndex: 0,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
    zIndex: 5,
  },
  topLeft: {
    flex: 1,
    paddingRight: 8,
  },
  dateHeading: {
    fontSize: 20,
    fontWeight: '900',
    color: '#1F1B18',
    letterSpacing: 0.2,
  },
  dateCaption: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(31, 27, 24, 0.66)',
    marginTop: 1,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mobilityGlassPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 253, 248, 0.42)',
    borderWidth: 1,
    borderColor: 'rgba(31, 27, 24, 0.12)',
  },
  mobilityGlassText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#1F1B18',
  },
  closeGlassCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 253, 248, 0.42)',
    borderWidth: 1,
    borderColor: 'rgba(31, 27, 24, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moodHeroStage: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 0,
    marginBottom: 2,
    zIndex: 5,
  },
  moodTitleWrap: {
    alignItems: 'center',
    marginTop: -2,
  },
  moodTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  moodEnTitle: {
    fontSize: 27,
    fontWeight: '900',
    color: '#1F1B18',
    letterSpacing: 0.3,
  },
  scoreGlassChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 253, 248, 0.44)',
  },
  scoreGlassText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#1F1B18',
    fontVariant: ['tabular-nums'],
  },
  moodZhSub: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(31, 27, 24, 0.74)',
    marginTop: 2,
  },
  dialContainer: {
    width: '100%',
    alignItems: 'center',
    marginTop: -4,
    marginBottom: 8,
    zIndex: 5,
  },
  creamDockCard: {
    backgroundColor: '#FCFAF5',
    borderRadius: 24,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    shadowColor: '#1F1B18',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 6,
    zIndex: 6,
  },
  noteInputBox: {
    borderRadius: 14,
    backgroundColor: '#F3EFE6',
    borderWidth: 1,
    borderColor: 'rgba(31, 27, 24, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  noteInput: {
    color: '#1F1B18',
    fontSize: 13,
    lineHeight: 19,
    minHeight: 42,
    textAlignVertical: 'top',
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  rowHeaderLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#57534E',
  },
  rowHeaderHint: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#1F1B18',
  },
  weatherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 12,
  },
  weatherPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7.5,
    borderRadius: 999,
    borderWidth: 1,
  },
  weatherPillActive: {
    backgroundColor: '#1F1B18',
    borderColor: '#1F1B18',
  },
  weatherPillIdle: {
    backgroundColor: '#F3EFE6',
    borderColor: 'rgba(31, 27, 24, 0.08)',
  },
  weatherPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  stickerSwapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 10,
    paddingBottom: 11,
    borderTopWidth: 1,
    borderTopColor: 'rgba(31, 27, 24, 0.08)',
  },
  stickerPreviewLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  ipAvatarBubble: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F3EFE6',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  miniStickerBubble: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -10,
    borderWidth: 2,
    borderColor: '#FCFAF5',
  },
  companionTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#1F1B18',
  },
  companionDesc: {
    fontSize: 10.5,
    color: '#78716C',
    marginTop: 1,
  },
  swapBtnsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  swapChipBtn: {
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#F3EFE6',
    borderWidth: 1,
    borderColor: 'rgba(31, 27, 24, 0.10)',
  },
  swapChipBtnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#EFE6D5',
    borderWidth: 1,
    borderColor: 'rgba(31, 27, 24, 0.14)',
  },
  swapChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1F1B18',
  },
  confirmBtn: {
    height: 46,
    borderRadius: 23,
    backgroundColor: '#1F1B18',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  confirmBtnText: {
    color: '#FCFAF5',
    fontSize: 13.5,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
});
