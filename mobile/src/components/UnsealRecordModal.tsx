import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  Platform,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../theme/ThemeContext';
import { AppIcon } from './AppIcon';

export type UnsealRecordOption = 'photo' | 'text' | 'voice' | 'none';

interface UnsealRecordModalProps {
  visible: boolean;
  cardTitle?: string;
  recordPrompt?: string;
  quickReplies?: string[];
  fallbackPlan?: string;
  onClose: () => void;
  onConfirm: (option: UnsealRecordOption, content?: string) => void;
}

const DEFAULT_QUICK_REPLIES = [
  '居然比想象中治愈 ✦',
  '虽然有点抽象但很快乐',
  '今天也算给自己放了个小假',
];

export const UnsealRecordModal: React.FC<UnsealRecordModalProps> = ({
  visible,
  cardTitle,
  recordPrompt,
  quickReplies,
  fallbackPlan,
  onClose,
  onConfirm,
}) => {
  const { colors, isDark } = useTheme();
  const [selectedOption, setSelectedOption] = useState<UnsealRecordOption>('text');
  const [inputText, setInputText] = useState('');

  useEffect(() => {
    if (visible) {
      setSelectedOption('text');
      setInputText('');
    }
  }, [visible]);

  const triggerHaptic = () => {
    if (Platform.OS !== 'web') {
      try {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {
        // ignore
      }
    }
  };

  const handleSelect = (option: UnsealRecordOption) => {
    triggerHaptic();
    setSelectedOption(option);
  };

  const handleTapQuickReply = (reply: string) => {
    triggerHaptic();
    setSelectedOption('text');
    setInputText((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return reply;
      if (trimmed.includes(reply)) return trimmed;
      return `${trimmed} ${reply}`;
    });
  };

  const handleConfirm = () => {
    triggerHaptic();
    const cleaned = inputText.trim();
    onConfirm(selectedOption, selectedOption === 'text' ? cleaned : undefined);
  };

  const activePrompt = recordPrompt?.trim() || '要不要给此刻留下一点真实的回声？';
  const chips = quickReplies && quickReplies.length > 0 ? quickReplies : DEFAULT_QUICK_REPLIES;

  const modalBg = isDark ? '#11131B' : '#FFFFFF';
  const subSurface = isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(13, 16, 23, 0.04)';
  const accentCyan = isDark ? colors.holoBlue : '#0EA5E9';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={onClose}
        />

        <View style={[styles.modalCard, { backgroundColor: modalBg, borderColor: colors.border }]}>
          {/* 顶部策展标尺 */}
          <View style={styles.metaRow}>
            <Text style={[styles.metaTag, { color: accentCyan }]}>
              {cardTitle ? `UNSEAL // ${cardTitle}` : 'UNSEAL // MEMORY ARCHIVE'}
            </Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={[styles.closeText, { color: colors.textSecondary }]}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* 卡片专属灵魂一问 */}
          <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
            {activePrompt}
          </Text>

          {/* 可选平替完成提示 */}
          {fallbackPlan ? (
            <View style={[styles.fallbackPill, { backgroundColor: subSurface, borderColor: colors.border }]}>
              <Text style={[styles.fallbackText, { color: colors.textSecondary }]}>
                ✦ 偷懒平替同样算数：{fallbackPlan}
              </Text>
            </View>
          ) : null}

          {/* 4 种留念方式 */}
          <View style={styles.optionsRow}>
            {(
              [
                { key: 'photo', label: '拍照', icon: 'camera' },
                { key: 'text', label: '写一句', icon: 'edit' },
                { key: 'voice', label: '录言', icon: 'mic' },
                { key: 'none', label: '直接解封', icon: 'mail' },
              ] as const
            ).map((item) => {
              const active = selectedOption === item.key;
              return (
                <TouchableOpacity
                  key={item.key}
                  style={styles.optionItem}
                  onPress={() => handleSelect(item.key)}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconCircle,
                      {
                        backgroundColor: active
                          ? isDark
                            ? 'rgba(124, 232, 255, 0.16)'
                            : 'rgba(14, 165, 233, 0.12)'
                          : subSurface,
                        borderColor: active ? accentCyan : colors.border,
                      },
                    ]}
                  >
                    <AppIcon
                      name={item.icon}
                      size={20}
                      color={active ? accentCyan : colors.textSecondary}
                    />
                  </View>
                  <Text
                    style={[
                      styles.optionLabel,
                      { color: active ? colors.textPrimary : colors.textSecondary },
                      active && styles.optionLabelActive,
                    ]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* 专属问答输入框 + 一键情绪快答贴纸 */}
          {selectedOption === 'text' && (
            <View style={styles.textSection}>
              <View style={styles.quickRepliesWrap}>
                {chips.slice(0, 3).map((reply) => (
                  <TouchableOpacity
                    key={reply}
                    onPress={() => handleTapQuickReply(reply)}
                    activeOpacity={0.75}
                    style={[
                      styles.quickChip,
                      {
                        backgroundColor: subSurface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.quickChipText, { color: colors.gold }]}>
                      + {reply}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View
                style={[
                  styles.inputContainer,
                  {
                    backgroundColor: subSurface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <TextInput
                  style={[styles.textInput, { color: colors.textPrimary }]}
                  placeholder="写下一句真实感受，会印在解封后的拍立得卡背..."
                  placeholderTextColor={colors.textSecondary}
                  multiline
                  numberOfLines={3}
                  value={inputText}
                  onChangeText={setInputText}
                />
              </View>
            </View>
          )}

          {/* 确认解封主按钮 */}
          <TouchableOpacity
            style={[
              styles.confirmButton,
              { backgroundColor: isDark ? '#F4F6FA' : '#0D1017' },
            ]}
            onPress={handleConfirm}
            activeOpacity={0.85}
          >
            <Text style={[styles.confirmButtonText, { color: isDark ? '#08090D' : '#F4F6FA' }]}>
              {selectedOption === 'none' ? '✦ 立即破封入册' : '✦ 留存这一刻并破封'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(4, 5, 8, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 24,
    paddingTop: 18,
    paddingBottom: 20,
    paddingHorizontal: 20,
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.4,
    shadowRadius: 24,
    elevation: 14,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  metaTag: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  closeText: {
    fontSize: 14,
    fontWeight: '600',
  },
  modalTitle: {
    fontSize: 16.5,
    lineHeight: 24,
    fontWeight: '800',
    marginBottom: 12,
    letterSpacing: 0.2,
  },
  fallbackPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 14,
  },
  fallbackText: {
    fontSize: 11,
    lineHeight: 16,
  },
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  optionItem: {
    alignItems: 'center',
    flex: 1,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  optionLabel: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  optionLabelActive: {
    fontWeight: '800',
  },
  textSection: {
    gap: 10,
    marginBottom: 16,
  },
  quickRepliesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  quickChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  quickChipText: {
    fontSize: 11,
    fontWeight: '600',
  },
  inputContainer: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  textInput: {
    fontSize: 13.5,
    minHeight: 62,
    textAlignVertical: 'top',
    lineHeight: 20,
  },
  confirmButton: {
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmButtonText: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
});
