import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from 'react-native';
import Svg, {
  Defs,
  RadialGradient,
  LinearGradient as SvgLinearGradient,
  Stop,
  Path,
  Circle,
  Ellipse,
  G,
} from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  withSpring,
  cancelAnimation,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import {
  INTENSITY_LABELS,
  LING_MOOD_ORDER,
  LING_MOOD_SPECS,
  getLingMoodSpec,
  type LingMoodId,
  type MoodIntensityLevel,
} from '../types/mood';
import { useMotionAndRender } from '../hooks/useMotionAndRender';
import { MicroSound } from '../services/MicroSoundService';

interface LingMoodStampProps {
  moodId: LingMoodId;
  intensity: MoodIntensityLevel;
  onChangeMood: (moodId: LingMoodId, intensity: MoodIntensityLevel) => void;
  onPressDrawPack?: () => void;
  drawButtonLabel?: string;
  compact?: boolean;
}

/**
 * 扁平微光版「灵 (Ling)」SVG 表情立绘（严格无嘴，纯靠发光双眸、斗篷姿态、胸口星芒与星泪传达情绪）
 */
const LingFlatAvatarSvg: React.FC<{
  moodId: LingMoodId;
  intensity: MoodIntensityLevel;
  width: number;
  height: number;
}> = ({ moodId, intensity, width, height }) => {
  const spec = getLingMoodSpec(moodId);

  // 随强度微调眼眸开合/弯曲幅度
  const starScale = 0.88 + intensity * 0.14;
  const bodyRise = moodId === 'bright' ? -intensity * 3 : moodId === 'tired' ? intensity * 3 : 0;

  const renderGlowingEyes = () => {
    const eyeFill = spec.eyeGlowHex;

    if (moodId === 'bright') {
      // 弯弯月牙发光眼 (^ ^)
      const curveLift = 11 + intensity * 3.5;
      const strokeW = 6.5 + intensity * 0.8;
      return (
        <G>
          <Path
            d={`M 118 112 Q 132 ${112 - curveLift} 146 112`}
            fill="none"
            stroke={eyeFill}
            strokeWidth={strokeW}
            strokeLinecap="round"
          />
          <Path
            d={`M 174 112 Q 188 ${112 - curveLift} 202 112`}
            fill="none"
            stroke={eyeFill}
            strokeWidth={strokeW}
            strokeLinecap="round"
          />
          {intensity === 2 && (
            <>
              <Circle cx="110" cy="122" r="3" fill="#FFFBEB" opacity={0.75} />
              <Circle cx="210" cy="122" r="3" fill="#FFFBEB" opacity={0.75} />
            </>
          )}
        </G>
      );
    }

    if (moodId === 'tired') {
      // 半眯低电量发光眼
      const eyeRy = intensity === 0 ? 9 : intensity === 1 ? 5.5 : 3.2;
      const eyeY = 114 + intensity * 2;
      return (
        <G>
          <Ellipse cx="132" cy={eyeY} rx="12" ry={eyeRy} fill={eyeFill} />
          <Ellipse cx="188" cy={eyeY} rx="12" ry={eyeRy} fill={eyeFill} />
          {/* 轻垂上眼睑阴影 */}
          <Path
            d={`M 117 ${eyeY - eyeRy - 2} Q 132 ${eyeY - eyeRy + 4} 147 ${eyeY - eyeRy - 2}`}
            fill="none"
            stroke="#1D1A2B"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <Path
            d={`M 173 ${eyeY - eyeRy - 2} Q 188 ${eyeY - eyeRy + 4} 203 ${eyeY - eyeRy - 2}`}
            fill="none"
            stroke="#1D1A2B"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
        </G>
      );
    }

    if (moodId === 'tender') {
      // 委屈/有点闷：微八字垂眼 + 强烈时落下一颗发光星泪（呼应 心情.mp4 00:11）
      const tilt = 4 + intensity * 2.5;
      return (
        <G>
          <Ellipse
            cx="132"
            cy="112"
            rx="10.5"
            ry={13 - intensity * 1.5}
            transform={`rotate(${-10 - intensity * 4} 132 112)`}
            fill={eyeFill}
          />
          <Ellipse
            cx="188"
            cy="112"
            rx="10.5"
            ry={13 - intensity * 1.5}
            transform={`rotate(${10 + intensity * 4} 188 112)`}
            fill={eyeFill}
          />
          {/* 轻柔八字眉影 */}
          <Path
            d={`M 118 ${97 + tilt * 0.4} L 143 ${92}`}
            stroke="#3A79BD"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity={0.55 + intensity * 0.2}
          />
          <Path
            d={`M 202 ${97 + tilt * 0.4} L 177 ${92}`}
            stroke="#3A79BD"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity={0.55 + intensity * 0.2}
          />
          {intensity >= 1 && (
            <Path
              d={
                intensity === 2
                  ? 'M 119 128 C 113 139 112 146 119 149 C 126 146 125 139 119 128 Z'
                  : 'M 121 127 C 117 134 117 138 121 140 C 125 138 125 134 121 127 Z'
              }
              fill="#BAE6FD"
              opacity={intensity === 2 ? 0.95 : 0.7}
            />
          )}
        </G>
      );
    }

    // calm: 标志性静谧圆润发光双眸
    const ry = 13 + intensity * 1.5;
    return (
      <G>
        <Ellipse cx="132" cy="110" rx="10.5" ry={ry} fill={eyeFill} />
        <Ellipse cx="188" cy="110" rx="10.5" ry={ry} fill={eyeFill} />
      </G>
    );
  };

  return (
    <Svg width={width} height={height} viewBox="0 0 320 220">
      <Defs>
        <RadialGradient id="lingAura" cx="50%" cy="56%" r="55%">
          <Stop offset="0%" stopColor={spec.stampColor} stopOpacity="0.34" />
          <Stop offset="100%" stopColor={spec.stampColor} stopOpacity="0" />
        </RadialGradient>
        <SvgLinearGradient id="lingCloak" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor={spec.stampColor} stopOpacity="1" />
          <Stop offset="100%" stopColor={spec.stampColor} stopOpacity="0.86" />
        </SvgLinearGradient>
        <RadialGradient id="lingFaceGlow" cx="50%" cy="46%" r="55%">
          <Stop offset="0%" stopColor="#3B3154" stopOpacity="1" />
          <Stop offset="65%" stopColor="#1E1B2E" stopOpacity="1" />
          <Stop offset="100%" stopColor="#13111E" stopOpacity="1" />
        </RadialGradient>
        <RadialGradient id="chestStarGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0%" stopColor="#FFF7D6" stopOpacity="1" />
          <Stop offset="55%" stopColor="#F5C443" stopOpacity="0.85" />
          <Stop offset="100%" stopColor="#F5C443" stopOpacity="0" />
        </RadialGradient>
      </Defs>

      {/* 柔和氛围底光 */}
      <Ellipse cx="160" cy="130" rx="140" ry="90" fill="url(#lingAura)" />

      {/* 「灵」标志性大圆拱斗篷身躯（复用 心情.mp4 扁平满幅角色视觉语言） */}
      <G transform={`translate(0, ${bodyRise})`}>
        <Path
          d="M 40 228 C 44 128 74 34 160 34 C 246 34 276 128 280 228 Z"
          fill="url(#lingCloak)"
        />
        {/* 轻微破旧织布褶皱高光弧线，呼应灵的斗篷设定 */}
        <Path
          d="M 68 226 C 72 178 86 154 96 142"
          fill="none"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <Path
          d="M 252 226 C 248 178 234 154 224 142"
          fill="none"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="4"
          strokeLinecap="round"
        />

        {/* 兜帽内宇宙深紫面庞 */}
        <Ellipse cx="160" cy="112" rx="64" ry="52" fill="url(#lingFaceGlow)" />
        {/* 极细星尘内环 */}
        <Ellipse
          cx="160"
          cy="112"
          rx="62"
          ry="50"
          fill="none"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="1.5"
        />

        {/* 无嘴，仅靠两只发光双眸传情 */}
        {renderGlowingEyes()}

        {/* 胸口温润金色四角星芒（随情绪强度脉动放大） */}
        <G transform={`translate(160, 186) scale(${starScale})`}>
          <Circle cx="0" cy="0" r="22" fill="url(#chestStarGlow)" opacity={0.62} />
          <Path
            d="M 0 -13 L 3.4 -3.4 L 13 0 L 3.4 3.4 L 0 13 L -3.4 3.4 L -13 0 L -3.4 -3.4 Z"
            fill="#FFF7D6"
          />
        </G>
      </G>
    </Svg>
  );
};

