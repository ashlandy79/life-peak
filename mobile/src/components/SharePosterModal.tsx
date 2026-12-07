import React, { useEffect, useState } from 'react';
import {
  Alert,
  Dimensions,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { CardDefinition, UserCardInstance } from '../types/card';
import { DoodleCat, DoodleSparkle } from './DoodleDeco';
import { QrCodeMatrixSvg } from './QrCodeMatrixSvg';
import {
  createCardShareRecord,
  drawQrMatrixOnCanvas,
} from '../utils/shareCodec';

export type ShareTemplateMode = 'wechat' | 'xiaohongshu';

interface SharePosterModalProps {
  visible: boolean;
  card: CardDefinition;
  instance?: UserCardInstance | null;
  userNote: string;
  recordDate: string;
  onClose: () => void;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const POSTER_WIDTH = Math.min(SCREEN_WIDTH * 0.88, 360);

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
) {
  let cur = '';
  let lineIdx = 0;
  for (const ch of text) {
    if (ctx.measureText(cur + ch).width > maxWidth) {
      ctx.fillText(cur, x, startY + lineIdx * lineHeight);
      cur = ch;
      lineIdx++;
      if (lineIdx >= maxLines) break;
    } else {
      cur += ch;
    }
  }
  if (cur && lineIdx < maxLines) {
    ctx.fillText(cur, x, startY + lineIdx * lineHeight);
  }
}

export const SharePosterModal: React.FC<SharePosterModalProps> = ({
  visible,
  card,
  instance,
  userNote,
  recordDate,
  onClose,
}) => {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [templateMode, setTemplateMode] = useState<ShareTemplateMode>('wechat');
  const [shareUrl, setShareUrl] = useState('https://lifepack.app/share/demo');
  const [routePath, setRoutePath] = useState('');

  useEffect(() => {
    if (!visible || !card) return;
    let active = true;
    createCardShareRecord({
      card,
      instance,
      userNote,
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
  }, [visible, card?.id, instance?.instanceId, userNote, recordDate]);

  const triggerHaptic = (
    style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light
  ) => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.impactAsync(style);
      } catch {
        // ignore
      }
    }
  };

  const isVideoOrLive =
    instance?.memoryMediaType === 'live_photo' || instance?.memoryMediaType === 'video';
  const subHeaderTag = '奇遇纪念卡';

  const handleOpenLandingPreview = () => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    onClose();
    if (routePath) {
      router.push(routePath as any);
    }
  };

  const handleDownload = async () => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setSaving(true);

    try {
      if (Platform.OS === 'web') {
        const canvas = document.createElement('canvas');
        canvas.width = 1080;
        canvas.height = 1920;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Background
        ctx.fillStyle = '#060C17';
        ctx.fillRect(0, 0, 1080, 1920);

        const rad = ctx.createRadialGradient(540, 600, 100, 540, 600, 820);
        rad.addColorStop(0, 'rgba(103, 232, 249, 0.24)');
        rad.addColorStop(0.5, 'rgba(245, 158, 11, 0.14)');
        rad.addColorStop(1, 'transparent');
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, 1080, 1920);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 4;
        ctx.strokeRect(40, 40, 1000, 1840);

        // Header
        ctx.font = 'bold 42px "PingFang SC", sans-serif';
        ctx.fillStyle = '#FAF7F2';
        ctx.textAlign = 'center';
        ctx.fillText('LIFE PACK · 奇遇记忆收藏卡', 540, 128);

        ctx.font = '500 26px "PingFang SC", sans-serif';
        ctx.fillStyle = '#94A3B8';
        ctx.fillText(`${recordDate}  ·  ${subHeaderTag}`, 540, 180);

        // 3:4 Full Holo Card Image
        const cardImg = new window.Image();
        cardImg.crossOrigin = 'anonymous';
        cardImg.src =
          typeof card.previewImage === 'string'
            ? card.previewImage
            : (card.previewImage as any)?.uri || '/cards/album/card_01.png';
        await new Promise((r) => {
          cardImg.onload = r;
          cardImg.onerror = r;
        });

        const cardX = 165;
        const cardY = 230;
        const cardW = 750;
        const cardH = 1000; // strict 3:4

        ctx.save();
        ctx.shadowColor = 'rgba(103, 232, 249, 0.38)';
        ctx.shadowBlur = 40;
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 6;
        ctx.strokeRect(cardX, cardY, cardW, cardH);
        ctx.restore();

        if (cardImg.width > 0) {
          ctx.drawImage(cardImg, cardX, cardY, cardW, cardH);
        }

        if (isVideoOrLive) {
          ctx.fillStyle = 'rgba(6, 12, 23, 0.78)';
          ctx.beginPath();
          ctx.roundRect(cardX + cardW - 180, cardY + 28, 152, 46, 23);
          ctx.fill();
          ctx.font = 'bold 22px "PingFang SC", sans-serif';
          ctx.fillStyle = '#67E8F9';
          ctx.textAlign = 'center';
          ctx.fillText('▶ 实况留念', cardX + cardW - 104, cardY + 59);
        }

        // Bottom info bar inside artwork
        ctx.fillStyle = 'rgba(10, 19, 36, 0.88)';
        ctx.fillRect(cardX, cardY + cardH - 110, cardW, 110);
        ctx.font = 'bold 36px "PingFang SC", sans-serif';
        ctx.fillStyle = '#FAF7F2';
        ctx.textAlign = 'left';
        ctx.fillText(`${card.cardCode || '#027'}  ${card.title}`, cardX + 28, cardY + cardH - 42);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#FDE047';
        ctx.fillText(card.rarityTag || 'SSR', cardX + cardW - 28, cardY + cardH - 42);

        // User Journal + Snarky Quote Card
        const noteY = 1275;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(120, noteY, 840, 260, 24);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.font = 'bold 28px "PingFang SC", sans-serif';
        ctx.fillStyle = '#FDE047';
        ctx.fillText('✦ 随手手账 · 今日补刀', 160, noteY + 52);

        ctx.font = '500 30px "PingFang SC", sans-serif';
        ctx.fillStyle = '#FAF7F2';
        const noteContent = userNote || '在琐碎日常里，打捞一段轻盈的奇遇。';
        wrapCanvasText(ctx, noteContent, 160, noteY + 108, 760, 44, 2);

        ctx.font = '500 24px "PingFang SC", sans-serif';
        ctx.fillStyle = '#94A3B8';
        wrapCanvasText(ctx, `「${card.quote}」`, 160, noteY + 210, 760, 34, 1);

        if (templateMode === 'wechat') {
          // Template A: WeChat Dark QR Strip
          const barY = 1585;
          ctx.fillStyle = '#091224';
          ctx.strokeStyle = 'rgba(103, 232, 249, 0.45)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(120, barY, 840, 230, 26);
          ctx.fill();
          ctx.stroke();

          drawQrMatrixOnCanvas(ctx, shareUrl, 152, barY + 25, 180);

          ctx.textAlign = 'left';
          ctx.font = 'bold 30px "PingFang SC", sans-serif';
          ctx.fillStyle = '#FAF7F2';
          ctx.fillText('扫码看 TA 的奇遇实况', 368, barY + 86);
          ctx.font = '500 26px "PingFang SC", sans-serif';
          ctx.fillStyle = '#67E8F9';
          ctx.fillText('顺便免费撕一包同款奇遇 🎁', 368, barY + 136);
          ctx.font = '500 22px "PingFang SC", sans-serif';
          ctx.fillStyle = '#94A3B8';
          ctx.fillText('LIFE PACK · 让生活成为一种收藏', 368, barY + 186);
        } else {
          // Template B: Xiaohongshu Clean Footer (NO QR code)
          ctx.textAlign = 'left';
          ctx.font = '600 28px "PingFang SC", sans-serif';
          ctx.fillStyle = '#94A3B8';
          ctx.fillText('把生活，收藏成 2.5D 全息卡片 ✧', 120, 1730);

          ctx.textAlign = 'right';
          ctx.font = 'bold 34px "PingFang SC", sans-serif';
          ctx.fillStyle = '#FAF7F2';
          ctx.fillText('LIFE PACK', 960, 1705);
          ctx.font = 'bold 26px "PingFang SC", sans-serif';
          ctx.fillStyle = '#FDE047';
          ctx.fillText(
            `${card.cardCode || '#027'} · ${card.rarityTag || 'SSR'}`,
            960,
            1750
          );
        }

        const url = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = url;
        a.download = `lifepack-${templateMode}-${card.cardCode || 'card'}-${Date.now()}.png`;
        a.click();

        Alert.alert(
          '已导出海报',
          templateMode === 'wechat'
            ? '微信裂变版（含专属二维码）已保存！'
            : '小红书晒图版（无二维码防限流）已保存！'
        );
      } else {
        Alert.alert('海报已就绪', '可截图当前模板或点击下方模拟扫码预览！');
      }
    } catch (e) {
      console.warn('Share poster export failed', e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <ScrollView
          contentContainerStyle={styles.scrollCenter}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.modalBody}>
            <TouchableOpacity
              style={styles.floatingCloseBtn}
              onPress={onClose}
              activeOpacity={0.7}
            >
              <Text style={styles.floatingCloseText}>✕</Text>
            </TouchableOpacity>

            {/* 双模板一键切换胶囊 */}
            <View style={styles.templateSwitchRow}>
              <TouchableOpacity
                style={[
                  styles.templateBtn,
                  templateMode === 'wechat' && styles.templateBtnActive,
                ]}
                onPress={() => {
                  triggerHaptic();
                  setTemplateMode('wechat');
                }}
              >
                <Text
                  style={[
                    styles.templateBtnText,
                    templateMode === 'wechat' && styles.templateBtnTextActive,
                  ]}
                >
                  💬 微信版（带二维码）
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.templateBtn,
                  templateMode === 'xiaohongshu' && styles.templateBtnActive,
                ]}
                onPress={() => {
                  triggerHaptic();
                  setTemplateMode('xiaohongshu');
                }}
              >
                <Text
                  style={[
                    styles.templateBtnText,
                    templateMode === 'xiaohongshu' && styles.templateBtnTextActive,
                  ]}
                >
                  📕 小红书版（无码防限流）
                </Text>
              </TouchableOpacity>
            </View>

            {/* Poster Visual Preview */}
            <View style={styles.posterContainer}>
              <View style={styles.posterHeader}>
                <View style={styles.brandRow}>
                  <View style={styles.brandBubble}>
                    <Text style={styles.brandBubbleText}>LIFE PACK</Text>
                  </View>
                  <Text style={styles.headerTagText}>{subHeaderTag}</Text>
                </View>
                <Text style={styles.headerDateText}>{recordDate}</Text>
              </View>

              {/* Central 3:4 Card Visual */}
              <View style={styles.cardPreviewBox}>
                <Image
                  source={
                    card.previewImage || require('../../assets/cards/album/card_01.png')
                  }
                  style={styles.cardPreviewImage}
                  contentFit="cover"
                />
                {isVideoOrLive && (
                  <View style={styles.liveBadge}>
                    <Text style={styles.liveBadgeText}>▶ 实况留念</Text>
                  </View>
                )}
                <View style={styles.cardMetaBar}>
                  <Text style={styles.cardCodePill}>{card.cardCode || '#027'}</Text>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {card.title}
                  </Text>
                  <View style={styles.rarityPill}>
                    <Text style={styles.rarityText}>{card.rarityTag || 'SSR'}</Text>
                  </View>
                </View>
              </View>

              {/* Journal + Snarky Quote */}
              <View style={styles.noteSection}>
                <View style={styles.noteTitleRow}>
                  <DoodleSparkle size={14} color="#FDE047" />
                  <Text style={styles.noteSectionTitle}>手账精选 · 毒舌补刀</Text>
                </View>
                <Text style={styles.noteContentText} numberOfLines={2}>
                  {userNote || '在琐碎日常里，打捞一段轻盈的奇遇。'}
                </Text>
                <Text style={styles.snarkyQuoteText} numberOfLines={2}>
                  「{card.quote}」
                </Text>
              </View>

              {/* Template-specific Footer */}
              {templateMode === 'wechat' ? (
                <View style={styles.wechatQrBar}>
                  <QrCodeMatrixSvg value={shareUrl} size={68} />
                  <View style={styles.wechatQrCopy}>
                    <Text style={styles.wechatQrTitle}>扫码看 TA 的奇遇实况</Text>
                    <Text style={styles.wechatQrSub}>
                      顺便免费撕一包同款奇遇 🎁
                    </Text>
                  </View>
                </View>
              ) : (
                <View style={styles.xhsFooter}>
                  <View style={styles.footerLeft}>
                    <DoodleCat size={20} color="#CBD5E1" />
                    <Text style={styles.footerSloganText}>去生活里捞闪光 ✧</Text>
                  </View>
                  <View style={styles.xhsRightBadge}>
                    <Text style={styles.footerBrandText}>LIFE PACK</Text>
                    <Text style={styles.xhsMetaText}>
                      {card.cardCode || '#027'} · {card.rarityTag || 'SSR'}
                    </Text>
                  </View>
                </View>
              )}
            </View>

            {/* Bottom Action Buttons */}
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.downloadBtn}
                onPress={handleDownload}
                activeOpacity={0.85}
                disabled={saving}
              >
                <Text style={styles.downloadBtnText}>
                  {saving
                    ? '正在导出...'
                    : templateMode === 'wechat'
                    ? '✦ 保存微信裂变海报'
                    : '✦ 保存小红书纯净晒图'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.previewScanBtn}
                onPress={handleOpenLandingPreview}
                activeOpacity={0.8}
              >
                <Text style={styles.previewScanBtnText}>
                  🔗 模拟扫码打开 H5 裂变落地页 →
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 10, 20, 0.9)',
    paddingHorizontal: 14,
  },
  scrollCenter: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 38,
  },
  modalBody: {
    width: '100%',
    alignItems: 'center',
    position: 'relative',
  },
  floatingCloseBtn: {
    alignSelf: 'flex-end',
    marginBottom: 8,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  floatingCloseText: {
    color: '#FAF7F2',
    fontSize: 15,
    fontWeight: '700',
  },
  templateSwitchRow: {
    flexDirection: 'row',
    width: POSTER_WIDTH,
    gap: 8,
    marginBottom: 10,
  },
  templateBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
  },
  templateBtnActive: {
    backgroundColor: 'rgba(103, 232, 249, 0.2)',
    borderColor: '#67E8F9',
  },
  templateBtnText: {
    color: '#94A3B8',
    fontSize: 11.5,
    fontWeight: '700',
  },
  templateBtnTextActive: {
    color: '#67E8F9',
  },
  posterContainer: {
    width: POSTER_WIDTH,
    backgroundColor: '#091224',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(103, 232, 249, 0.35)',
    padding: 16,
    shadowColor: '#67E8F9',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 26,
    elevation: 12,
  },
  posterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandBubble: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: '#FAF7F2',
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  brandBubbleText: {
    color: '#FAF7F2',
    fontSize: 9.5,
    fontWeight: '800',
  },
  headerTagText: {
    color: '#FDE047',
    fontSize: 11,
    fontWeight: '700',
  },
  headerDateText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
  },
  cardPreviewBox: {
    width: '100%',
    height: Math.round(POSTER_WIDTH * 1.05),
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(253, 224, 71, 0.65)',
    backgroundColor: '#0F172A',
    position: 'relative',
  },
  cardPreviewImage: {
    width: '100%',
    height: '100%',
  },
  liveBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: 'rgba(6, 12, 23, 0.78)',
    borderWidth: 1,
    borderColor: '#67E8F9',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  liveBadgeText: {
    color: '#67E8F9',
    fontSize: 10,
    fontWeight: '800',
  },
  cardMetaBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(9, 18, 36, 0.86)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardCodePill: {
    color: '#FDE047',
    fontSize: 12,
    fontWeight: '800',
  },
  cardTitle: {
    color: '#FAF7F2',
    fontSize: 14.5,
    fontWeight: '800',
    flex: 1,
    marginLeft: 8,
  },
  rarityPill: {
    backgroundColor: '#F59E0B',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  rarityText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },
  noteSection: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 14,
    padding: 11,
    marginTop: 10,
  },
  noteTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  noteSectionTitle: {
    color: '#FDE047',
    fontSize: 11.5,
    fontWeight: '700',
  },
  noteContentText: {
    color: '#FAF7F2',
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '600',
  },
  snarkyQuoteText: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 4,
    lineHeight: 16,
  },
  wechatQrBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 10,
    backgroundColor: '#050A15',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(103, 232, 249, 0.3)',
    padding: 10,
  },
  wechatQrCopy: {
    flex: 1,
  },
  wechatQrTitle: {
    color: '#FAF7F2',
    fontSize: 12.5,
    fontWeight: '800',
  },
  wechatQrSub: {
    color: '#67E8F9',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
  },
  xhsFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  footerBrandText: {
    color: '#FAF7F2',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  footerSloganText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
  },
  xhsRightBadge: {
    alignItems: 'flex-end',
  },
  xhsMetaText: {
    color: '#FDE047',
    fontSize: 10.5,
    fontWeight: '800',
    marginTop: 1,
  },
  actionRow: {
    marginTop: 14,
    width: POSTER_WIDTH,
    gap: 8,
  },
  downloadBtn: {
    backgroundColor: '#F59E0B',
    paddingVertical: 13,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
  },
  downloadBtnText: {
    color: '#18181B',
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  previewScanBtn: {
    backgroundColor: 'rgba(103, 232, 249, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(103, 232, 249, 0.45)',
    paddingVertical: 11,
    borderRadius: 20,
    alignItems: 'center',
  },
  previewScanBtnText: {
    color: '#67E8F9',
    fontSize: 12.5,
    fontWeight: '700',
  },
});
