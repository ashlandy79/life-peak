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
    return false;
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

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.headerRow}>
            <View>
              <Text style={[styles.tagText, { color: colors.textMuted }]}>
                {PLAYER_LETTER.dateText}
              </Text>
              <Text style={[styles.title, { color: colors.textPrimary }]}>
                {PLAYER_LETTER.title}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.closeBtn, { borderColor: colors.border }]}
              onPress={onClose}
              activeOpacity={0.75}
            >
              <Text style={[styles.closeText, { color: colors.textPrimary }]}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={styles.scrollBody}>
            <Text style={[styles.greeting, { color: colors.textSecondary }]}>
              {PLAYER_LETTER.greeting}
            </Text>

            <View
              style={[
                styles.sectionBox,
                { backgroundColor: colors.bg, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                V2.1 理念说明
              </Text>
              {PLAYER_LETTER.changelog.map((item, idx) => (
                <View key={idx} style={styles.bulletRow}>
                  <Text style={[styles.bulletIndex, { color: colors.gold }]}>
                    0{idx + 1}
                  </Text>
                  <Text style={[styles.bulletText, { color: colors.textSecondary }]}>
                    {item}
                  </Text>
                </View>
              ))}
            </View>

            <Text style={[styles.subHeading, { color: colors.textPrimary }]}>
              来自四位角色的小纸条
            </Text>
            {PLAYER_LETTER.ipNotes.map((note) => (
              <View
                key={note.ipId}
                style={[
                  styles.ipCard,
                  { backgroundColor: colors.bg, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.ipName, { color: colors.textPrimary }]}>
                  {note.name}
                </Text>
                <Text style={[styles.ipQuote, { color: colors.textSecondary }]}>
                  {note.quote}
                </Text>
              </View>
            ))}

            <Text style={[styles.signOff, { color: colors.textMuted }]}>
              {PLAYER_LETTER.signOff}
            </Text>
          </ScrollView>

          <View style={styles.socialRow}>
            <TouchableOpacity
              style={[
                styles.socialBtn,
                {
                  backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : colors.bg,
                  borderColor: colors.border,
                },
              ]}
              onPress={() =>
                handleCopy('xhs', PLAYER_LETTER.socialAccounts.xiaohongshuId)
              }
              activeOpacity={0.8}
            >
              <Text style={[styles.socialBtnTitle, { color: colors.textPrimary }]}>
                {copiedKey === 'xhs'
                  ? '已复制小红书号'
                  : `小红书：${PLAYER_LETTER.socialAccounts.xiaohongshuId}`}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.socialBtn,
                {
                  backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : colors.bg,
                  borderColor: colors.border,
                },
              ]}
              onPress={() =>
                copiedKey === 'bili'
                  ? handleOpenBili()
                  : handleCopy('bili', PLAYER_LETTER.socialAccounts.bilibiliUrl)
              }
              activeOpacity={0.8}
            >
              <Text style={[styles.socialBtnTitle, { color: colors.textPrimary }]}>
                {copiedKey === 'bili' ? '已复制 B站主页（再点跳转）' : 'B站官方主页'}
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
    backgroundColor: 'rgba(10, 12, 18, 0.56)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '84%',
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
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
    fontSize: 13,
    fontWeight: '600',
  },
  scrollBody: {
    maxHeight: 420,
  },
  greeting: {
    fontSize: 13.5,
    lineHeight: 21,
    marginBottom: 14,
  },
  sectionBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 16,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  bulletRow: {
    flexDirection: 'row',
    gap: 8,
  },
  bulletIndex: {
    fontSize: 11.5,
    fontWeight: '700',
    marginTop: 2,
  },
  bulletText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 19,
  },
  subHeading: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },
  ipCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginBottom: 8,
    gap: 4,
  },
  ipName: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  ipQuote: {
    fontSize: 12.5,
    lineHeight: 18.5,
  },
  signOff: {
    fontSize: 12,
    textAlign: 'right',
    marginTop: 10,
    marginBottom: 8,
  },
  socialRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  socialBtn: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  socialBtnTitle: {
    fontSize: 11.5,
    fontWeight: '600',
  },
});
