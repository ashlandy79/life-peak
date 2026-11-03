import React from 'react';
import {
  TouchableOpacity,
  StyleSheet,
  ViewStyle,
  Platform,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../theme/ThemeContext';
import { componentSizes } from '../theme/tokens';
import { SettingsRepository } from '../services/SettingsRepository';

export interface IconButtonProps {
  onPress: () => void;
  children: React.ReactNode;
  size?: number; // 视觉尺寸 40–44 px
  disabled?: boolean;
  style?: ViewStyle | ViewStyle[];
  hapticStyle?: Haptics.ImpactFeedbackStyle;
}

/**
 * LIFE PACK 规范图标按钮组件
 * 严格遵照《按钮与组件》要求：
 * - 视觉尺寸: 40–44 px (默认 42 px)
 * - 触控区域保证 >= 44 × 44 px (hitSlop 兜底)
 * - 默认、按压、禁用状态
 */
export const IconButton: React.FC<IconButtonProps> = ({
  onPress,
  children,
  size = 42,
  disabled = false,
  style,
  hapticStyle = Haptics.ImpactFeedbackStyle.Light,
}) => {
  const { colors, isDark } = useTheme();

  const handlePress = async () => {
    if (disabled) return;
    try {
      const s = await SettingsRepository.getSettings();
      if (s.hapticsEnabled && Platform.OS !== 'web') {
        Haptics.impactAsync(hapticStyle);
      }
    } catch {
      // ignore
    }
    onPress();
  };

  const backgroundColor = isDark
    ? 'rgba(16, 38, 64, 0.72)'
    : 'rgba(255, 253, 247, 0.85)';
  const borderColor = colors.border;

  // 保证触控区域 >= 44 px
  const hitInset = Math.max(0, Math.ceil((44 - size) / 2));

  return (
    <TouchableOpacity
      onPress={handlePress}
      disabled={disabled}
      activeOpacity={0.7}
      hitSlop={{ top: hitInset, bottom: hitInset, left: hitInset, right: hitInset }}
      style={[
        styles.button,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor,
          borderColor,
          opacity: disabled ? 0.45 : 1,
        },
        style,
      ]}
    >
      {children}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
});
