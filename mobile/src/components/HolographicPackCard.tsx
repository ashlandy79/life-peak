import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Platform,
} from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { CardDefinition } from '../types/card';
import { StaticCardView } from './StaticCardView';
import { SettingsRepository } from '../services/SettingsRepository';
import { useTheme } from '../theme/ThemeContext';
import { componentSizes } from '../theme/tokens';

interface HolographicPackCardProps {
  onOpenPack: () => void;
  packImage?: any;
  quote?: string;
  packTitle?: string;
  isSealedCard?: boolean;
  sealedCard?: CardDefinition;
  onPressCard?: () => void;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = Math.min(SCREEN_WIDTH - 36, 380);
const PACK_WIDTH = Math.round(CARD_WIDTH * 0.65);
const PACK_HEIGHT = Math.round(PACK_WIDTH * (924 / 565));

export const HolographicPackCard: React.FC<HolographicPackCardProps> = ({
  onOpenPack,
  packImage = require('../../assets/packs/pack_sealed_norm.png'),
  quote = '今天也会有好事发生吧',
  packTitle = '城市漫游 · 生活奇遇卡包',
  isSealedCard = false,
  sealedCard,
  onPressCard,
}) => {
  const { colors, isDark } = useTheme();
  const translateY = useSharedValue(0);
  const tiltDeg = useSharedValue(0);

  useEffect(() => {
    let mounted = true;
    SettingsRepository.getSettings().then((settings) => {
      if (!mounted) return;
      if (settings.reduceMotion) {
        translateY.value = 0;
        tiltDeg.value = 0;
      } else {
        translateY.value = withRepeat(
          withSequence(
            withTiming(-6, { duration: 2400, easing: Easing.inOut(Easing.quad) }),
            withTiming(0, { duration: 2400, easing: Easing.inOut(Easing.quad) })
          ),
          -1,
          true
        );
        tiltDeg.value = withRepeat(
          withSequence(
            withTiming(0.8, { duration: 3200, easing: Easing.inOut(Easing.quad) }),
            withTiming(-0.8, { duration: 3200, easing: Easing.inOut(Easing.quad) })
          ),
          -1,
          true
        );
      }
    });

    return () => {
      mounted = false;
    };
  }, []);

  const animatedPackStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { translateY: translateY.value },
        { rotateZ: `${tiltDeg.value}deg` },
      ],
    };
  });

  const handlePress = async () => {
    try {
      const settings = await SettingsRepository.getSettings();
      if (settings.hapticsEnabled && Platform.OS !== 'web') {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }
    } catch {
      // ignore
    }
    if (isSealedCard && onPressCard) {
      onPressCard();
    } else {
      onOpenPack();
    }
  };

  const btnBg = isDark
    ? 'rgba(16, 38, 64, 0.88)'
    : 'rgba(255, 253, 247, 0.92)';
  const btnBorder = isDark
    ? 'rgba(101, 189, 242, 0.55)'
    : 'rgba(214, 174, 114, 0.7)';
  const btnTextColor = isDark ? '#F4F1E9' : colors.brand;
  const accentColor = isDark ? colors.holoBlue : colors.gold;

  return (
    <View style={styles.cardContainer}>
      {/* Central Floating Element: Sealed Card OR Sealed Foil Pack */}
      <TouchableOpacity
        style={styles.touchableCenter}
        onPress={handlePress}
        activeOpacity={0.92}
      >
        <Animated.View style={[styles.packWrapper, animatedPackStyle]}>
          {isSealedCard && sealedCard ? (
            <StaticCardView
              card={sealedCard}
              width={PACK_WIDTH}
              height={PACK_HEIGHT * 0.9}
              isSealed={true}
            />
          ) : (
            <Image
              source={packImage}
              style={styles.packImage}
              contentFit="contain"
              transition={300}
            />
          )}
          {/* Soft shadow */}
          <View
            style={[
              styles.packShadow,
              { backgroundColor: isDark ? 'rgba(0, 0, 0, 0.45)' : 'rgba(38, 56, 74, 0.18)' },
            ]}
          />
        </Animated.View>
      </TouchableOpacity>

      {/* 主操作毛玻璃药丸按钮: 规范高度 50px, 圆角 25px */}
      <TouchableOpacity
        style={[
          styles.ctaButton,
          {
            backgroundColor: btnBg,
            borderColor: btnBorder,
            shadowColor: accentColor,
          },
          { className: isDark ? 'frosted-pill-btn-night' : 'frosted-pill-btn-day' } as any,
        ]}
        onPress={handlePress}
        activeOpacity={0.82}
      >
        <Text style={[styles.ctaSparkle, { color: accentColor }]}>✦</Text>
        <Text style={[styles.ctaButtonText, { color: btnTextColor }]}>
          {isSealedCard ? '查看封印卡片' : '拆开看看'}
        </Text>
        <Text style={[styles.ctaArrow, { color: accentColor }]}>→</Text>
      </TouchableOpacity>

      <style>{`
        .frosted-pill-btn-night {
          backdrop-filter: blur(16px) saturate(180%);
          -webkit-backdrop-filter: blur(16px) saturate(180%);
          box-shadow: 0 8px 24px rgba(101, 189, 242, 0.35), 0 2px 10px rgba(0, 0, 0, 0.4) !important;
          transition: transform 0.2s cubic-bezier(0.2, 0.9, 0.3, 1), box-shadow 0.2s ease;
        }
        .frosted-pill-btn-night:hover {
          transform: scale(1.02);
          box-shadow: 0 10px 30px rgba(101, 189, 242, 0.5), 0 2px 12px rgba(0, 0, 0, 0.5) !important;
        }
        .frosted-pill-btn-night:active {
          transform: scale(0.97);
        }

        .frosted-pill-btn-day {
          backdrop-filter: blur(16px) saturate(180%);
          -webkit-backdrop-filter: blur(16px) saturate(180%);
          box-shadow: 0 8px 20px rgba(214, 174, 114, 0.28), 0 2px 8px rgba(36, 68, 92, 0.12) !important;
          transition: transform 0.2s cubic-bezier(0.2, 0.9, 0.3, 1), box-shadow 0.2s ease;
        }
        .frosted-pill-btn-day:hover {
          transform: scale(1.02);
          box-shadow: 0 10px 24px rgba(214, 174, 114, 0.4), 0 2px 10px rgba(36, 68, 92, 0.16) !important;
        }
        .frosted-pill-btn-day:active {
          transform: scale(0.97);
        }
      `}</style>
    </View>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    width: '100%',
    alignItems: 'center',
    backgroundColor: 'transparent',
    paddingTop: 4,
    paddingBottom: 14,
    position: 'relative',
  },
  touchableCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  packWrapper: {
    width: PACK_WIDTH,
    height: PACK_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 4,
  },
  packImage: {
    width: PACK_WIDTH,
    height: PACK_HEIGHT,
  },
  packShadow: {
    position: 'absolute',
    bottom: -10,
    width: PACK_WIDTH * 0.7,
    height: 14,
    borderRadius: 8,
    zIndex: -1,
  },
  ctaButton: {
    height: componentSizes.buttonPrimaryHeight, // 严格遵照规范 50 px
    borderRadius: componentSizes.buttonPrimaryRadius, // 严格遵照规范 25 px
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 36,
    borderWidth: 1.5,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 6,
    marginTop: 18,
    minWidth: 200,
  },
  ctaSparkle: {
    fontSize: 15,
    fontWeight: '800',
    marginRight: 8,
  },
  ctaButtonText: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  ctaArrow: {
    fontSize: 16,
    fontWeight: '800',
    marginLeft: 8,
  },
});
