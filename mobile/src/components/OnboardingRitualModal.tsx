import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Switch,
  Platform,
  Dimensions,
} from 'react-native';
import Svg, { Circle, Line, G } from 'react-native-svg';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  interpolate,
  runOnJS,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import {
  ContextDrawEngine,
  resolveZodiacInfo,
  type UserDrawContext,
} from '../services/ContextDrawEngine';
import { useTheme } from '../theme/ThemeContext';
import { KineticText, TactilePress, clampWorklet } from './motion/MotionPrimitives';

interface OnboardingRitualModalProps {
  visible: boolean;
  onClose: () => void;
  onCompleted?: (ctx: UserDrawContext, openMoodDialNext?: boolean) => void;
}

const { width: SCREEN_W } = Dimensions.get('window');
const CARD_W = Math.min(SCREEN_W - 72, 336);
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

interface MbtiQuestion {
  axis: 'EI' | 'SN' | 'TF' | 'JP';
  indexLabel: string;
  question: string;
  leftLetter: string;
  leftTitle: string;
  leftSub: string;
  rightLetter: string;
  rightTitle: string;
  rightSub: string;
}

const MBTI_QUESTIONS: MbtiQuestion[] = [
  {
    axis: 'EI',
    indexLabel: 'Q1 / 04 · 能量充电',
    question: '周五下班突然空出 3 小时，你更想？',
    leftLetter: 'I',
    leftTitle: '躲回房间静音充电',
    leftSub: '耳机 + 空调，世界别找我',
    rightLetter: 'E',
    rightTitle: '约个搭子出去晃悠',
    rightSub: '街头聊天或吃顿热的',
  },
  {
    axis: 'SN',
    indexLabel: 'Q2 / 04 · 观察视角',
    question: '路过一家从没去过的小店，你先注意？',
    leftLetter: 'S',
    leftTitle: '菜单香味与真实细节',
    leftSub: '好不好吃、装修实不实在',
    rightLetter: 'N',
    rightTitle: '这店像藏着某种故事',
    rightSub: '脑补老板的离奇人生',
  },
  {
    axis: 'TF',
    indexLabel: 'Q3 / 04 · 决策温度',
    question: '朋友深夜发消息说今天好烦，你第一反应？',
    leftLetter: 'T',
    leftTitle: '帮他拆解怎么破局',
    leftSub: '先理清头绪给个实用方案',
    rightLetter: 'F',
    rightTitle: '先站队抱抱一起吐槽',
    rightSub: '道理放一边，情绪先接住',
  },
  {
    axis: 'JP',
    indexLabel: 'Q4 / 04 · 生活节奏',
    question: '周末出门散步，你的惯用模式是？',
    leftLetter: 'J',
    leftTitle: '心里有个大致路线',
    leftSub: '先看一眼地图再出发',
    rightLetter: 'P',
    rightTitle: '看红绿灯和风往哪吹',
    rightSub: '走到哪算哪，拐弯全靠直觉',
  },
];

const MBTI_QUICK_LIST = [
  'INFP', 'ENFP', 'INFJ', 'ENFJ',
  'INTJ', 'ENTJ', 'INTP', 'ENTP',
  'ISFP', 'ESFP', 'ISFJ', 'ESFJ',
  'ISTP', 'ESTP', 'ISTJ', 'ESTJ',
];

function getCollectorTitle(mbti: string): string {
  const m = mbti.toUpperCase();
  if (m.includes('NF')) return '星夜共鸣收藏家';
  if (m.includes('NT')) return '异星电波观测员';
  if (m.includes('SP')) return '街头即兴奇遇猎手';
  return '温暖秩序守护者';
}

/**
 * 水平物理刻度滑轮（替代枯燥月份/日期格子按钮，拖拽即拨动）
 */
