import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  withSpring,
  interpolate,
  Easing,
  type SharedValue,
} from 'react-native-reanimated';
import { mapScoreToMoodMeta } from '../../services/ContextDrawEngine';

type MoodArtKey = 'anxious' | 'tired' | 'calm' | 'curious' | 'happy';

const MOOD_KEYS: MoodArtKey[] = ['anxious', 'tired', 'calm', 'curious', 'happy'];

const FACE_LAYERS: Record<MoodArtKey, { base: any; eyes: any }> = {
  anxious: {
    base: require('../../../assets/mood/face_anxious_base.png'),
    eyes: require('../../../assets/mood/face_anxious_eyes.png'),
  },
  tired: {
    base: require('../../../assets/mood/face_tired_base.png'),
    eyes: require('../../../assets/mood/face_tired_eyes.png'),
  },
  calm: {
    base: require('../../../assets/mood/face_calm_base.png'),
    eyes: require('../../../assets/mood/face_calm_eyes.png'),
  },
  curious: {
    base: require('../../../assets/mood/face_curious_base.png'),
    eyes: require('../../../assets/mood/face_curious_eyes.png'),
  },
  happy: {
    base: require('../../../assets/mood/face_happy_base.png'),
    eyes: require('../../../assets/mood/face_happy_eyes.png'),
  },
};

const BADGE_ASSETS: Record<MoodArtKey, any> = {
  anxious: require('../../../assets/mood/badge_anxious.png'),
  tired: require('../../../assets/mood/badge_tired.png'),
  calm: require('../../../assets/mood/badge_calm.png'),
  curious: require('../../../assets/mood/badge_curious.png'),
  happy: require('../../../assets/mood/badge_happy.png'),
};

interface MoodArtworkLayerProps {
  moodKey: MoodArtKey;
  isActive: boolean;
  width: number;
  height: number;
  eyesAnimStyle: any;
  baseAnimStyle: any;
}

const MoodArtworkLayer: React.FC<MoodArtworkLayerProps> = ({
  moodKey,
  isActive,
  width,
  height,
  eyesAnimStyle,
  baseAnimStyle,
}) => {
  const opacitySV = useSharedValue(isActive ? 1 : 0);
  const scaleSV = useSharedValue(isActive ? 1 : 0.92);

  useEffect(() => {
    opacitySV.value = withTiming(isActive ? 1 : 0, {
      duration: 280,
      easing: Easing.out(Easing.cubic),
    });
    scaleSV.value = withSpring(isActive ? 1 : 0.92, {
      damping: 16,
      stiffness: 200,
    });
  }, [isActive]);

  const layerStyle = useAnimatedStyle(() => ({
    opacity: opacitySV.value,
    transform: [{ scale: scaleSV.value }],
  }));

  const assets = FACE_LAYERS[moodKey];

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { alignItems: 'center', justifyContent: 'center' },
        layerStyle,
      ]}
    >
      {/* 腮红与嘴型基础层：带轻微视差跟随与呼吸 */}
      <Animated.View style={[{ width, height, position: 'absolute' }, baseAnimStyle]}>
        <Image
          source={assets.base}
          style={{ width, height }}
          contentFit="contain"
          transition={0}
        />
      </Animated.View>

      {/* 独立眼睛层：实时追踪目光 + 自然眨眼 + 好奇星光微脉动 */}
      <Animated.View style={[{ width, height, position: 'absolute' }, eyesAnimStyle]}>
        <Image
          source={assets.eyes}
          style={{ width, height }}
          contentFit="contain"
          transition={0}
        />
      </Animated.View>
    </Animated.View>
  );
};

interface MinimalMoodFaceProps {
  score: number; // 0..100
  scoreSV?: SharedValue<number>;
  gazeX?: SharedValue<number>; // -1..1
  gazeY?: SharedValue<number>; // -1..1
  size?: number;
}

/**
 * 极简电子萌脸（双层实拍透明分离素材 + 60/120fps 活体微动效）：
 * - 100% 保留用户提供的原图五官比例与手绘/磨砂质感
 * - 独立分离 eyes.png 与 base.png，在连续液态背景上叠加：
 *   1. 双层视差目光追踪（01-rm11-01）
 *   2. 定时自然眨眼（含偶发轻快双眨眼，困倦态慢眨眼）
 *   3. 五档专属情绪性格微动效（委屈轻颤 / 疲惫深呼气 / 平静慢呼吸 / 好奇歪头星眸脉动 / 元气雀跃弹跳）
 *   4. 切档时的 280ms 丝滑淡入淡出 + 果冻微形变
 */
