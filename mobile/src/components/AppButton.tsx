import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
  Platform,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../theme/ThemeContext';
import { componentSizes, typography } from '../theme/tokens';
import { SettingsRepository } from '../services/SettingsRepository';

export type AppButtonVariant = 'primary' | 'secondary' | 'pill' | 'ghost';

export interface AppButtonProps {
  title: string;
  onPress: () => void;
  variant?: AppButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  style?: ViewStyle | ViewStyle[];
  textStyle?: TextStyle | TextStyle[];
  hapticStyle?: Haptics.ImpactFeedbackStyle;
}

/**
 * LIFE PACK 规范按钮组件
 * 严格遵照《按钮与组件》要求：
 * - 主按钮: 高度 50 px, 圆角 25 px
 * - 次按钮: 高度 46 px, 圆角 23 px
 * - 胶囊按钮: 高度 32 px, 圆角 16 px
 * - 完备的默认、按压、禁用、加载四态
 */
export const AppButton: React.FC<AppButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  icon,
  iconPosition = 'left',
  style,
  textStyle,
  hapticStyle = Haptics.ImpactFeedbackStyle.Light,
}) => {
  const { colors, isDark } = useTheme();

  const handlePress = async () => {
    if (disabled || loading) return;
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

  // 根据形态与主题计算尺寸与色彩
  let height = componentSizes.buttonPrimaryHeight;
  let borderRadius = componentSizes.buttonPrimaryRadius;
  let backgroundColor = colors.brand;
  let borderColor = 'transparent';
  let borderWidth = 0;
  let textColor = isDark ? '#F4F1E9' : '#FFFFFF';
  let fontSize = 16;
  let fontWeight: any = '700';

  if (variant === 'primary') {
    height = componentSizes.buttonPrimaryHeight;
    borderRadius = componentSizes.buttonPrimaryRadius;
    if (isDark) {
      backgroundColor = '#163E70';
      borderColor = 'rgba(101, 189, 242, 0.45)';
      borderWidth = 1.2;
      textColor = '#F4F1E9';
    } else {
      backgroundColor = '#24445C';
      borderColor = 'rgba(214, 174, 114, 0.4)';
      borderWidth = 1;
      textColor = '#FFFFFF';
    }
  } else if (variant === 'secondary') {
    height = componentSizes.buttonSecondaryHeight;
    borderRadius = componentSizes.buttonSecondaryRadius;
    backgroundColor = isDark ? 'rgba(16, 38, 64, 0.85)' : 'rgba(255, 253, 247, 0.9)';
    borderColor = colors.border;
    borderWidth = 1.2;
    textColor = colors.textPrimary;
    fontSize = 14;
    fontWeight = '600';
  } else if (variant === 'pill') {
    height = componentSizes.buttonPillHeight;
    borderRadius = componentSizes.buttonPillRadius;
    backgroundColor = isDark ? 'rgba(22, 62, 112, 0.65)' : 'rgba(243, 237, 226, 0.85)';
    borderColor = colors.border;
    borderWidth = 1;
    textColor = colors.textPrimary;
    fontSize = 13;
    fontWeight = '600';
  } else if (variant === 'ghost') {
    height = componentSizes.buttonSecondaryHeight;
    borderRadius = componentSizes.buttonSecondaryRadius;
    backgroundColor = 'transparent';
    borderColor = 'transparent';
    borderWidth = 0;
    textColor = colors.textSecondary;
    fontSize = 13;
    fontWeight = '500';
  }

  const isDisabled = disabled || loading;

  return (
    <TouchableOpacity
      onPress={handlePress}
      disabled={isDisabled}
      activeOpacity={0.78}
      style={[
        styles.base,
        {
          height,
          borderRadius,
          backgroundColor,
          borderColor,
          borderWidth,
          opacity: disabled ? 0.45 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={textColor}
          style={styles.spinner}
        />
      ) : (
        <>
          {icon && iconPosition === 'left' ? <>{icon}</> : null}
          <Text
            style={[
              styles.text,
              {
                color: textColor,
                fontSize,
                fontWeight,
                marginLeft: icon && iconPosition === 'left' ? 6 : 0,
                marginRight: icon && iconPosition === 'right' ? 6 : 0,
              },
              textStyle,
            ]}
          >
            {title}
          </Text>
          {icon && iconPosition === 'right' ? <>{icon}</> : null}
        </>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  text: {
    letterSpacing: 0.5,
  },
  spinner: {
    marginVertical: 2,
  },
});
