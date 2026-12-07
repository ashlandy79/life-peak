import React, {
  forwardRef,
  useImperativeHandle,
  useEffect,
  useRef,
  useState,
  useCallback,
} from 'react';
import {
  View,
  StyleSheet,
  Platform,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  runOnJS,
  Easing,
  type SharedValue,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { MicroSound } from '../../services/MicroSoundService';

export interface CardSwapDeckRef {
  next: () => void;
  prev: () => void;
}

export interface CardSwapDeckProps<T> {
  items: T[];
  getKey: (item: T, index: number) => string;
  index: number;
  onIndexChange: (nextIndex: number) => void;
  renderCard: (item: T, meta: { isFront: boolean; itemIndex: number }) => React.ReactNode;
  cardWidth: number;
  cardHeight: number;
  maxVisible?: number;
  onPressFront?: (item: T) => void;
  keyboardEnabled?: boolean;
  reduceMotion?: boolean;
  style?: StyleProp<ViewStyle>;
}

function clampW(v: number, a: number, b: number): number {
  'worklet';
  return v < a ? a : v > b ? b : v;
}

function lerpW(a: number, b: number, t: number): number {
  'worklet';
  return a + (b - a) * t;
}

function invLerpW(a: number, b: number, v: number): number {
  'worklet';
  if (b === a) return 0;
  return clampW((v - a) / (b - a), 0, 1);
}

function easeInOutCubicW(t: number): number {
  'worklet';
  const u = clampW(t, 0, 1);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

interface SwapLayerProps<T> {
  item: T;
  pos: number;
  len: number;
  maxVisible: number;
  cardWidth: number;
  cardHeight: number;
  indexSV: SharedValue<number>;
  progressSV: SharedValue<number>;
  dragXSV: SharedValue<number>;
  isFrontJS: boolean;
  renderCard: (item: T, meta: { isFront: boolean; itemIndex: number }) => React.ReactNode;
}

function SwapDeckLayer<T>({
  item,
  pos,
  len,
  maxVisible,
  cardWidth,
  cardHeight,
  indexSV,
  progressSV,
  dragXSV,
  isFrontJS,
  renderCard,
}: SwapLayerProps<T>) {
  const animStyle = useAnimatedStyle(() => {
    const slotX = (d: number) => d * cardWidth * 0.075;
    const slotY = (d: number) => -d * cardHeight * 0.045;
    const slotScale = (d: number) => 1 - d * 0.068;
    const slotBright = (d: number) => clampW(1 - d * 0.13, 0.48, 1);

    const d = (pos - indexSV.value + len) % len;
    const p = progressSV.value;
    const isAnimating = p > 0 && p < 1;

    if (d > maxVisible && !(isAnimating && d === maxVisible + 1)) {
      return {
        opacity: 0,
        zIndex: 1,
        elevation: 1,
        transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 0.8 }],
      };
    }

    let x = slotX(d);
    let y = slotY(d);
    let scale = slotScale(d);
    let rotZ = 0;
    let rotY = 0;
    let zIndex = Math.round(600 - d * 80);
    let opacity = 1;

    if (isAnimating) {
      if (d === 0) {
        const u = p;
        const s = 0.5 - 0.5 * Math.cos(Math.PI * u);
        const swing = Math.sin(Math.PI * Math.pow(u, 0.9));
        const c = easeInOutCubicW(u);
        x = lerpW(slotX(0), slotX(maxVisible), s) - cardWidth * 1.08 * swing;
        y =
          lerpW(slotY(0), slotY(maxVisible), s) +
          cardHeight * 0.2 * Math.sin(Math.PI * u) * Math.cos(0.42 * Math.PI * u);
        scale = lerpW(slotScale(0), slotScale(maxVisible), c);
        rotZ = -14.5 * Math.sin(Math.PI * u);
        rotY = 26 * Math.sin(Math.PI * u);
        zIndex = u < 0.463 ? 720 : 80;
      } else {
        const shiftedD = Math.max(0, d - easeInOutCubicW(invLerpW(0.08, 0.84, p)));
        x = slotX(shiftedD);
        y = slotY(shiftedD);
        scale = slotScale(shiftedD);
        zIndex = Math.round(600 - shiftedD * 80);
        if (d > maxVisible) {
          opacity = easeInOutCubicW(invLerpW(0.08, 0.5, p));
        }
      }
    } else if (d === 0) {
      x += dragXSV.value;
      rotZ += dragXSV.value * 0.04;
    }

    return {
      opacity,
      zIndex,
      elevation: Math.max(1, Math.round(zIndex / 45)),
      transform: [
        { perspective: 900 },
        { translateX: x },
        { translateY: y },
        { rotateZ: `${rotZ}deg` },
        { rotateY: `${rotY}deg` },
        { scale },
      ],
    };
  });

  const dimOverlayStyle = useAnimatedStyle(() => {
    const slotBright = (d: number) => clampW(1 - d * 0.13, 0.48, 1);
    const d = (pos - indexSV.value + len) % len;
    const p = progressSV.value;
    let bright = slotBright(d);
    if (p > 0 && p < 1) {
      if (d === 0) {
        bright = lerpW(slotBright(0), slotBright(maxVisible), easeInOutCubicW(p));
      } else {
        const shiftedD = Math.max(0, d - easeInOutCubicW(invLerpW(0.08, 0.84, p)));
        bright = slotBright(shiftedD);
      }
    }
    return {
      opacity: clampW(1 - bright, 0, 0.55),
    };
  });

  return (
    <Animated.View
      pointerEvents={isFrontJS ? 'auto' : 'none'}
      style={[
        styles.layerBase,
        {
          width: cardWidth,
          height: cardHeight,
        },
        animStyle,
      ]}
    >
      {renderCard(item, { isFront: isFrontJS, itemIndex: pos })}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: '#04060A', borderRadius: 20 },
          dimOverlayStyle,
        ]}
      />
    </Animated.View>
  );
}