/**
 * LIFE PACK V3.0 — 「灵」邮票式情绪滑杆组件（参考 心情.mp4）
 * - 顶部带邮票齿孔装饰，像从桌面轻巧探出的一张情绪邮票
 * - 切换心情或轻滑「轻柔 / 平常 / 强烈」，实时联动首页整个桌面氛围色过渡与今日盲盒池
 */
export const LingMoodStamp: React.FC<LingMoodStampProps> = ({
  moodId,
  intensity,
  onChangeMood,
  onPressDrawPack,
  drawButtonLabel = '按此刻心情 · 拆开今日卡包',
  compact = false,
}) => {
  const { reduceMotion } = useMotionAndRender();
  const spec = getLingMoodSpec(moodId);

  const floatY = useSharedValue(0);
  const thumbPos = useSharedValue(intensity);

  useEffect(() => {
    thumbPos.value = withSpring(intensity, { damping: 18, stiffness: 220 });
  }, [intensity]);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(floatY);
      floatY.value = 0;
      return;
    }
    floatY.value = withRepeat(
      withSequence(
        withTiming(-3.5, { duration: 2400, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 2400, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      true
    );
    return () => cancelAnimation(floatY);
  }, [reduceMotion]);

  const avatarAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatY.value }],
  }));

  const triggerSelect = (nextMood: LingMoodId, nextIntensity: MoodIntensityLevel) => {
    MicroSound.tick();
    if (Platform.OS !== 'web') {
      try {
        void Haptics.selectionAsync();
      } catch {}
    }
    onChangeMood(nextMood, nextIntensity);
  };

  const thumbPercent = intensity === 0 ? '8%' : intensity === 1 ? '50%' : '92%';
  const fillPercent = intensity === 0 ? '8%' : intensity === 1 ? '50%' : '92%';

  return (
    <View style={styles.stampOuter}>
      {/* 顶部邮票锯齿微点装饰 */}
      <View style={styles.perforationRow} pointerEvents="none">
        {Array.from({ length: 13 }).map((_, idx) => (
          <View key={idx} style={styles.perfNotch} />
        ))}
      </View>

      {/* 上半部：扁平微光「灵」邮票视觉舞台 */}
      <View
        style={[
          styles.stampArtWell,
          {
            backgroundColor: spec.stampSurfaceTint,
            height: compact ? 154 : 196,
          },
        ]}
      >
        <View style={styles.stampTopLabelRow}>
          <View style={styles.spiritTagPill}>
            <Text style={styles.spiritTagText}>灵 · LING</Text>
          </View>
          <Text style={styles.stampDateCode}>MOOD STAMP</Text>
        </View>

        <Animated.View style={[styles.avatarWrap, avatarAnimStyle]}>
          <LingFlatAvatarSvg
            moodId={moodId}
            intensity={intensity}
            width={compact ? 220 : 276}
            height={compact ? 148 : 186}
          />
        </Animated.View>
      </View>

      {/* 下半部：深邃精致情绪调音控制台（直接呼应 心情.mp4 暗黑质感交互底舱） */}
      <View style={styles.controlDeck}>
        {/* 情绪 4 选 1 轻胶囊 */}
        <View style={styles.moodPillRow}>
          {LING_MOOD_ORDER.map((id) => {
            const m = LING_MOOD_SPECS[id];
            const active = id === moodId;
            return (
              <TouchableOpacity
                key={id}
                onPress={() => triggerSelect(id, intensity)}
                activeOpacity={0.8}
                style={[
                  styles.moodChip,
                  active && {
                    backgroundColor: 'rgba(255,255,255,0.14)',
                    borderColor: m.stampColor,
                  },
                ]}
              >
                <View style={[styles.moodDot, { backgroundColor: m.stampColor }]} />
                <Text
                  style={[
                    styles.moodChipText,
                    active && { color: '#FFFFFF', fontWeight: '700' },
                  ]}
                >
                  {m.shortLabel}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 衬线感情绪提问标题（参考 心情.mp4 "How happy are you feeling?"） */}
        <Text style={styles.questionHeadline}>
          此刻的你，有几分{' '}
          <Text style={{ color: spec.stampColor }}>{spec.questionWord}</Text> ？
        </Text>

        {/* 三档丝滑情绪强度滑杆（轻柔 / 平常 / 强烈） */}
        <View style={styles.sliderSection}>
          <View style={styles.sliderTrackWrap}>
            <View style={styles.sliderTrackBg} />
            <View
              style={[
                styles.sliderTrackFill,
                { width: fillPercent as any, backgroundColor: spec.stampColor },
              ]}
            />
            <View
              style={[
                styles.sliderThumbHalo,
                {
                  left: thumbPercent as any,
                  backgroundColor: `${spec.stampColor}36`,
                },
              ]}
            >
              <View
                style={[styles.sliderThumbCore, { backgroundColor: spec.stampColor }]}
              />
            </View>

            {/* 三个大热区触控点，确保单手轻点精准切换 */}
            <View style={styles.sliderHitRow}>
              {([0, 1, 2] as MoodIntensityLevel[]).map((lvl) => (
                <TouchableOpacity
                  key={lvl}
                  style={styles.sliderHitZone}
                  activeOpacity={0.9}
                  onPress={() => triggerSelect(moodId, lvl)}
                  accessibilityLabel={`心情强度 ${INTENSITY_LABELS[lvl]}`}
                />
              ))}
            </View>
          </View>

          <View style={styles.intensityLabelsRow}>
            {([0, 1, 2] as MoodIntensityLevel[]).map((lvl) => {
              const active = lvl === intensity;
              return (
                <TouchableOpacity
                  key={lvl}
                  onPress={() => triggerSelect(moodId, lvl)}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.intensityLabel,
                      active && { color: '#FFFFFF', fontWeight: '700' },
                    ]}
                  >
                    {INTENSITY_LABELS[lvl]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* 匹配的盲盒卡池低语 */}
        <View style={styles.poolMetaBox}>
          <Text style={[styles.poolTitle, { color: spec.stampColor }]}>
            ✦ 已调频至：{spec.poolName}
          </Text>
          <Text style={styles.poolWhisper} numberOfLines={2}>
            {spec.whisperByIntensity[intensity]}
          </Text>
        </View>

        {onPressDrawPack && (
          <TouchableOpacity
            style={styles.nextBtn}
            onPress={onPressDrawPack}
            activeOpacity={0.86}
          >
            <Text style={styles.nextBtnText}>{drawButtonLabel}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  stampOuter: {
    width: '100%',
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: '#121318',
    shadowColor: '#0B0C12',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.22,
    shadowRadius: 32,
    elevation: 14,
    position: 'relative',
  },
  perforationRow: {
    position: 'absolute',
    top: -5,
    left: 14,
    right: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  perfNotch: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(0,0,0,0.08)',
  },
  stampArtWell: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'hidden',
    position: 'relative',
  },
  stampTopLabelRow: {
    position: 'absolute',
    top: 14,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 4,
  },
  spiritTagPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 19, 24, 0.08)',
  },
  spiritTagText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: 'rgba(18, 19, 24, 0.72)',
  },
  stampDateCode: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: 'rgba(18, 19, 24, 0.42)',
  },
  avatarWrap: {
    marginBottom: -10,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  controlDeck: {
    backgroundColor: '#121318',
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 18,
    gap: 13,
  },
  moodPillRow: {
    flexDirection: 'row',
    gap: 6,
  },
  moodChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 32,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  moodDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 4,
  },
  moodChipText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.68)',
  },
  questionHeadline: {
    fontSize: 19,
    fontWeight: '700',
    color: '#FAFAF9',
    textAlign: 'center',
    letterSpacing: 0.2,
    marginTop: 2,
  },
  sliderSection: {
    gap: 8,
    paddingHorizontal: 6,
  },
  sliderTrackWrap: {
    height: 34,
    justifyContent: 'center',
    position: 'relative',
  },
  sliderTrackBg: {
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.16)',
    width: '100%',
  },
  sliderTrackFill: {
    position: 'absolute',
    left: 0,
    height: 3,
    borderRadius: 2,
  },
  sliderThumbHalo: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderRadius: 15,
    marginLeft: -15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sliderThumbCore: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  sliderHitRow: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
  },
  sliderHitZone: {
    flex: 1,
    height: '100%',
  },
  intensityLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  intensityLabel: {
    fontSize: 11.5,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.48)',
  },
  poolMetaBox: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 10,
    gap: 3,
  },
  poolTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  poolWhisper: {
    fontSize: 12,
    lineHeight: 17.5,
    color: 'rgba(255,255,255,0.74)',
  },
  nextBtn: {
    height: 48,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  nextBtnText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#121318',
    letterSpacing: 0.3,
  },
});
