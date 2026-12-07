import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { CardRepository } from '../../services/CardRepository';
import { CollectionRepository } from '../../services/CollectionRepository';
import { CardDefinition, UserCardInstance } from '../../types/card';
import { DoodleSparkle } from '../../components/DoodleDeco';
import { TcgHoloCard } from '../../components/TcgHoloCard';
import { FullscreenThemeBackground } from '../../components/FullscreenThemeBackground';
import { useTheme } from '../../theme/ThemeContext';
import { componentSizes, typography } from '../../theme/tokens';
import { SettingsRepository } from '../../services/SettingsRepository';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = Math.min(SCREEN_WIDTH - 64, 320);
const CARD_HEIGHT = Math.round(CARD_WIDTH * 1.4);

export default function CardRevealScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const params = useLocalSearchParams<{ instanceId: string; cardId: string }>();

  const [card, setCard] = useState<CardDefinition | null>(null);
  const [instance, setInstance] = useState<UserCardInstance | null>(null);
  const [loading, setLoading] = useState(true);

  // Entrance animation values
  const scale = useSharedValue(0.85);
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(30);

  useEffect(() => {
    let mounted = true;

    async function load() {
      try {
        const settings = await SettingsRepository.getSettings();

        if (params.cardId) {
          const c = await CardRepository.getCardById(params.cardId);
          if (mounted && c) setCard(c);
        }
        if (params.instanceId) {
          const inst = await CollectionRepository.getInstanceById(params.instanceId);
          if (mounted && inst) setInstance(inst);
        }

        if (!mounted) return;

        if (settings.reduceMotion) {
          scale.value = 1;
          opacity.value = 1;
          translateY.value = 0;
        } else {
          scale.value = withSpring(1, { damping: 14, stiffness: 100 });
          opacity.value = withTiming(1, { duration: 400 });
          translateY.value = withSpring(0, { damping: 14 });
        }

        if (settings.hapticsEnabled && Platform.OS !== 'web') {
          try {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          } catch {
            // ignore
          }
        }
      } catch (err) {
        console.warn('[CardReveal] Failed to load reveal card:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void load();

    return () => {
      mounted = false;
    };
  }, [params.cardId, params.instanceId]);

  const animatedCardStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { scale: scale.value },
      { translateY: translateY.value },
    ],
  }));

  const handleAcceptTask = async () => {
    if (params.instanceId) {
      await CollectionRepository.acceptTask(params.instanceId);
    }
    router.replace({
      pathname: `/card/${params.instanceId}` as any,
    });
  };

  const handleGoHome = () => {
    router.replace('/(tabs)');
  };

  if (loading) {
    return (
      <View style={[styles.screen, styles.center]}>
        <FullscreenThemeBackground />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>正在揭晓卡片...</Text>
      </View>
    );
  }

  if (!card) {
    return (
      <View style={[styles.screen, styles.center]}>
        <FullscreenThemeBackground />
        <Text style={[styles.errorTitle, { color: colors.textPrimary }]}>未找到该卡片数据</Text>
        <Text style={[styles.errorSub, { color: colors.textSecondary }]}>卡片编号可能无效或尚未收录</Text>
        <TouchableOpacity
          style={[styles.errorButton, { backgroundColor: colors.brand }]}
          onPress={handleGoHome}
          activeOpacity={0.8}
        >
          <Text style={styles.errorButtonText}>返回首页</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const surfaceBg = isDark ? 'rgba(17, 19, 27, 0.88)' : 'rgba(255, 255, 255, 0.94)';

  return (
    <View
      style={[
        styles.screen,
        {
          paddingTop: Math.max(insets.top, 20),
          paddingBottom: Math.max(insets.bottom, 20),
          paddingHorizontal: componentSizes.pageHorizontalPadding, // 20 px
        },
      ]}
    >
      {/* 独立全屏双主题背景 */}
      <FullscreenThemeBackground />

      {/* Header Tag: 胶囊高度 32 px */}
      <View
        style={[
          styles.headerPill,
          {
            backgroundColor: surfaceBg,
            borderColor: colors.border,
          },
        ]}
      >
        <DoodleSparkle size={14} color={colors.gold} />
        <Text style={[styles.headerPillText, { color: colors.textPrimary }]}>
          今日奇遇卡片揭晓
        </Text>
        <DoodleSparkle size={14} color={colors.gold} />
      </View>

      {/* Main Card */}
      <Animated.View style={[styles.cardContainer, animatedCardStyle]}>
        <TcgHoloCard
          card={card}
          isSealed={instance?.status === 'SEALED'}
          tier={(card.tier as any) || 'rare'}
          cardWidth={CARD_WIDTH}
        />
      </Animated.View>

      {/* Task Preview Box: 大面板圆角 22 px */}
      <View
        style={[
          styles.taskBox,
          {
            backgroundColor: surfaceBg,
            borderColor: colors.border,
          },
        ]}
      >
        <View style={styles.taskBoxHeader}>
          <Text style={[styles.taskBoxLabel, { color: colors.textSecondary }]}>
            关联生活奇遇任务
          </Text>
          <Text style={[styles.taskBoxDuration, { color: colors.gold }]}>
            约 {card.taskDurationMinutes} 分钟
          </Text>
        </View>
        <Text style={[styles.taskBoxTitle, { color: colors.textPrimary }]}>
          {card.taskTitle}
        </Text>
      </View>

      {/* Action Buttons: 主按钮高度 50px, 次按钮高度 46px */}
      <View style={styles.actionRow}>
        <TouchableOpacity
          style={[
            styles.acceptButton,
            {
              backgroundColor: isDark ? '#163E70' : '#24445C',
              borderColor: isDark ? 'rgba(101, 189, 242, 0.45)' : 'rgba(214, 174, 114, 0.45)',
              shadowColor: isDark ? colors.holoBlue : colors.gold,
            },
          ]}
          onPress={handleAcceptTask}
          activeOpacity={0.85}
        >
          <Text style={styles.acceptButtonText}>接受这个小奇遇 →</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.secondaryButton,
            {
              borderColor: colors.border,
              backgroundColor: isDark ? 'rgba(16, 38, 64, 0.7)' : 'rgba(255, 253, 247, 0.85)',
            },
          ]}
          onPress={handleGoHome}
          activeOpacity={0.7}
        >
          <Text style={[styles.secondaryButtonText, { color: colors.textSecondary }]}>
            稍后再做 · 回到首页
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
    position: 'relative',
  },
  center: {
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '500',
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 8,
  },
  errorSub: {
    fontSize: 13,
    marginBottom: 20,
  },
  errorButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: componentSizes.buttonPrimaryRadius, // 25 px
  },
  errorButtonText: {
    color: '#FAF7F2',
    fontSize: 14,
    fontWeight: '700',
  },
  headerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    height: componentSizes.buttonPillHeight, // 32 px
    borderRadius: componentSizes.buttonPillRadius, // 16 px
    borderWidth: 1,
    marginTop: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  headerPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  cardContainer: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: componentSizes.cardRadius, // 16 px
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 18,
    elevation: 6,
    position: 'relative',
  },
  taskBox: {
    width: '100%',
    padding: 16,
    borderRadius: componentSizes.panelRadius, // 22 px
    borderWidth: 1.2,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  taskBoxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  taskBoxLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  taskBoxDuration: {
    fontSize: 12,
    fontWeight: '700',
  },
  taskBoxTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  actionRow: {
    width: '100%',
    alignItems: 'center',
    gap: 10,
  },
  acceptButton: {
    width: '100%',
    height: componentSizes.buttonPrimaryHeight, // 严格规范 50 px
    borderRadius: componentSizes.buttonPrimaryRadius, // 严格规范 25 px
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  acceptButtonText: {
    color: '#FAF7F2',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 1,
  },
  secondaryButton: {
    width: '100%',
    height: componentSizes.buttonSecondaryHeight, // 严格规范 46 px
    borderRadius: componentSizes.buttonSecondaryRadius, // 严格规范 23 px
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.2,
  },
  secondaryButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
