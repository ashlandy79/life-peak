import React, { useState } from 'react';
import {
  Linking,
  Modal,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PLAYER_LETTER } from '../config/playerLetter';
import { useTheme } from '../theme/ThemeContext';

const LETTER_READ_VERSION_KEY = 'lifepack_letter_read_version';

export async function hasUnreadPlayerLetter(): Promise<boolean> {
  try {
    const readVersion = await AsyncStorage.getItem(LETTER_READ_VERSION_KEY);
    return readVersion !== PLAYER_LETTER.version;
  } catch {
    return true;
  }
}

export async function markPlayerLetterRead(): Promise<void> {
  try {
    await AsyncStorage.setItem(LETTER_READ_VERSION_KEY, PLAYER_LETTER.version);
  } catch {
    // ignore
  }
}

interface LetterToPlayersModalProps {
  visible: boolean;
  onClose: () => void;
}

async function copyTextCrossPlatform(text: string): Promise<boolean> {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // fallback below
    }
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
  try {
    await Share.share({ message: text });
    return true;
  } catch {
    return false;
  }
}

export const LetterToPlayersModal: React.FC<LetterToPlayersModalProps> = ({
  visible,
  onClose,
}) => {
  const { colors, isDark } = useTheme();
  const [copiedKey, setCopiedKey] = useState<'xhs' | 'bili' | null>(null);

  const handleCopy = async (key: 'xhs' | 'bili', value: string) => {
    const ok = await copyTextCrossPlatform(value);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2200);
    }
  };

  const handleOpenBili = async () => {
    try {
      await Linking.openURL(PLAYER_LETTER.socialAccounts.bilibiliUrl);
    } catch {
      await handleCopy('bili', PLAYER_LETTER.socialAccounts.bilibiliUrl);
    }
  };

  const modalBg = isDark ? '#0D1322' : '#FCF8EE';
  const paperBg = isDark ? 'rgba(255, 255, 255, 0.05)' : '#FFFFFF';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: modalBg, borderColor: colors.border }]}>
          <View style={styles.headerRow}>
            <View>
              <Text style={[styles.tagText, { color: colors.gold }]}>
                💌 {PLAYER_LETTER.dateText}
              </Text>
              <Text style={[styles.title, { color: colors.textPrimary }]}>
                {PLAYER_LETTER.title}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.closeBtn, { borderColor: colors.border }]}
              onPress={onClose}
            >
              <Text style={[styles.closeText, { color: colors.textPrimary }]}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={styles.scrollBody}>
            <Text style={[styles.greeting, { color: colors.textSecondary }]}>
              {PLAYER_LETTER.greeting}
            </Text>

            {/* Changelog */}
            <View style={[styles.sectionBox, { backgroundColor: paperBg, borderColor: colors.border }]}>
              <Text style={[styles.sectionTitle, { color: isDark ? colors.holoBlue : colors.brand }]}>
                ✦ 本期更新日志
              </Text>
              {PLAYER_LETTER.changelog.map((item, idx) => (
                <View key={idx} style={styles.bulletRow}>
                  <Text style={[styles.bulletIndex, { color: colors.gold }]}>0{idx + 1}.</Text>
                  <Text style={[styles.bulletText, { color: colors.textPrimary }]}>{item}</Text>
                </View>
              ))}
            </View>

            {/* IP Notes */}
            <Text style={[styles.subHeading, { color: colors.textPrimary }]}>
              🐾 4 位 IP 主演后台碎碎念
            </Text>
            {PLAYER_LETTER.ipNotes.map((note) => (
              <View
                key={note.ipId}
                style={[styles.ipCard, { backgroundColor: paperBg, borderColor: colors.border }]}
              >
                <Text style={[styles.ipName, { color: colors.gold }]}>
                  {note.emoji} {note.name}
                </Text>
                <Text style={[styles.ipQuote, { color: colors.textSecondary }]}>
                  {note.quote}
                </Text>
              </View>
            ))}

            <Text style={[styles.signOff, { color: colors.textSecondary }]}>
              {PLAYER_LETTER.signOff}
            </Text>
          </ScrollView>

          {/* Private domain actions */}
          <View style={styles.socialRow}>
            <TouchableOpacity
              style={[
                styles.socialBtn,
                {
                  backgroundColor: isDark ? 'rgba(244, 63, 94, 0.16)' : '#FFF1F2',
                  borderColor: 'rgba(244, 63, 94, 0.45)',
                },
              ]}
              onPress={() =>
                handleCopy('xhs', PLAYER_LETTER.socialAccounts.xiaohongshuId)
              }
              activeOpacity={0.8}
            >
              <Text style={[styles.socialBtnTitle, { color: isDark ? '#FDA4AF' : '#BE123C' }]}>
                {copiedKey === 'xhs'
                  ? '✓ 已复制小红书号'
                  : `📕 复制小红书号：${PLAYER_LETTER.socialAccounts.xiaohongshuId}`}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.socialBtn,
                {
                  backgroundColor: isDark ? 'rgba(56, 189, 248, 0.16)' : '#F0F9FF',
                  borderColor: 'rgba(56, 189, 248, 0.45)',
                },
              ]}
              onPress={() =>
                copiedKey === 'bili'
                  ? handleOpenBili()
                  : handleCopy('bili', PLAYER_LETTER.socialAccounts.bilibiliUrl)
              }
              onLongPress={handleOpenBili}
              activeOpacity={0.8}
            >
              <Text style={[styles.socialBtnTitle, { color: isDark ? '#7DD3FC' : '#0369A1' }]}>
                {copiedKey === 'bili' ? '✓ 已复制 B站主页（再点跳转）' : '📺 复制 / 前往 B站主页'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 8, 16, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '85%',
    borderRadius: 24,
    borderWidth: 1.2,
    padding: 18,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontSize: 14,
    fontWeight: '700',
  },
  scrollBody: {
    maxHeight: 430,
  },
  greeting: {
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 12,
  },
  sectionBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 8,
  },
  bulletRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 7,
  },
  bulletIndex: {
    fontSize: 12,
    fontWeight: '800',
  },
  bulletText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
  },
  subHeading: {
    fontSize: 13.5,
    fontWeight: '800',
    marginBottom: 8,
  },
  ipCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
    marginBottom: 8,
  },
  ipName: {
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 3,
  },
  ipQuote: {
    fontSize: 12,
    lineHeight: 17,
  },
  signOff: {
    fontSize: 12,
    fontStyle: 'italic',
    textAlign: 'right',
    marginTop: 8,
    marginBottom: 10,
  },
  socialRow: {
    gap: 8,
    marginTop: 10,
  },
  socialBtn: {
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  socialBtnTitle: {
    fontSize: 12.5,
    fontWeight: '800',
  },
});