/**
 * 借鉴 `xiaxia-motion-library` 23-card-swap「堆叠换卡」物理绕尾引擎：
 * - 前卡 100% 不透明，沿单条 C² 连续弧线向左下绕出牌堆边缘
 * - u=0.463 脱离遮挡瞬间无痕切换 zIndex 滑入栈底，后卡平滑顺位补齐
 * - 支持触摸/鼠标拖拽切牌、快速连点队列（最多 3 层）、PC 键盘 ← / → / Space
 */
function CardSwapDeckInner<T>(
  {
    items,
    getKey,
    index,
    onIndexChange,
    renderCard,
    cardWidth,
    cardHeight,
    maxVisible = 3,
    onPressFront,
    keyboardEnabled = false,
    reduceMotion = false,
    style,
  }: CardSwapDeckProps<T>,
  ref: React.ForwardedRef<CardSwapDeckRef>
) {
  const len = items.length;
  const normalizedIdx = len > 0 ? ((index % len) + len) % len : 0;
  const effectiveVisible = Math.min(maxVisible, Math.max(1, len - 1));

  const indexSV = useSharedValue(normalizedIdx);
  const progressSV = useSharedValue(0);
  const dragXSV = useSharedValue(0);
  const busySV = useSharedValue(0);

  const busyJSRef = useRef(false);
  const queueRef = useRef<number>(0);
  const currentIdxRef = useRef(normalizedIdx);
  const [settledIdx, setSettledIdx] = useState(normalizedIdx);

  const animDuration = reduceMotion ? 420 : 760;

  useEffect(() => {
    currentIdxRef.current = normalizedIdx;
    setSettledIdx(normalizedIdx);
    if (!busyJSRef.current) {
      indexSV.value = normalizedIdx;
      progressSV.value = 0;
      dragXSV.value = 0;
    }
  }, [normalizedIdx, len]);

  const triggerFeedback = () => {
    MicroSound.swap();
    if (Platform.OS !== 'web') {
      try {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {
        // ignore
      }
    }
  };

  const commitAnim = useCallback(
    (nextIdx: number) => {
      busyJSRef.current = false;
      currentIdxRef.current = nextIdx;
      setSettledIdx(nextIdx);
      onIndexChange(nextIdx);

      if (queueRef.current > 0 && len > 1) {
        queueRef.current -= 1;
        startNext();
      }
    },
    [onIndexChange, len]
  );

  const startNext = useCallback(() => {
    if (len <= 1) return;
    if (busyJSRef.current) {
      if (queueRef.current < 3) queueRef.current += 1;
      return;
    }
    busyJSRef.current = true;
    busySV.value = 1;
    dragXSV.value = 0;
    triggerFeedback();

    const cur = currentIdxRef.current;
    const nextIdx = (cur + 1) % len;
    indexSV.value = cur;
    progressSV.value = 0;
    progressSV.value = withTiming(
      1,
      { duration: animDuration, easing: Easing.linear },
      (finished) => {
        if (finished) {
          indexSV.value = nextIdx;
          progressSV.value = 0;
          busySV.value = 0;
          runOnJS(commitAnim)(nextIdx);
        }
      }
    );
  }, [len, animDuration, commitAnim]);

  const startPrev = useCallback(() => {
    if (len <= 1 || busyJSRef.current) return;
    busyJSRef.current = true;
    busySV.value = 1;
    dragXSV.value = 0;
    triggerFeedback();

    const prevIdx = (currentIdxRef.current - 1 + len) % len;
    indexSV.value = prevIdx;
    progressSV.value = 1;
    progressSV.value = withTiming(
      0,
      { duration: animDuration, easing: Easing.linear },
      (finished) => {
        if (finished) {
          busySV.value = 0;
          runOnJS(commitAnim)(prevIdx);
        }
      }
    );
  }, [len, animDuration, commitAnim]);

  useImperativeHandle(
    ref,
    () => ({
      next: startNext,
      prev: startPrev,
    }),
    [startNext, startPrev]
  );

  useEffect(() => {
    if (!keyboardEnabled || Platform.OS !== 'web' || typeof window === 'undefined' || len <= 1) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) return;

      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        startNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        startPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [keyboardEnabled, len, startNext, startPrev]);

  const handleTapFront = useCallback(() => {
    const frontItem = items[currentIdxRef.current];
    if (frontItem) {
      onPressFront?.(frontItem);
    }
  }, [items, onPressFront]);

  const panGesture = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .onUpdate((e) => {
      if (busySV.value === 1 || len <= 1) return;
      dragXSV.value = e.translationX;
    })
    .onEnd((e) => {
      if (busySV.value === 1 || len <= 1) {
        dragXSV.value = withSpring(0, { damping: 16, stiffness: 220 });
        return;
      }
      if (Math.abs(e.translationX) > cardWidth * 0.18) {
        dragXSV.value = 0;
        if (e.translationX < 0) {
          runOnJS(startNext)();
        } else {
          runOnJS(startPrev)();
        }
      } else {
        dragXSV.value = withSpring(0, { damping: 16, stiffness: 220 });
      }
    });

  const tapGesture = Gesture.Tap().onEnd((_e, success) => {
    if (success && busySV.value === 0) {
      runOnJS(handleTapFront)();
    }
  });

  const composedGesture = Gesture.Exclusive(panGesture, tapGesture);

  if (len === 0) return null;

  if (len === 1) {
    return (
      <View
        style={[
          styles.deckContainer,
          { width: cardWidth + cardWidth * 0.22, height: cardHeight + 36 },
          style,
        ]}
      >
        <View style={[styles.layerBase, { width: cardWidth, height: cardHeight }]}>
          {renderCard(items[0], { isFront: true, itemIndex: 0 })}
        </View>
      </View>
    );
  }

  // 构建围绕当前索引的小窗口图层，保持 key 稳定避免闪烁
  const windowPositions: number[] = [];
  const seen = new Set<number>();
  for (let offset = -1; offset <= effectiveVisible + 1; offset++) {
    const pos = ((settledIdx + offset) % len + len) % len;
    if (!seen.has(pos)) {
      seen.add(pos);
      windowPositions.push(pos);
    }
  }

  return (
    <GestureDetector gesture={composedGesture}>
      <View
        style={[
          styles.deckContainer,
          {
            width: Math.round(cardWidth * 1.24),
            height: cardHeight + Math.round(cardHeight * 0.14),
          },
          style,
        ]}
      >
        {windowPositions.map((pos) => (
          <SwapDeckLayer
            key={getKey(items[pos], pos)}
            item={items[pos]}
            pos={pos}
            len={len}
            maxVisible={effectiveVisible}
            cardWidth={cardWidth}
            cardHeight={cardHeight}
            indexSV={indexSV}
            progressSV={progressSV}
            dragXSV={dragXSV}
            isFrontJS={pos === settledIdx}
            renderCard={renderCard}
          />
        ))}
      </View>
    </GestureDetector>
  );
}

export const CardSwapDeck = forwardRef(CardSwapDeckInner) as <T>(
  props: CardSwapDeckProps<T> & { ref?: React.ForwardedRef<CardSwapDeckRef> }
) => React.ReactElement | null;

const styles = StyleSheet.create({
  deckContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  layerBase: {
    position: 'absolute',
    borderRadius: 20,
    overflow: 'visible',
  },
});