export const MinimalMoodFace: React.FC<MinimalMoodFaceProps> = ({
  score,
  scoreSV,
  gazeX,
  gazeY,
  size = 240,
}) => {
  const s = Math.max(0, Math.min(100, score));
  const meta = mapScoreToMoodMeta(s);
  const moodKey: MoodArtKey =
    meta.mood === 'anxious' ||
    meta.mood === 'tired' ||
    meta.mood === 'calm' ||
    meta.mood === 'curious' ||
    meta.mood === 'happy'
      ? meta.mood
      : 'calm';

  const stageW = Math.round(size * 1.42);
  const stageH = Math.round(stageW * (280 / 500));

  const breathSV = useSharedValue(0);
  const personalitySV = useSharedValue(0);
  const blinkScaleYSV = useSharedValue(1);
  const squishSV = useSharedValue(1);
  const moodCodeSV = useSharedValue(MOOD_KEYS.indexOf(moodKey));

  const localGazeX = useSharedValue(0);
  const localGazeY = useSharedValue(0);
  const activeGazeX = gazeX || localGazeX;
  const activeGazeY = gazeY || localGazeY;

  // 基础柔和呼吸循环
  useEffect(() => {
    breathSV.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 2100, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 2100, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
  }, []);

  // 按当前情绪切换专属活体性格循环 + 果冻 Q 弹切档反馈
  useEffect(() => {
    moodCodeSV.value = MOOD_KEYS.indexOf(moodKey);

    squishSV.value = withSequence(
      withTiming(0.94, { duration: 85, easing: Easing.out(Easing.quad) }),
      withSpring(1, { damping: 11, stiffness: 230 })
    );

    if (moodKey === 'anxious') {
      // 委屈炸毛：轻柔小幅紧张微颤
      personalitySV.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 190, easing: Easing.inOut(Easing.sin) }),
          withTiming(-1, { duration: 190, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 900, easing: Easing.out(Easing.quad) })
        ),
        -1,
        false
      );
    } else if (moodKey === 'tired') {
      // 疲惫没电：慢节奏深呼吸微沉
      personalitySV.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 2400, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      );
    } else if (moodKey === 'curious') {
      // 好奇冒泡：俏皮歪头轻摆 + 眼神星光脉动
      personalitySV.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.sin) }),
          withTiming(-1, { duration: 1700, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      );
    } else if (moodKey === 'happy') {
      // 元气雀跃：轻快节奏小弹跳
      personalitySV.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 480, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: 520, easing: Easing.inOut(Easing.quad) })
        ),
        -1,
        true
      );
    } else {
      // calm：温润舒缓漂浮
      personalitySV.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 2200, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      );
    }
  }, [moodKey]);

  // 定时自然眨眼（含 25% 概率轻快双眨眼，tired 慢眨眼，happy 笑眼保持弯月不眨）
  useEffect(() => {
    if (moodKey === 'happy') {
      blinkScaleYSV.value = 1;
      return;
    }

    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;
    const isSleepy = moodKey === 'tired';
    const halfDur = isSleepy ? 120 : 72;

    const scheduleBlink = () => {
      const waitMs = isSleepy
        ? 3800 + Math.random() * 1800
        : 2800 + Math.random() * 2200;
      timeoutId = setTimeout(() => {
        if (cancelled) return;
        const doDouble = !isSleepy && Math.random() < 0.25;
        if (doDouble) {
          blinkScaleYSV.value = withSequence(
            withTiming(0.08, { duration: halfDur, easing: Easing.out(Easing.quad) }),
            withTiming(1, { duration: halfDur, easing: Easing.in(Easing.quad) }),
            withTiming(1, { duration: 95 }),
            withTiming(0.08, { duration: halfDur, easing: Easing.out(Easing.quad) }),
            withTiming(1, { duration: halfDur, easing: Easing.in(Easing.quad) })
          );
        } else {
          blinkScaleYSV.value = withSequence(
            withTiming(0.08, { duration: halfDur, easing: Easing.out(Easing.quad) }),
            withTiming(1, { duration: halfDur + 12, easing: Easing.in(Easing.quad) })
          );
        }
        scheduleBlink();
      }, waitMs);
    };

    scheduleBlink();
    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [moodKey]);

  // 整体容器微动效（融合情绪性格姿态 + 果冻回弹）
  const containerMotionStyle = useAnimatedStyle(() => {
    const code = moodCodeSV.value;
    const p = personalitySV.value;
    const floatY = interpolate(breathSV.value, [0, 1], [3, -3]);

    let extraX = 0;
    let extraY = 0;
    let extraTilt = 0;
    let extraScaleX = 1;
    let extraScaleY = 1;

    if (code === 0) {
      // anxious: 委屈微颤
      extraX = p * 1.8;
    } else if (code === 1) {
      // tired: 缓慢深沉呼气下垂
      extraY = p * 4.5;
      extraScaleY = 1 - p * 0.025;
    } else if (code === 3) {
      // curious: 俏皮歪头
      extraTilt = p * 3.2;
    } else if (code === 4) {
      // happy: 雀跃微弹跳
      extraY = -p * 6;
      extraScaleX = 1 - p * 0.022;
      extraScaleY = 1 + p * 0.028;
    }

    const headTilt = activeGazeX.value * 2.4 + extraTilt;
    const scaleX = interpolate(squishSV.value, [0.94, 1], [1.05, 1]) * extraScaleX;
    const scaleY = squishSV.value * extraScaleY;

    return {
      transform: [
        { translateX: extraX },
        { translateY: floatY + extraY },
        { rotateZ: `${headTilt}deg` },
        { scaleX },
        { scaleY },
      ],
    };
  });

  // 腮红与嘴型基础层：轻微视差偏移
  const baseAnimStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: activeGazeX.value * 5 },
      { translateY: activeGazeY.value * 3 },
    ],
  }));

  // 眼睛层：更强目光追踪视差 + 自然眨眼 + 好奇态微脉动
  const eyesAnimStyle = useAnimatedStyle(() => {
    const maxX = Math.max(10, size * 0.055);
    const maxY = Math.max(6, size * 0.036);
    const tx = Math.max(-maxX, Math.min(maxX, activeGazeX.value * maxX));
    const ty = Math.max(-maxY, Math.min(maxY, activeGazeY.value * maxY));
    const curiousPulse =
      moodCodeSV.value === 3 ? 1 + Math.abs(personalitySV.value) * 0.04 : 1;

    return {
      transform: [
        { translateX: tx },
        { translateY: ty },
        { scaleX: curiousPulse },
        { scaleY: blinkScaleYSV.value * curiousPulse },
      ],
    };
  });

  void scoreSV;

  return (
    <View style={[styles.root, { width: stageW, height: stageH }]}>
      <Animated.View style={[styles.faceStage, { width: stageW, height: stageH }, containerMotionStyle]}>
        {MOOD_KEYS.map((key) => (
          <MoodArtworkLayer
            key={key}
            moodKey={key}
            isActive={key === moodKey}
            width={stageW}
            height={stageH}
            baseAnimStyle={baseAnimStyle}
            eyesAnimStyle={eyesAnimStyle}
          />
        ))}
      </Animated.View>
    </View>
  );
};

