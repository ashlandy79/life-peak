import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, {
  Defs,
  RadialGradient,
  LinearGradient as SvgLinearGradient,
  Stop,
  Circle,
  Ellipse,
  Path,
  G,
} from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  withSpring,
  Easing,
} from 'react-native-reanimated';

interface VinylCatMascotProps {
  /** 0..100 情绪/能量值，驱动实时连续变脸与软胶材质配色 */
  score: number;
  size?: number;
  reduceMotion?: boolean;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.min(1, Math.max(0, t));
}

function getVinylPalette(score: number): {
  light: string;
  mid: string;
  deep: string;
  earInner: string;
  aura: string;
  eyeIris: string;
} {
  if (score <= 20) {
    // 炸毛橙红软胶（致敬参考图高张力橘红猫）
    return {
      light: '#FF7A2F',
      mid: '#EA4514',
      deep: '#8F1908',
      earInner: '#5E1106',
      aura: '#F97316',
      eyeIris: '#D9E554',
    };
  }
  if (score <= 40) {
    // 暮紫低电量软胶
    return {
      light: '#A594F9',
      mid: '#6D5BD0',
      deep: '#31266E',
      earInner: '#241B52',
      aura: '#A78BFA',
      eyeIris: '#C4B5FD',
    };
  }
  if (score <= 60) {
    // 冰川青放空软胶
    return {
      light: '#7CE8FF',
      mid: '#2E99BD',
      deep: '#103D54',
      earInner: '#0C2D40',
      aura: '#7CE8FF',
      eyeIris: '#E0F7FF',
    };
  }
  if (score <= 80) {
    // 薄荷好奇软胶
    return {
      light: '#6EE7B7',
      mid: '#16A378',
      deep: '#0A4B38',
      earInner: '#08382B',
      aura: '#34D399',
      eyeIris: '#D1FAE5',
    };
  }
  // 香槟金满电软胶
  return {
    light: '#FDE68A',
    mid: '#E5A93B',
    deep: '#7A490A',
    earInner: '#593306',
    aura: '#E6C98B',
    eyeIris: '#FEF9C3',
  };
}

/**
 * 暗夜潮玩软胶盲盒小猫主精灵：
 * - 立体绒面软胶质感渐变 + 顶部冷光高光 + 底部展柜倒影
 * - 根据 0..100 分值平滑形变眉毛、眼神、嘴型、耳朵角度与呼吸动态
 */
