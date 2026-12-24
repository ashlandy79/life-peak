import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { Image } from 'expo-image';
import Svg, { Path } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolate,
  Easing,
} from 'react-native-reanimated';
import type { CardDefinition } from '../types/card';
import type { CardBackMemorySnapshot } from '../core/tcgTypes';
import { StaticCardView } from './StaticCardView';
import { GoldWaxSeal } from './GoldWaxSeal';
import { MINDSTONE_SWIRL_PATH } from '../utils/mindstoneVectors';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export interface PearlBlueFoilCardProps {
  card?: CardDefinition;
  width?: number;
  height?: number;
  isSealed?: boolean;
  flipped?: boolean;
  onToggleFlip?: () => void;
  memoryBackData?: CardBackMemorySnapshot;
  isDarkTheme?: boolean;
}

/**
 * LIFE PACK V3.0 — 原生端 / 轻量省电模式 2.5D 实体卡与 180° 可翻转档案纸卡背
 * 正面完全复用融合图 2（mymind）风格的 StaticCardView，背面呈现实体档案纸与拍立得记忆。
 */
export const PearlBlueFoilCard: React.FC<PearlBlueFoilCardProps> = ({
  card,
  width = Math.min(SCREEN_WIDTH - 48, 304),
  height,
  isSealed = false,
  flipped = false,
  onToggleFlip,
  memoryBackData,
}) => {
  const safeW = Math.max(120, Math.round(width));
  const safeH = Math.round(height || safeW * (4 / 3));
  const flipProgress = useSharedValue(flipped ? 180 : 0);

  useEffect(() => {
    flipProgress.value = withTiming(flipped ? 180 : 0, {
      duration: 520,
      easing: Easing.out(Easing.cubic),
    });
  }, [flipped]);

  const frontStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1200 },
      { rotateY: `${flipProgress.value}deg` },
    ],
    opacity: interpolate(flipProgress.value, [0, 89, 90, 180], [1, 1, 0, 0]),
  }));

  const backStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1200 },
      { rotateY: `${flipProgress.value - 180}deg` },
    ],
    opacity: interpolate(flipProgress.value, [0, 89, 90, 180], [0, 0, 1, 1]),
  }));

  const isSeasonal = card?.editionType === 'seasonal';

  return (
    <TouchableOpacity
      activeOpacity={0.96}
      onPress={onToggleFlip}
      disabled={!onToggleFlip}
      style={[styles.stage, { width: safeW, height: safeH }]}
    >
      <Animated.View style={[styles.face, frontStyle]}>
        <StaticCardView
          card={card}
          width={safeW}
          height={safeH}
          isSealed={isSealed}
        />
      </Animated.View>

      <Animated.View
        style={[
          styles.face,
          styles.backPaper,
          {
            borderRadius: Math.round(safeW * 0.056),
            backgroundColor: isSeasonal ? '#161B31' : '#F3F6FB',
            borderColor: isSeasonal ? 'rgba(186,230,253,0.32)' : 'rgba(24,24,27,0.10)',
          },
          backStyle,
        ]}
      >
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 220 314"
          preserveAspectRatio="none"
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        >
          <Path
            d={MINDSTONE_SWIRL_PATH}
            fillRule="evenodd"
            fill={isSeasonal ? 'rgba(147,197,253,0.08)' : 'rgba(203,212,226,0.34)'}
          />
        </Svg>
        <View style={styles.backHeader}>
          <Text
            style={[
              styles.backCode,
              { color: isSeasonal ? '#BAE6FD' : '#8A7E72' },
            ]}
          >
            {memoryBackData?.dateText || 'LIFE PACK ARCHIVE'}
          </Text>
          <Text
            style={[
              styles.backSerial,
              { color: isSeasonal ? '#E0F2FE' : '#B38544' },
            ]}
          >
            {memoryBackData?.personalSerialText || card?.cardCode || 'NO.001'}
          </Text>
        </View>

        <Text
          style={[
            styles.backTitle,
            { color: isSeasonal ? '#F8FAFC' : '#18181B' },
          ]}
          numberOfLines={1}
        >
          {card?.title || '生活收藏卡'}
        </Text>

        {memoryBackData?.photoUrl ? (
          <View style={styles.polaroidFrame}>
            <Image
              source={{ uri: memoryBackData.photoUrl }}
              style={styles.polaroidImg}
              contentFit="cover"
            />
          </View>
        ) : null}

        <View
          style={[
            styles.noteArea,
            {
              backgroundColor: isSeasonal
                ? 'rgba(255,255,255,0.06)'
                : 'rgba(24,24,27,0.035)',
            },
          ]}
        >
          {memoryBackData?.noteText ? (
            <Text
              style={[
                styles.noteText,
                { color: isSeasonal ? '#E2E8F0' : '#27272A' },
              ]}
            >
              “{memoryBackData.noteText}”
            </Text>
          ) : (
            <Text
              style={[
                styles.blankText,
                { color: isSeasonal ? 'rgba(226,232,240,0.6)' : '#8A7E72' },
              ]}
            >
              ✦ 此刻已安静留存，卡背保留温润空白纸面
            </Text>
          )}
          {memoryBackData?.locationText ? (
            <Text
              style={[
                styles.locText,
                { color: isSeasonal ? '#93C5FD' : '#78716C' },
              ]}
            >
              @ {memoryBackData.locationText}
            </Text>
          ) : null}
        </View>

        <View style={styles.backFooter}>
          <View style={{ marginLeft: -6, marginBottom: -4 }}>
            <GoldWaxSeal size={58} autoPlay={flipped} playKey={flipped ? 1 : 0} />
          </View>
          <View style={{ alignItems: 'flex-end', gap: 2 }}>
            <Text
              style={[
                styles.backFootMeta,
                { color: isSeasonal ? 'rgba(226,232,240,0.52)' : '#979189' },
              ]}
            >
              PERSONAL MEMORY · PRIVATE
            </Text>
            <Text style={[styles.backStamp, { color: isSeasonal ? '#BAE6FD' : '#B38544' }]}>
              ✦ 鎏金火漆已印
            </Text>
          </View>
        </View>
      </Animated.View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  stage: {
    position: 'relative',
  },
  face: {
    ...StyleSheet.absoluteFill,
    backfaceVisibility: 'hidden',
  },
  backPaper: {
    borderWidth: 1.5,
    padding: 20,
    justifyContent: 'space-between',
    gap: 10,
  },
  backHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  backCode: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.6,
  },
  backSerial: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  backTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  polaroidFrame: {
    backgroundColor: '#FFFFFF',
    padding: 8,
    paddingBottom: 18,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
  },
  polaroidImg: {
    width: '100%',
    height: 126,
    borderRadius: 4,
  },
  noteArea: {
    flex: 1,
    borderRadius: 14,
    padding: 14,
    justifyContent: 'center',
    gap: 8,
  },
  noteText: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: '500',
  },
  blankText: {
    fontSize: 12.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  locText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  backFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  backFootMeta: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  backStamp: {
    fontSize: 11,
    fontWeight: '700',
  },
});
