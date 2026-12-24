import React, { useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  CardDefinition,
  EVENT_MATERIAL_STYLES,
  SEASONAL_MATERIAL_STYLE,
  UserCardInstance,
} from '../types/card';
import type { MemoryRecord } from '../types/memory';
import { StaticCardView } from './StaticCardView';
import { QrCodeMatrixSvg } from './QrCodeMatrixSvg';
import { createCardShareRecord } from '../utils/shareCodec';
import { useTheme } from '../theme/ThemeContext';
import { showNotice } from '../services/NoticeService';

export type ShareTemplateMode = 'clean' | 'qr';

interface SharePosterModalProps {
  visible: boolean;
  card: CardDefinition;
  instance?: UserCardInstance | null;
  memoryRecord?: MemoryRecord | null;
  onClose: () => void;
}

function formatDate(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10).replace(/-/g, '.');
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

/**
 * LIFE PACK V2.1 极简画廊风分享海报弹窗：
 * - 隐私优先：默认不附带任何个人卡背文字，仅展示官方卡面与短句；用户可手动开启开关附带寄语
 * - 去等级化、无拉新赠礼噱头，提供「纯净晒图版（无码）」与「附带预览码版」两种样式
 */
export const SharePosterModal: React.FC<SharePosterModalProps> = ({
  visible,
  card,
  instance,
  memoryRecord,
  onClose,
}) => {
  const router = useRouter();
  const { width: winWidth } = useWindowDimensions();
  const { colors, isDark } = useTheme();

  const posterW = Math.min(winWidth - 36, 356);
  const previewCardW = Math.round(posterW - 44);
  const previewCardH = Math.round(previewCardW * 1.4);

  const [templateMode, setTemplateMode] = useState<ShareTemplateMode>('clean');
  // 隐私保护：默认关闭！绝不未经主动勾选泄露私人记忆文字
  const [includePersonalNote, setIncludePersonalNote] = useState(false);
  const [shareUrl, setShareUrl] = useState('https://lifepack.app');
  const [routePath, setRoutePath] = useState('');

  const recordDate = formatDate(
    memoryRecord?.updatedAt || instance?.collectedAt || instance?.obtainedAt
  );
  const hasPersonalNote = Boolean(memoryRecord?.text?.trim());

  useEffect(() => {
    if (!visible) return;
    setIncludePersonalNote(false);
  }, [visible]);

  useEffect(() => {
    if (!visible || !card) return;
    let active = true;
    createCardShareRecord({
      card,
      instance,
      includePersonalNote,
      personalNote: memoryRecord?.text,
      recordDate,
    }).then((res) => {
      if (active) {
        setShareUrl(res.shareUrl);
        setRoutePath(res.routePath);
      }
    });
    return () => {
      active = false;
    };
  }, [visible, card, instance, includePersonalNote, memoryRecord?.text, recordDate]);

  const editionLabel =
    card.editionType === 'seasonal'
      ? `时节限定 · ${card.seasonalLabel || SEASONAL_MATERIAL_STYLE.label}`
      : `日常小事 · ${EVENT_MATERIAL_STYLES[card.eventCategory]?.label || '慢时光'}`;

  const handleCopyLink = async () => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        showNotice({
          title: '分享链接已复制',
          subtitle: includePersonalNote ? '已附带你勾选的卡背寄语' : '不含私人记忆文字',
          tone: 'success',
        });
        return;
      } catch {
        // fallback below
      }
    }
    showNotice({
      title: '海报已就绪',
      subtitle: '可直接截屏保存，或点击下方打开分享落地页预览',
      tone: 'info',
    });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <ScrollView
          contentContainerStyle={styles.scrollCenter}
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.wrap, { width: posterW }]}>
            <View style={styles.topRow}>
              <Text style={styles.topTitle}>分享这张藏卡</Text>
              <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                <Text style={styles.closeGlyph}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* 模板切换 */}
            <View style={styles.tabRow}>
              <TouchableOpacity
                style={[
                  styles.tabPill,
                  templateMode === 'clean' && styles.tabPillActive,
                ]}
                onPress={() => setTemplateMode('clean')}
              >
                <Text
                  style={[
                    styles.tabText,
                    templateMode === 'clean' && styles.tabTextActive,
                  ]}
                >
                  纯净晒图（无二维码）
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.tabPill,
                  templateMode === 'qr' && styles.tabPillActive,
                ]}
                onPress={() => setTemplateMode('qr')}
              >
                <Text
                  style={[
                    styles.tabText,
                    templateMode === 'qr' && styles.tabTextActive,
                  ]}
                >
                  附带预览码
                </Text>
              </TouchableOpacity>
            </View>

            {/* 隐私显式开关（仅当有私密笔记时出现，且默认关闭） */}
            {hasPersonalNote && (
              <View style={styles.privacyToggleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.privacyToggleTitle}>附带我的卡背寄语</Text>
                  <Text style={styles.privacyToggleSub}>
                    默认关闭以保护私密记录，仅开启后才写入海报与链接
                  </Text>
                </View>
                <Switch
                  value={includePersonalNote}
                  onValueChange={setIncludePersonalNote}
                  trackColor={{ false: 'rgba(255,255,255,0.2)', true: '#7EB4D4' }}
                  thumbColor="#FFFFFF"
                />
              </View>
            )}

            {/* 极简美术馆海报预览 */}
            <View style={[styles.posterCard, { backgroundColor: '#FAF8F4' }]}>
              <View style={styles.posterHeader}>
                <Text style={styles.posterBrand}>LIFE PACK</Text>
                <Text style={styles.posterDate}>{recordDate}</Text>
              </View>

              <View style={styles.cardCenter}>
                <StaticCardView
                  card={card}
                  width={previewCardW}
                  height={previewCardH}
                  isSealed={false}
                />
              </View>

              <View style={styles.posterCopyBox}>
                <Text style={styles.posterEdition}>
                  {editionLabel} · {card.cardCode}
                </Text>
                <Text style={styles.posterTask}>{card.taskTitle}</Text>
                {includePersonalNote && memoryRecord?.text ? (
                  <Text style={styles.posterNote}>“{memoryRecord.text}”</Text>
                ) : (
                  <Text style={styles.posterEcho}>“{card.completionEcho}”</Text>
                )}
              </View>

              {templateMode === 'qr' ? (
                <View style={styles.qrFooter}>
                  <QrCodeMatrixSvg value={shareUrl} size={58} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.qrTitle}>LIFE PACK · 做好一件事就好</Text>
                    <Text style={styles.qrSub}>扫码预览这张生活收藏卡</Text>
                  </View>
                </View>
              ) : (
                <View style={styles.cleanFooter}>
                  <Text style={styles.cleanSlogan}>做好一件事就好</Text>
                  <Text style={styles.cleanCode}>LIFE PACK</Text>
                </View>
              )}
            </View>

            <View style={styles.actions}>
              <TouchableOpacity
                style={[
                  styles.primaryBtn,
                  { backgroundColor: isDark ? '#F4F2EC' : '#FFFFFF' },
                ]}
                onPress={() => void handleCopyLink()}
                activeOpacity={0.85}
              >
                <Text style={[styles.primaryBtnText, { color: '#18181B' }]}>
                  复制安全分享链接
                </Text>
              </TouchableOpacity>

              {routePath ? (
                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={() => {
                    onClose();
                    router.push(routePath as any);
                  }}
                >
                  <Text style={styles.secondaryBtnText}>预览分享落地页 ›</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 12, 18, 0.84)',
  },
  scrollCenter: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 32,
  },
  wrap: { gap: 12 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeGlyph: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  tabRow: { flexDirection: 'row', gap: 8 },
  tabPill: {
    flex: 1,
    height: 36,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPillActive: { backgroundColor: '#FFFFFF' },
  tabText: { color: 'rgba(255,255,255,0.72)', fontSize: 12, fontWeight: '600' },
  tabTextActive: { color: '#18181B', fontWeight: '700' },
  privacyToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  privacyToggleTitle: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '600' },
  privacyToggleSub: { color: 'rgba(255,255,255,0.6)', fontSize: 11, marginTop: 2 },
  posterCard: {
    borderRadius: 24,
    padding: 20,
    gap: 14,
  },
  posterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  posterBrand: { color: '#18181B', fontSize: 13, fontWeight: '800', letterSpacing: 1.2 },
  posterDate: { color: '#78716C', fontSize: 11.5, fontWeight: '600' },
  cardCenter: { alignItems: 'center' },
  posterCopyBox: { gap: 4 },
  posterEdition: { color: '#78716C', fontSize: 11, fontWeight: '600' },
  posterTask: { color: '#18181B', fontSize: 15, fontWeight: '700', lineHeight: 21 },
  posterNote: { color: '#44403C', fontSize: 12.5, lineHeight: 19, marginTop: 2 },
  posterEcho: { color: '#57534E', fontSize: 12.5, lineHeight: 19, marginTop: 2 },
  qrFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(24,24,27,0.08)',
    paddingTop: 12,
  },
  qrTitle: { color: '#18181B', fontSize: 12.5, fontWeight: '700' },
  qrSub: { color: '#78716C', fontSize: 11, marginTop: 2 },
  cleanFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(24,24,27,0.08)',
    paddingTop: 12,
  },
  cleanSlogan: { color: '#78716C', fontSize: 11.5, fontWeight: '500' },
  cleanCode: { color: '#18181B', fontSize: 11.5, fontWeight: '800', letterSpacing: 1 },
  actions: { gap: 8 },
  primaryBtn: {
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontSize: 14.5, fontWeight: '700' },
  secondaryBtn: { height: 38, alignItems: 'center', justifyContent: 'center' },
  secondaryBtnText: { color: 'rgba(255,255,255,0.78)', fontSize: 13, fontWeight: '600' },
});