const TactileNumberWheel: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  accentColor: string;
  isDark: boolean;
  onChange: (next: number) => void;
}> = ({ label, value, min, max, unit, accentColor, isDark, onChange }) => {
  const startVal = useSharedValue(value);
  const lastEmit = useRef(value);

  const emitVal = (v: number) => {
    const rounded = Math.min(max, Math.max(min, Math.round(v)));
    if (rounded !== lastEmit.current) {
      lastEmit.current = rounded;
      if (Platform.OS !== 'web') {
        try {
          void Haptics.selectionAsync();
        } catch {}
      }
      onChange(rounded);
    }
  };

  const pan = Gesture.Pan()
    .onBegin(() => {
      startVal.value = value;
    })
    .onUpdate((e) => {
      const next = clampWorklet(min, max, startVal.value - e.translationX / 22);
      runOnJS(emitVal)(next);
    });

  const prev = value > min ? value - 1 : max;
  const next = value < max ? value + 1 : min;

  return (
    <GestureDetector gesture={pan}>
      <View
        style={[
          styles.wheelBox,
          {
            backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(13,16,23,0.04)',
            borderColor: isDark ? 'rgba(255,255,255,0.11)' : 'rgba(13,16,23,0.11)',
          },
        ]}
      >
        <Text style={[styles.wheelLabel, { color: isDark ? '#8C95A8' : '#646D7E' }]}>{label}</Text>
        <View style={styles.wheelRow}>
          <TouchableOpacity onPress={() => emitVal(prev)} style={styles.wheelSideTap}>
            <Text style={[styles.wheelSideNum, { color: isDark ? 'rgba(140,149,168,0.45)' : 'rgba(100,109,126,0.45)' }]}>
              {prev}
            </Text>
          </TouchableOpacity>
          <View style={[styles.wheelCenterPill, { borderColor: accentColor }]}>
            <Text style={[styles.wheelCenterNum, { color: accentColor }]}>
              {value}
              <Text style={styles.wheelUnit}>{unit}</Text>
            </Text>
          </View>
          <TouchableOpacity onPress={() => emitVal(next)} style={styles.wheelSideTap}>
            <Text style={[styles.wheelSideNum, { color: isDark ? 'rgba(140,149,168,0.45)' : 'rgba(100,109,126,0.45)' }]}>
              {next}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </GestureDetector>
  );
};

/**
 * 可左右拖拽倾斜的 3D 盲盒情景测试卡（借鉴 GSAP Draggable + Flip）
 */