interface MiniMoodFaceProps {
  score?: number;
  size?: number;
  isToday?: boolean;
}

/**
 * 极简圆角情绪徽章（直接使用用户提供的 6 枚圆形贴纸裁切透明 PNG）
 */
export const MiniMoodFace: React.FC<MiniMoodFaceProps> = ({
  score,
  size = 34,
  isToday = false,
}) => {
  if (score === undefined || score === null) {
    return (
      <View
        style={[
          styles.emptyTile,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
          },
        ]}
      >
        <View
          style={{
            width: size * 0.34,
            height: size * 0.34,
            borderRadius: size * 0.17,
            borderWidth: 1.5,
            borderColor: 'rgba(120, 113, 108, 0.35)',
          }}
        />
      </View>
    );
  }

  const meta = mapScoreToMoodMeta(score);
  const moodKey: MoodArtKey =
    meta.mood === 'anxious' ||
    meta.mood === 'tired' ||
    meta.mood === 'calm' ||
    meta.mood === 'curious' ||
    meta.mood === 'happy'
      ? meta.mood
      : 'calm';

  return (
    <View
      style={[
        styles.filledBadgeWrap,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: isToday ? 2 : 0,
          borderColor: isToday ? '#1F1B18' : 'transparent',
          padding: isToday ? 1.5 : 0,
        },
      ]}
    >
      <Image
        source={BADGE_ASSETS[moodKey]}
        style={{ width: '100%', height: '100%' }}
        contentFit="contain"
        transition={180}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  faceStage: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTile: {
    backgroundColor: 'rgba(120, 113, 108, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filledBadgeWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