export const VinylCatMascot: React.FC<VinylCatMascotProps> = ({
  score,
  size = 196,
  reduceMotion = false,
}) => {
  const palette = getVinylPalette(score);
  const floatY = useSharedValue(0);
  const breathScale = useSharedValue(1);
  const tilt = useSharedValue(0);
  const popScale = useSharedValue(1);

  const bucket = score <= 20 ? 0 : score <= 40 ? 1 : score <= 60 ? 2 : score <= 80 ? 3 : 4;

  // 跨情绪档位时触发一次清脆的 Q 弹软胶微回弹
  useEffect(() => {
    if (reduceMotion) return;
    popScale.value = withSequence(
      withTiming(1.06, { duration: 110, easing: Easing.out(Easing.quad) }),
      withSpring(1, { damping: 10, stiffness: 220 })
    );
  }, [bucket, reduceMotion]);

  // 随情绪档位切换呼吸节奏（炸毛微抖 / 低电慢漂 / 满电雀跃）
  useEffect(() => {
    if (reduceMotion) {
      floatY.value = 0;
      breathScale.value = 1;
      tilt.value = 0;
      return;
    }

    if (bucket === 0) {
      // 炸毛态：轻微愤怒抖动
      floatY.value = withRepeat(
        withSequence(
          withTiming(-2, { duration: 180 }),
          withTiming(1, { duration: 180 })
        ),
        -1,
        true
      );
      tilt.value = withRepeat(
        withSequence(
          withTiming(-2.2, { duration: 140 }),
          withTiming(2.2, { duration: 140 })
        ),
        -1,
        true
      );
      breathScale.value = withRepeat(
        withSequence(
          withTiming(1.025, { duration: 500 }),
          withTiming(0.99, { duration: 500 })
        ),
        -1,
        true
      );
    } else if (bucket === 4) {
      // 满电态：轻快弹性悬浮
      floatY.value = withRepeat(
        withSequence(
          withTiming(-9, { duration: 900, easing: Easing.inOut(Easing.quad) }),
          withTiming(0, { duration: 900, easing: Easing.inOut(Easing.quad) })
        ),
        -1,
        true
      );
      tilt.value = withRepeat(
        withSequence(
          withTiming(3.2, { duration: 1100, easing: Easing.inOut(Easing.sin) }),
          withTiming(-3.2, { duration: 1100, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      );
      breathScale.value = withRepeat(
        withSequence(
          withTiming(1.03, { duration: 900 }),
          withTiming(0.985, { duration: 900 })
        ),
        -1,
        true
      );
    } else {
      // 柔和呼吸漂浮
      const period = bucket === 1 ? 2600 : bucket === 2 ? 2100 : 1500;
      floatY.value = withRepeat(
        withSequence(
          withTiming(-5, { duration: period, easing: Easing.inOut(Easing.sin) }),
          withTiming(2, { duration: period, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      );
      tilt.value = withTiming(bucket === 3 ? -3.5 : 0, { duration: 320 });
      breathScale.value = withRepeat(
        withSequence(
          withTiming(1.02, { duration: period }),
          withTiming(0.99, { duration: period })
        ),
        -1,
        true
      );
    }
  }, [bucket, reduceMotion]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: floatY.value },
      { scale: breathScale.value * popScale.value },
      { rotateZ: `${tilt.value}deg` },
    ],
  }));

  // 根据 0..100 连续插值五官形态
  const norm = Math.min(1, Math.max(0, score / 100));
  // 耳朵倾角：低分压耳，高分竖耳
  const earDroop = score <= 40 ? lerp(8, 12, score / 40) : lerp(12, 0, (score - 40) / 60);
  // 嘴角弯曲控制点 Y：0分向下撇嘴(132)，50分平直(140)，100分大笑(154)
  const mouthCtrlY = lerp(129, 152, norm);
  const mouthEndY = lerp(144, 138, norm);

  return (
    <View style={[styles.wrapper, { width: size, height: size }]}>
      {/* 展柜底部柔和投影 */}
      <View
        style={[
          styles.floorShadow,
          {
            width: size * 0.56,
            height: size * 0.1,
            backgroundColor: palette.aura,
          },
        ]}
      />

      <Animated.View style={[animStyle, { width: size, height: size }]}>
        <Svg width={size} height={size} viewBox="0 0 220 220">
          <Defs>
            {/* 软胶主体 3D 球面光影渐变 */}
            <RadialGradient id="catVinylBody" cx="38%" cy="30%" rx="66%" ry="68%">
              <Stop offset="0%" stopColor={palette.light} />
              <Stop offset="55%" stopColor={palette.mid} />
              <Stop offset="100%" stopColor={palette.deep} />
            </RadialGradient>

            {/* 顶部亚克力/绒面柔光反射 */}
            <RadialGradient id="catTopSheen" cx="50%" cy="22%" rx="48%" ry="28%">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </RadialGradient>

            {/* 背后氛围能量环 */}
            <RadialGradient id="catAuraBg" cx="50%" cy="50%" rx="50%" ry="50%">
              <Stop offset="0%" stopColor={palette.aura} stopOpacity="0.34" />
              <Stop offset="65%" stopColor={palette.aura} stopOpacity="0.08" />
              <Stop offset="100%" stopColor={palette.aura} stopOpacity="0" />
            </RadialGradient>

            {/* 左/右耳立体渐变 */}
            <SvgLinearGradient id="earGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor={palette.light} />
              <Stop offset="100%" stopColor={palette.deep} />
            </SvgLinearGradient>
          </Defs>

          {/* 1. 展柜氛围光环 */}
          <Circle cx="110" cy="112" r="102" fill="url(#catAuraBg)" />

          {/* 2. 左右立体软胶猫耳（随情绪压耳/竖耳） */}
          <G transform={`rotate(${-earDroop} 68 72)`}>
            <Path
              d="M44 95 C38 56 46 34 62 34 C76 34 90 54 96 76 Z"
              fill="url(#earGrad)"
            />
            <Path
              d="M53 84 C50 61 55 47 64 47 C72 47 80 59 85 74 Z"
              fill={palette.earInner}
              opacity="0.72"
            />
          </G>
          <G transform={`rotate(${earDroop} 152 72)`}>
            <Path
              d="M176 95 C182 56 174 34 158 34 C144 34 130 54 124 76 Z"
              fill="url(#earGrad)"
            />
            <Path
              d="M167 84 C170 61 165 47 156 47 C148 47 140 59 135 74 Z"
              fill={palette.earInner}
              opacity="0.72"
            />
          </G>

          {/* 3. 圆滚滚软胶大猫头主体 */}
          <Ellipse cx="110" cy="118" rx="74" ry="67" fill="url(#catVinylBody)" />
          <Ellipse cx="110" cy="96" rx="56" ry="34" fill="url(#catTopSheen)" />

          {/* 4. 脸颊微红晕 */}
          <Ellipse cx="64" cy="134" rx="12" ry="7" fill="#FF9EBB" opacity={score > 55 ? 0.34 : 0.14} />
          <Ellipse cx="156" cy="134" rx="12" ry="7" fill="#FF9EBB" opacity={score > 55 ? 0.34 : 0.14} />

          {/* 5. 眼睛层（按 5 情绪档位细腻变形） */}
          {bucket === 0 && (
            /* 0-20 炸毛愤怒眼（复刻参考图高张力眼神） */
            <G>
              <Ellipse cx="82" cy="118" rx="15" ry="13.5" fill="#181210" />
              <Ellipse cx="138" cy="118" rx="15" ry="13.5" fill="#181210" />
              <Ellipse cx="83" cy="119" rx="11.5" ry="10" fill={palette.eyeIris} />
              <Ellipse cx="137" cy="119" rx="11.5" ry="10" fill={palette.eyeIris} />
              <Circle cx="84" cy="119" r="5.2" fill="#0B0B0D" />
              <Circle cx="136" cy="119" r="5.2" fill="#0B0B0D" />
              <Circle cx="80" cy="115" r="2.6" fill="#FFFFFF" />
              <Circle cx="132" cy="115" r="2.6" fill="#FFFFFF" />
              {/* 锐利下压 V 型怒眉 */}
              <Path d="M62 100 L102 114 L62 114 Z" fill={palette.mid} />
              <Path d="M158 100 L118 114 L158 114 Z" fill={palette.mid} />
              <Path
                d="M64 103 L101 115"
                stroke="#1A0A06"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <Path
                d="M156 103 L119 115"
                stroke="#1A0A06"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
            </G>
          )}

          {bucket === 1 && (
            /* 21-40 电量告急半眯困倦眼 */
            <G>
              <Circle cx="82" cy="120" r="12" fill="#141122" />
              <Circle cx="138" cy="120" r="12" fill="#141122" />
              <Circle cx="78" cy="121" r="2.8" fill="#E9D5FF" opacity="0.85" />
              <Circle cx="134" cy="121" r="2.8" fill="#E9D5FF" opacity="0.85" />
              {/* 垂落眼睑 */}
              <Path d="M66 106 H98 V119 Q82 123 66 116 Z" fill={palette.mid} />
              <Path d="M122 106 H154 V116 Q138 123 122 119 Z" fill={palette.mid} />
              <Path d="M68 115 Q82 120 96 118" stroke="#1E1642" strokeWidth="3.2" fill="none" strokeLinecap="round" />
              <Path d="M124 118 Q138 120 152 115" stroke="#1E1642" strokeWidth="3.2" fill="none" strokeLinecap="round" />
            </G>
          )}

          {bucket === 2 && (
            /* 41-60 冰川放空呆萌圆豆眼 */
            <G>
              <Circle cx="82" cy="118" r="11.5" fill="#0B1622" />
              <Circle cx="138" cy="118" r="11.5" fill="#0B1622" />
              <Circle cx="78" cy="114" r="3.6" fill="#FFFFFF" />
              <Circle cx="134" cy="114" r="3.6" fill="#FFFFFF" />
              <Circle cx="86" cy="122" r="1.8" fill="#7CE8FF" opacity="0.8" />
              <Circle cx="142" cy="122" r="1.8" fill="#7CE8FF" opacity="0.8" />
            </G>
          )}

          {bucket === 3 && (
            /* 61-80 好奇冒泡大亮眼 */
            <G>
              <Circle cx="82" cy="116" r="14" fill="#0A1B18" />
              <Circle cx="138" cy="116" r="14" fill="#0A1B18" />
              <Circle cx="77" cy="111" r="5" fill="#FFFFFF" />
              <Circle cx="133" cy="111" r="5" fill="#FFFFFF" />
              <Circle cx="87" cy="121" r="2.4" fill="#A7F3D0" />
              <Circle cx="143" cy="121" r="2.4" fill="#A7F3D0" />
              <Path d="M70 98 Q82 92 94 97" stroke="#08382B" strokeWidth="2.8" fill="none" strokeLinecap="round" />
              <Path d="M126 97 Q138 92 150 98" stroke="#08382B" strokeWidth="2.8" fill="none" strokeLinecap="round" />
            </G>
          )}

          {bucket === 4 && (
            /* 81-100 精力爆棚闪星弯笑眼 */
            <G>
              <Path
                d="M68 118 Q82 101 96 118"
                stroke="#291604"
                strokeWidth="5.2"
                fill="none"
                strokeLinecap="round"
              />
              <Path
                d="M124 118 Q138 101 152 118"
                stroke="#291604"
                strokeWidth="5.2"
                fill="none"
                strokeLinecap="round"
              />
              {/* 眼周闪耀四角星芒 */}
              <Path
                d="M52 94 Q52 101 59 101 Q52 101 52 108 Q52 101 45 101 Q52 101 52 94 Z"
                fill="#FFFBEB"
              />
              <Path
                d="M168 88 Q168 94 174 94 Q168 94 168 100 Q168 94 162 94 Q168 94 168 88 Z"
                fill="#FFFBEB"
              />
            </G>
          )}

          {/* 6. 小巧立体猫鼻 + 动态连续嘴型 */}
          <Path d="M104 129 Q110 126 116 129 Q110 136 104 129 Z" fill="#1C1010" />
          {bucket >= 3 ? (
            /* 开心/好奇时的可爱猫嘴 :3 */
            <Path
              d={
                bucket === 4
                  ? 'M94 139 Q102 151 110 140 Q118 151 126 139'
                  : 'M97 140 Q104 147 110 140 Q116 147 123 140'
              }
              stroke="#1C1010"
              strokeWidth="3.6"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <Path
              d={`M98 ${mouthEndY} Q110 ${mouthCtrlY} 122 ${mouthEndY}`}
              stroke="#1C1010"
              strokeWidth="3.6"
              fill="none"
              strokeLinecap="round"
            />
          )}
        </Svg>
      </Animated.View>
    </View>
  );
};

/**
 * 用于首页「周一~周日心情足迹条」的迷你软胶猫图标（复刻参考图左屏）
 */
export const MiniMoodCat: React.FC<{ score?: number; size?: number }> = ({
  score,
  size = 28,
}) => {
  if (typeof score !== 'number') {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 1,
          borderColor: 'rgba(148, 163, 184, 0.25)',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            width: 8,
            height: 2,
            borderRadius: 1,
            backgroundColor: 'rgba(148, 163, 184, 0.45)',
          }}
        />
      </View>
    );
  }

  const p = getVinylPalette(score);
  const angry = score <= 20;
  const happy = score >= 65;

  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Defs>
        <RadialGradient id={`miniCat-${score}`} cx="38%" cy="30%" rx="68%" ry="68%">
          <Stop offset="0%" stopColor={p.light} />
          <Stop offset="100%" stopColor={p.deep} />
        </RadialGradient>
      </Defs>
      <Path d="M8 18 L10 7 L18 14 Z" fill={p.mid} />
      <Path d="M32 18 L30 7 L22 14 Z" fill={p.mid} />
      <Circle cx="20" cy="22" r="14" fill={`url(#miniCat-${score})`} />
      {angry ? (
        <G>
          <Path d="M12 18 L18 21" stroke="#181210" strokeWidth="2.2" strokeLinecap="round" />
          <Path d="M28 18 L22 21" stroke="#181210" strokeWidth="2.2" strokeLinecap="round" />
          <Circle cx="15" cy="22" r="1.8" fill="#181210" />
          <Circle cx="25" cy="22" r="1.8" fill="#181210" />
          <Path d="M17 28 Q20 25 23 28" stroke="#181210" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </G>
      ) : happy ? (
        <G>
          <Path d="M13 21 Q15 18 17 21" stroke="#181210" strokeWidth="2" fill="none" strokeLinecap="round" />
          <Path d="M23 21 Q25 18 27 21" stroke="#181210" strokeWidth="2" fill="none" strokeLinecap="round" />
          <Path d="M16 26 Q20 30 24 26" stroke="#181210" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </G>
      ) : (
        <G>
          <Circle cx="15" cy="21" r="2" fill="#181210" />
          <Circle cx="25" cy="21" r="2" fill="#181210" />
          <Path d="M17 27 H23" stroke="#181210" strokeWidth="1.8" strokeLinecap="round" />
        </G>
      )}
    </Svg>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  floorShadow: {
    position: 'absolute',
    bottom: 6,
    borderRadius: 999,
    opacity: 0.24,
  },
});
