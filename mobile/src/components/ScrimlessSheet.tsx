import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DockCoordinationService } from '../services/DockCoordinationService';
import { MicroSound } from '../services/MicroSoundService';

interface ScrimlessSheetProps {
  /** 唯一标识，用于通知底栏自动退让 */
  sheetId: string;
  visible: boolean;
  onClose: () => void;
  /** 最大高度占屏幕比例 */
  maxHeightRatio?: number;
  /** 面板静态背景色（当未传 animatedBgStyle 时生效） */
  backgroundColor?: string;
  /** 可选 Reanimated 动态背景样式（用于心情流体渐变画布） */
  animatedBgStyle?: any;
  borderColor?: string;
  /** 顶部拖拽条颜色 */
  grabberColor?: string;
  /** 内容水平内边距（默认 18，全出血流体画布可传 0） */
  contentPaddingHorizontal?: number;
  /** 全出血背景装饰层（渲染在圆角容器内部、内容层下方） */
  backgroundDecor?: React.ReactNode;
  children: React.ReactNode;
}

// 精确对齐参考视频 03 曲线：cubic-bezier(.32, .88, .28, 1) / 550ms
const SCRIMLESS_EASE = Easing.bezier(0.32, 0.88, 0.28, 1);

/**
 * 源自参考视频 03 · Scrimless Sheet（不压暗的弹出面板）：
 * - 不加任何全屏暗遮罩层，背后的头图保持 100% 明亮、可滑动、可点击
 * - 面板以 cubic-bezier(.32, .88, .28, 1) 在 550ms 内柔和升起
 * - 纵向向下拖拽超过 40px 即可顺滑收回，同时自动通知底部 Floating Dock 让位/回归
 * - 支持横向手势豁免（failOffsetX），确保内部弧形心情罗盘左右拨动零冲突
 */
export const ScrimlessSheet: React.FC<ScrimlessSheetProps> = ({
  sheetId,
  visible,
  onClose,
  maxHeightRatio = 0.72,
  backgroundColor = 'rgba(20, 23, 33, 0.96)',
  animatedBgStyle,
  borderColor = 'rgba(255, 255, 255, 0.14)',
  grabberColor = 'rgba(255, 255, 255, 0.28)',
  contentPaddingHorizontal = 18,
  backgroundDecor,
  children,
}) => {
  const insets = useSafeAreaInsets();
  const { height: screenH, width: screenW } = useWindowDimensions();
  const isDesktop = screenW >= 960;
  const offscreenY = Math.max(540, Math.round(screenH * Math.max(0.75, maxHeightRatio + 0.08)));

  const [shouldRender, setShouldRender] = useState(visible);
  const translateY = useSharedValue(offscreenY);
  const dragOffset = useSharedValue(0);

  useEffect(() => {
    DockCoordinationService.setSheetOpen(sheetId, visible);
    return () => {
      DockCoordinationService.setSheetOpen(sheetId, false);
    };
  }, [sheetId, visible]);

  useEffect(() => {
    if (visible) {
      setShouldRender(true);
      dragOffset.value = 0;
      translateY.value = offscreenY;
      requestAnimationFrame(() => {
        translateY.value = withTiming(0, {
          duration: 550,
          easing: SCRIMLESS_EASE,
        });
      });
    } else if (shouldRender) {
      translateY.value = withTiming(
        offscreenY,
        { duration: 300, easing: Easing.out(Easing.cubic) },
        (finished) => {
          if (finished) {
            runOnJS(setShouldRender)(false);
          }
        }
      );
    }
  }, [visible, offscreenY]);

  const dismissFromGesture = () => {
    MicroSound.tick();
    onClose();
  };

  // 纵向主导下拉超过 40px 自动收回；横向超过 16px 立即让权给内部罗盘拨盘
  const panGesture = Gesture.Pan()
    .activeOffsetY(12)
    .failOffsetX([-16, 16])
    .onUpdate((e) => {
      if (e.translationY > 0) {
        dragOffset.value = e.translationY;
      } else {
        dragOffset.value = e.translationY * 0.12;
      }
    })
    .onEnd((e) => {
      if (e.translationY > 40 || e.velocityY > 650) {
        dragOffset.value = withTiming(offscreenY, {
          duration: 260,
          easing: Easing.out(Easing.cubic),
        });
        runOnJS(dismissFromGesture)();
      } else {
        dragOffset.value = withSpring(0, { damping: 20, stiffness: 260 });
      }
    });

  const sheetAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value + dragOffset.value }],
  }));

  if (!shouldRender) return null;

  return (
    <View style={styles.host} pointerEvents="box-none">
      <GestureDetector gesture={panGesture}>
        <Animated.View
          style={[
            styles.sheetCard,
            isDesktop && styles.sheetCardDesktop,
            {
              maxHeight: Math.round(screenH * maxHeightRatio),
              backgroundColor,
              borderColor,
              paddingHorizontal: contentPaddingHorizontal,
              paddingBottom: Math.max(insets.bottom, 12) + 6,
            },
            Platform.OS === 'web'
              ? ({ className: 'scrimless-sheet-glass' } as any)
              : null,
            animatedBgStyle,
            sheetAnimStyle,
          ]}
        >
          {/* 可选全出血装饰层（如流体情绪光晕团与水彩晕染波纹） */}
          {backgroundDecor}

          {/* 顶部拖拽握条 */}
          <View style={styles.grabberRow}>
            <View style={[styles.grabberPill, { backgroundColor: grabberColor }]} />
          </View>

          {children}
        </Animated.View>
      </GestureDetector>

      {Platform.OS === 'web' && (
        <style>{`
          .scrimless-sheet-glass {
            backdrop-filter: blur(28px) saturate(185%);
            -webkit-backdrop-filter: blur(28px) saturate(185%);
            box-shadow: 0 -16px 46px rgba(0, 0, 0, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.24) !important;
          }
        `}</style>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    zIndex: 80,
  },
  sheetCard: {
    width: '100%',
    maxWidth: 460,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingTop: 10,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.28,
    shadowRadius: 24,
    elevation: 20,
  },
  sheetCardDesktop: {
    marginBottom: 14,
    borderRadius: 30,
    borderBottomWidth: 1,
    maxWidth: 490,
  },
  grabberRow: {
    alignItems: 'center',
    paddingVertical: 4,
    marginBottom: 4,
    zIndex: 6,
  },
  grabberPill: {
    width: 40,
    height: 4.5,
    borderRadius: 2.5,
  },
});