const SwipeMbtiCard: React.FC<{
  item: MbtiQuestion;
  accentCyan: string;
  accentGold: string;
  isDark: boolean;
  onChoose: (letter: string, dir: 'left' | 'right') => void;
}> = ({ item, accentCyan, accentGold, isDark, onChoose }) => {
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const scale = useSharedValue(0.94);

  useEffect(() => {
    tx.value = 0;
    ty.value = 0;
    scale.value = 0.92;
    scale.value = withSpring(1, { damping: 14, stiffness: 220 });
  }, [item.axis]);

  const finishSwipe = (letter: string, dir: 'left' | 'right') => {
    if (Platform.OS !== 'web') {
      try {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch {}
    }
    onChoose(letter, dir);
  };

  const triggerProgrammatic = (dir: 'left' | 'right') => {
    const targetX = dir === 'left' ? -CARD_W * 1.25 : CARD_W * 1.25;
    const letter = dir === 'left' ? item.leftLetter : item.rightLetter;
    tx.value = withTiming(targetX, { duration: 240, easing: Easing.out(Easing.cubic) }, (finished) => {
      if (finished) runOnJS(finishSwipe)(letter, dir);
    });
  };

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      tx.value = e.translationX;
      ty.value = e.translationY * 0.18;
    })
    .onEnd((e) => {
      if (tx.value < -68 || e.velocityX < -600) {
        tx.value = withTiming(-CARD_W * 1.3, { duration: 210 }, (ok) => {
          if (ok) runOnJS(finishSwipe)(item.leftLetter, 'left');
        });
      } else if (tx.value > 68 || e.velocityX > 600) {
        tx.value = withTiming(CARD_W * 1.3, { duration: 210 }, (ok) => {
          if (ok) runOnJS(finishSwipe)(item.rightLetter, 'right');
        });
      } else {
        tx.value = withSpring(0, { damping: 15, stiffness: 220 });
        ty.value = withSpring(0, { damping: 15, stiffness: 220 });
      }
    });

  const cardStyle = useAnimatedStyle(() => {
    const rot = interpolate(tx.value, [-160, 0, 160], [-12, 0, 12]);
    return {
      transform: [
        { translateX: tx.value },
        { translateY: ty.value },
        { rotateZ: `${rot}deg` },
        { scale: scale.value },
      ],
    };
  });

  const leftStampStyle = useAnimatedStyle(() => ({
    opacity: interpolate(tx.value, [-90, -18, 0], [1, 0.25, 0]),
  }));

  const rightStampStyle = useAnimatedStyle(() => ({
    opacity: interpolate(tx.value, [0, 18, 90], [0, 0.25, 1]),
  }));

  return (
    <View style={styles.deckArea}>
      {/* 底层叠牌影子 */}
      <View
        style={[
          styles.deckUnderCard,
          {
            backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(13,16,23,0.04)',
            borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(13,16,23,0.08)',
          },
        ]}
      />

      <GestureDetector gesture={pan}>
        <Animated.View
          style={[
            styles.swipeCard,
            cardStyle,
            {
              backgroundColor: isDark ? '#151823' : '#FFFFFF',
              borderColor: isDark ? 'rgba(124, 232, 255, 0.26)' : 'rgba(13, 16, 23, 0.14)',
            },
          ]}
        >
          {/* 拖拽左右浮现印章 */}
          <Animated.View style={[styles.stampBadge, styles.stampLeft, leftStampStyle, { borderColor: accentCyan }]}>
            <Text style={[styles.stampText, { color: accentCyan }]}>← {item.leftLetter}</Text>
          </Animated.View>
          <Animated.View style={[styles.stampBadge, styles.stampRight, rightStampStyle, { borderColor: accentGold }]}>
            <Text style={[styles.stampText, { color: accentGold }]}>{item.rightLetter} →</Text>
          </Animated.View>

          <Text style={[styles.qIndex, { color: accentCyan }]}>{item.indexLabel}</Text>
          <Text style={[styles.qTitle, { color: isDark ? '#F4F6FA' : '#0D1017' }]}>
            {item.question}
          </Text>

          <Text style={[styles.swipeHint, { color: isDark ? '#8C95A8' : '#646D7E' }]}>
            ← 向左滑动或轻触选择 · 向右滑动 →
          </Text>

          {/* 双侧直觉选择槽 */}
          <View style={styles.choiceRow}>
            <TactilePress
              onPress={() => triggerProgrammatic('left')}
              style={[
                styles.choiceBox,
                {
                  backgroundColor: isDark ? 'rgba(124,232,255,0.08)' : 'rgba(14,165,233,0.07)',
                  borderColor: isDark ? 'rgba(124,232,255,0.35)' : 'rgba(14,165,233,0.3)',
                },
              ]}
            >
              <Text style={[styles.choiceCode, { color: accentCyan }]}>← {item.leftLetter}</Text>
              <Text style={[styles.choiceMain, { color: isDark ? '#F4F6FA' : '#0D1017' }]}>
                {item.leftTitle}
              </Text>
              <Text style={[styles.choiceSub, { color: isDark ? '#8C95A8' : '#646D7E' }]}>
                {item.leftSub}
              </Text>
            </TactilePress>

            <TactilePress
              onPress={() => triggerProgrammatic('right')}
              style={[
                styles.choiceBox,
                {
                  backgroundColor: isDark ? 'rgba(230,201,139,0.08)' : 'rgba(184,138,59,0.07)',
                  borderColor: isDark ? 'rgba(230,201,139,0.35)' : 'rgba(184,138,59,0.3)',
                },
              ]}
            >
              <Text style={[styles.choiceCode, { color: accentGold }]}>{item.rightLetter} →</Text>
              <Text style={[styles.choiceMain, { color: isDark ? '#F4F6FA' : '#0D1017' }]}>
                {item.rightTitle}
              </Text>
              <Text style={[styles.choiceSub, { color: isDark ? '#8C95A8' : '#646D7E' }]}>
                {item.rightSub}
              </Text>
            </TactilePress>
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
};

export const OnboardingRitualModal: React.FC<OnboardingRitualModalProps> = ({
  visible,
  onClose,
  onCompleted,
}) => {
  const { colors, isDark } = useTheme();
  const [stage, setStage] = useState<0 | 1 | 2>(0);

  // Step 1: 生日星盘
  const [birthMonth, setBirthMonth] = useState(10);
  const [birthDay, setBirthDay] = useState(24);
  const dialRot = useSharedValue(300);

  // Step 2: 4 题滑卡 MBTI
  const [qIndex, setQIndex] = useState(0);
  const [mbtiLetters, setMbtiLetters] = useState<string[]>([]);
  const [manualMbtiOpen, setManualMbtiOpen] = useState(false);
  const [finalMbti, setFinalMbti] = useState('INFP');

  // Step 3: 避雷护盾
  const [avoidStrangers, setAvoidStrangers] = useState(true);
  const [zeroBudgetOnly, setZeroBudgetOnly] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setStage(0);
    setQIndex(0);
    setMbtiLetters([]);
    setManualMbtiOpen(false);
    ContextDrawEngine.getContext().then((ctx) => {
      if (ctx.birthMonth) setBirthMonth(ctx.birthMonth);
      if (ctx.birthDay) setBirthDay(ctx.birthDay);
      if (ctx.mbti) setFinalMbti(ctx.mbti);
      if (typeof ctx.avoidStrangers === 'boolean') setAvoidStrangers(ctx.avoidStrangers);
      if (typeof ctx.zeroBudgetOnly === 'boolean') setZeroBudgetOnly(ctx.zeroBudgetOnly);
    });
  }, [visible]);

  const maxDay = DAYS_IN_MONTH[birthMonth - 1] || 31;
  const safeDay = Math.min(birthDay, maxDay);
  const zodiac = resolveZodiacInfo(birthMonth, safeDay);

  useEffect(() => {
    const targetAngle = (birthMonth - 1) * 30 + (safeDay / maxDay) * 30;
    dialRot.value = withSpring(targetAngle, { damping: 16, stiffness: 130 });
  }, [birthMonth, safeDay, maxDay]);

  const dialAnimStyle = useAnimatedStyle(() => ({
    transform: [{ rotateZ: `${dialRot.value}deg` }],
  }));

  const handleMbtiAnswer = (letter: string) => {
    const nextLetters = [...mbtiLetters, letter];
    setMbtiLetters(nextLetters);
    if (qIndex < MBTI_QUESTIONS.length - 1) {
      setQIndex(qIndex + 1);
    } else {
      setFinalMbti(nextLetters.join(''));
      setStage(2);
    }
  };

  const handleFinish = async (openMoodDialNext: boolean) => {
    const updated = await ContextDrawEngine.updateContext({
      onboardingCompleted: true,
      birthMonth,
      birthDay: safeDay,
      zodiacSign: zodiac.sign,
      zodiacElement: zodiac.element,
      mbti: finalMbti,
      socialBattery: finalMbti.startsWith('E') ? 80 : 30,
      avoidStrangers,
      zeroBudgetOnly,
    });
    onCompleted?.(updated, openMoodDialNext);
    onClose();
  };

  const handleSkip = async () => {
    await ContextDrawEngine.updateContext({ onboardingCompleted: true });
    onClose();
  };

  const accentCyan = isDark ? colors.holoBlue : '#0EA5E9';
  const panelBg = isDark ? '#0D0F16' : '#FFFFFF';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleSkip}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: panelBg, borderColor: colors.border }]}>
          {/* 顶部进度标尺 */}
          <View style={styles.topRow}>
            <View style={styles.stepTags}>
              {['01 ASTRO', '02 MBTI TEST', '03 PASS'].map((lbl, idx) => {
                const active = stage === idx;
                const done = stage > idx;
                return (
                  <View
                    key={lbl}
                    style={[
                      styles.stepPill,
                      {
                        borderColor: active ? accentCyan : done ? colors.gold : colors.border,
                        backgroundColor: active
                          ? isDark
                            ? 'rgba(124,232,255,0.14)'
                            : 'rgba(14,165,233,0.1)'
                          : 'transparent',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.stepPillText,
                        { color: active ? accentCyan : done ? colors.gold : colors.textSecondary },
                      ]}
                    >
                      {lbl}
                    </Text>
                  </View>
                );
              })}
            </View>
            <TouchableOpacity onPress={handleSkip} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={[styles.skipText, { color: colors.textSecondary }]}>跳过</Text>
            </TouchableOpacity>
          </View>

          {/* STAGE 0: 星盘刻度滚轮选生日 */}
          {stage === 0 && (
            <View style={styles.body}>
              <Text style={[styles.heading, { color: colors.textPrimary }]}>拨动你的星盘坐标</Text>
              <Text style={[styles.subheading, { color: colors.textSecondary }]}>
                左右滑动月/日刻度轮 · 生日当天必出限定隐藏卡
              </Text>

              <View style={styles.astrolabeStage}>
                <Animated.View style={[styles.dialRingWrap, dialAnimStyle]}>
                  <Svg width={144} height={144} viewBox="0 0 144 144">
                    <Circle cx="72" cy="72" r="64" stroke={colors.border} strokeWidth="1.2" fill="none" />
                    <Circle
                      cx="72"
                      cy="72"
                      r="50"
                      stroke={accentCyan}
                      strokeOpacity="0.5"
                      strokeWidth="1.2"
                      strokeDasharray="4 6"
                      fill="none"
                    />
                    <G>
                      <Line x1="72" y1="6" x2="72" y2="24" stroke={accentCyan} strokeWidth="2.4" />
                      <Circle cx="72" cy="11" r="4" fill={accentCyan} />
                      <Circle cx="72" cy="133" r="2.5" fill={colors.gold} />
                    </G>
                  </Svg>
                </Animated.View>
                <View style={styles.dialCenterOverlay} pointerEvents="none">
                  <Text style={[styles.zodiacGlyph, { color: accentCyan }]}>{zodiac.symbol}</Text>
                  <Text style={[styles.zodiacName, { color: colors.textPrimary }]}>{zodiac.sign}</Text>
                  <Text style={[styles.zodiacElem, { color: colors.gold }]}>{zodiac.elementLabel}</Text>
                </View>
              </View>

              <KineticText
                text={`“${zodiac.whisper}”`}
                style={[styles.whisperText, { color: colors.textPrimary }]}
                containerStyle={styles.whisperBox}
              />

              <View style={styles.wheelsRow}>
                <TactileNumberWheel
                  label="月份 · 滑动"
                  value={birthMonth}
                  min={1}
                  max={12}
                  unit="月"
                  accentColor={accentCyan}
                  isDark={isDark}
                  onChange={(m) => {
                    setBirthMonth(m);
                    const nextMax = DAYS_IN_MONTH[m - 1] || 31;
                    if (birthDay > nextMax) setBirthDay(nextMax);
                  }}
                />
                <TactileNumberWheel
                  label="日期 · 滑动"
                  value={safeDay}
                  min={1}
                  max={maxDay}
                  unit="日"
                  accentColor={colors.gold}
                  isDark={isDark}
                  onChange={setBirthDay}
                />
              </View>

              <TactilePress
                onPress={() => setStage(1)}
                style={[
                  styles.primaryBtn,
                  { backgroundColor: isDark ? '#F4F6FA' : '#0D1017', marginTop: 6 },
                ]}
              >
                <Text style={[styles.primaryBtnText, { color: isDark ? '#08090D' : '#F4F6FA' }]}>
                  进入 4 题盲盒 MBTI 小测 →
                </Text>
              </TactilePress>
            </View>
          )}

          {/* STAGE 1: 4 题左右滑卡 MBTI 趣味小测 */}
          {stage === 1 && (
            <View style={styles.body}>
              <Text style={[styles.heading, { color: colors.textPrimary }]}>4 题直觉滑卡测频</Text>
              <Text style={[styles.subheading, { color: colors.textSecondary }]}>
                不用思考，按第一直觉把盲盒卡滑向你偏爱的一侧
              </Text>

              {!manualMbtiOpen ? (
                <>
                  <SwipeMbtiCard
                    item={MBTI_QUESTIONS[qIndex]}
                    accentCyan={accentCyan}
                    accentGold={colors.gold}
                    isDark={isDark}
                    onChoose={(letter) => handleMbtiAnswer(letter)}
                  />

                  <TouchableOpacity
                    onPress={() => setManualMbtiOpen(true)}
                    style={styles.manualSwitchBtn}
                  >
                    <Text style={[styles.manualSwitchText, { color: colors.textSecondary }]}>
                      我已知道自己的 MBTI，直接快选 →
                    </Text>
                  </TouchableOpacity>
                </>
              ) : (
                <View style={styles.manualWrap}>
                  <View style={styles.mbtiGrid}>
                    {MBTI_QUICK_LIST.map((code) => {
                      const active = finalMbti === code;
                      return (
                        <TouchableOpacity
                          key={code}
                          onPress={() => {
                            setFinalMbti(code);
                            setStage(2);
                          }}
                          style={[
                            styles.mbtiCell,
                            {
                              borderColor: active ? colors.gold : colors.border,
                              backgroundColor: active
                                ? isDark
                                  ? 'rgba(230,201,139,0.16)'
                                  : 'rgba(184,138,59,0.12)'
                                : isDark
                                ? 'rgba(255,255,255,0.04)'
                                : 'rgba(13,16,23,0.04)',
                            },
                          ]}
                        >
                          <Text style={[styles.mbtiCellText, { color: active ? colors.gold : colors.textPrimary }]}>
                            {code}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <TouchableOpacity
                    onPress={() => setManualMbtiOpen(false)}
                    style={styles.manualSwitchBtn}
                  >
                    <Text style={[styles.manualSwitchText, { color: accentCyan }]}>
                      ← 返回趣味滑卡测试
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {/* STAGE 2: 潮流藏家身份铭牌揭晓 */}
          {stage === 2 && (
            <View style={styles.body}>
              <Text style={[styles.eyebrowCenter, { color: accentCyan }]}>
                COLLECTOR PASS // UNLOCKED
              </Text>

              <View
                style={[
                  styles.passCard,
                  {
                    backgroundColor: isDark ? '#151823' : '#F8FAFC',
                    borderColor: isDark ? 'rgba(124,232,255,0.4)' : 'rgba(13,16,23,0.18)',
                  },
                ]}
              >
                <Text style={[styles.passBigSymbol, { color: accentCyan }]}>{zodiac.symbol}</Text>
                <KineticText
                  text={`${zodiac.sign} × ${finalMbti}`}
                  style={[styles.passIdentity, { color: colors.textPrimary }]}
                  chunkSize={1}
                  staggerMs={32}
                />
                <View
                  style={[
                    styles.passTitlePill,
                    {
                      borderColor: colors.gold,
                      backgroundColor: isDark ? 'rgba(230,201,139,0.12)' : 'rgba(184,138,59,0.10)',
                    },
                  ]}
                >
                  <Text style={[styles.passTitleText, { color: colors.gold }]}>
                    {`✦ ${getCollectorTitle(finalMbti)} ✦`}
                  </Text>
                </View>
                <Text style={[styles.passSub, { color: colors.textSecondary }]}>
                  {`生日档案 ${birthMonth}月${safeDay}日 · 你的专属抽卡频率已激活`}
                </Text>
              </View>

              {/* 轻量避雷能量护盾 */}
              <View
                style={[
                  styles.shieldBox,
                  {
                    backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(13,16,23,0.04)',
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.shieldRow}>
                  <Text style={[styles.shieldLabel, { color: colors.textPrimary }]}>
                    🛡 社恐保护（屏蔽搭讪陌生人卡）
                  </Text>
                  <Switch
                    value={avoidStrangers}
                    onValueChange={setAvoidStrangers}
                    trackColor={{ false: '#334155', true: accentCyan }}
                    thumbColor="#FFFFFF"
                  />
                </View>
                <View style={[styles.shieldDivider, { backgroundColor: colors.border }]} />
                <View style={styles.shieldRow}>
                  <Text style={[styles.shieldLabel, { color: colors.textPrimary }]}>
                    🪙 零预算模式（仅推 0 元奇遇）
                  </Text>
                  <Switch
                    value={zeroBudgetOnly}
                    onValueChange={setZeroBudgetOnly}
                    trackColor={{ false: '#334155', true: colors.gold }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              </View>

              <TactilePress
                onPress={() => void handleFinish(true)}
                style={[
                  styles.primaryBtn,
                  { backgroundColor: isDark ? '#F4F6FA' : '#0D1017', marginTop: 4 },
                ]}
              >
                <Text style={[styles.primaryBtnText, { color: isDark ? '#08090D' : '#F4F6FA' }]}>
                  ✦ 拨动今日心情刻度盘 →
                </Text>
              </TactilePress>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(4, 5, 9, 0.90)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 26,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 20,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  stepTags: {
    flexDirection: 'row',
    gap: 6,
  },
  stepPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  stepPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  skipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  body: {
    gap: 12,
  },
  heading: {
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: 0.4,
    textAlign: 'center',
  },
  subheading: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
  astrolabeStage: {
    height: 152,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  dialRingWrap: {
    width: 144,
    height: 144,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialCenterOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zodiacGlyph: {
    fontSize: 32,
    fontWeight: '700',
  },
  zodiacName: {
    fontSize: 14,
    fontWeight: '900',
    marginTop: 1,
  },
  zodiacElem: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },
  whisperBox: {
    minHeight: 38,
    paddingHorizontal: 8,
  },
  whisperText: {
    fontSize: 12.5,
    lineHeight: 19,
    fontWeight: '600',
  },
  wheelsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  wheelBox: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 8,
  },
  wheelLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  wheelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  wheelSideTap: {
    width: 32,
    alignItems: 'center',
    paddingVertical: 4,
  },
  wheelSideNum: {
    fontSize: 14,
    fontWeight: '700',
  },
  wheelCenterPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1.4,
  },
  wheelCenterNum: {
    fontSize: 18,
    fontWeight: '900',
  },
  wheelUnit: {
    fontSize: 11,
    fontWeight: '700',
  },
  deckArea: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 286,
    position: 'relative',
    marginVertical: 4,
  },
  deckUnderCard: {
    position: 'absolute',
    width: CARD_W - 18,
    height: 256,
    borderRadius: 22,
    borderWidth: 1,
    transform: [{ translateY: 12 }, { scale: 0.96 }],
  },
  swipeCard: {
    width: CARD_W,
    minHeight: 266,
    borderRadius: 22,
    borderWidth: 1.2,
    padding: 18,
    justifyContent: 'space-between',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 8,
  },
  stampBadge: {
    position: 'absolute',
    top: 14,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1.5,
  },
  stampLeft: {
    left: 14,
  },
  stampRight: {
    right: 14,
  },
  stampText: {
    fontSize: 12,
    fontWeight: '900',
  },
  qIndex: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.2,
    textAlign: 'center',
    marginTop: 4,
  },
  qTitle: {
    fontSize: 17.5,
    fontWeight: '900',
    textAlign: 'center',
    lineHeight: 25,
    marginVertical: 10,
  },
  swipeHint: {
    fontSize: 10.5,
    textAlign: 'center',
    marginBottom: 10,
  },
  choiceRow: {
    flexDirection: 'row',
    gap: 10,
  },
  choiceBox: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
    gap: 4,
  },
  choiceCode: {
    fontSize: 11,
    fontWeight: '900',
  },
  choiceMain: {
    fontSize: 12.5,
    fontWeight: '800',
    lineHeight: 17,
  },
  choiceSub: {
    fontSize: 10,
    lineHeight: 14,
  },
  manualSwitchBtn: {
    alignSelf: 'center',
    paddingVertical: 6,
  },
  manualSwitchText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  manualWrap: {
    gap: 10,
    paddingTop: 6,
  },
  mbtiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  mbtiCell: {
    width: '22%',
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  mbtiCellText: {
    fontSize: 12,
    fontWeight: '800',
  },
  eyebrowCenter: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.6,
    textAlign: 'center',
  },
  passCard: {
    borderRadius: 20,
    borderWidth: 1.2,
    paddingVertical: 18,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 8,
  },
  passBigSymbol: {
    fontSize: 38,
    fontWeight: '700',
  },
  passIdentity: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  passTitlePill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  passTitleText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  passSub: {
    fontSize: 11,
    textAlign: 'center',
  },
  shieldBox: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  shieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  shieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  shieldDivider: {
    height: StyleSheet.hairlineWidth,
  },
  primaryBtn: {
    width: '100%',
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 13.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
});
