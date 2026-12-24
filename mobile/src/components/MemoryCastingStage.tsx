import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Platform,
} from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  withSequence,
  Easing,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient as SvgLinearGradient, Stop, Path, Circle } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { CardDefinition, UserCardInstance } from '../types/card';
import { formatPersonalSerial } from '../types/memory';
import { useMotionAndRender } from '../hooks/useMotionAndRender';
import { MicroSound } from '../services/MicroSoundService';

export interface MemoryCastingResult {
  memoryText?: string;
  memoryPhotoUri?: string;
  locationText?: string;
}

interface MemoryCastingStageProps {
  visible: boolean;
  card: CardDefinition;
  instance: UserCardInstance;
  initialText?: string;
  initialPhotoUri?: string;
  initialLocationText?: string;
  nextSerialNumber?: number;
  onClose: () => void;
  onComplete: (result: MemoryCastingResult) => Promise<void> | void;
}

type RitualPhase = 'camera' | 'eject_imprint';

async function compressImageFileWeb(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read_failed'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl || typeof document === 'undefined') {
        resolve(dataUrl);
        return;
      }
      const img = new window.Image();
      img.onload = () => {
        try {
          const maxEdge = 960;
          const scale = Math.min(1, maxEdge / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round((img.width || 1) * scale));
          const h = Math.max(1, Math.round((img.height || 1) * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(dataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.78));
        } catch {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function getTodayShortStamp(): string {
  const d = new Date();
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

/**
 * LIFE PACK V3.0 — 「完成一件事就很好」拍立得吐片显影 + 星尘鎏光入卡仪式（参考 相机.mp4）
 * 1. 极简实体取景器机身：拍照/选图完全自愿，也可仅写一句或直接星芒留白；
 * 2. 顶部卡槽真实吐出方形拍立得相纸，画面从过曝白光逐渐显影清晰；
 * 3. 相纸化作一束金色星尘鎏光注入当日卡片，印刻在卡背并收录至历史胶片墙。
 */
export const MemoryCastingStage: React.FC<MemoryCastingStageProps> = ({
  visible,
  card,
  instance,
  initialText = '',
  initialPhotoUri = '',
  initialLocationText = '',
  nextSerialNumber,
  onClose,
  onComplete,
}) => {
  const { reduceMotion } = useMotionAndRender();

  const [phase, setPhase] = useState<RitualPhase>('camera');
  const [noteText, setNoteText] = useState(initialText);
  const [photoUri, setPhotoUri] = useState(initialPhotoUri);
  const [locationText, setLocationText] = useState(initialLocationText);
  const [photoNotice, setPhotoNotice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fileInputRef = useRef<any>(null);
  const ritualTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingPayloadRef = useRef<MemoryCastingResult>({});

  // Reanimated values for Polaroid eject + chemical develop + golden stardust beam
  const polaroidY = useSharedValue(-150);
  const polaroidScale = useSharedValue(1);
  const polaroidOpacity = useSharedValue(1);
  const developFlashOpacity = useSharedValue(0.95);
  const stardustBeamOpacity = useSharedValue(0);
  const cardReceiveScale = useSharedValue(0.94);

  useEffect(() => {
    if (visible) {
      setPhase('camera');
      setNoteText(initialText || '');
      setPhotoUri(initialPhotoUri || '');
      setLocationText(initialLocationText || '');
      setPhotoNotice('');
      setIsSubmitting(false);
    }
    return () => {
      if (ritualTimerRef.current) {
        clearTimeout(ritualTimerRef.current);
        ritualTimerRef.current = null;
      }
    };
  }, [visible, initialText, initialPhotoUri, initialLocationText]);

  const triggerHaptic = (
    style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light
  ) => {
    if (Platform.OS !== 'web') {
      try {
        void Haptics.impactAsync(style);
      } catch {}
    }
  };

  const handlePickPhoto = () => {
    triggerHaptic();
    setPhotoNotice('');
    if (Platform.OS === 'web' && fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    } else {
      setPhotoNotice('原生相册接入将在下一阶段开放，现在可以先写一句话或直接星芒留印入册。');
    }
  };

  const handleWebFileChange = async (event: any) => {
    try {
      const file = event?.target?.files?.[0];
      if (!file) return;
      if (!file.type?.startsWith('image/')) {
        setPhotoNotice('请选择图片文件（JPG / PNG / WebP）。');
        return;
      }
      const compressed = await compressImageFileWeb(file);
      if (compressed) {
        setPhotoUri(compressed);
        setPhotoNotice('');
      }
    } catch {
      setPhotoNotice('照片读取未成功，但这不影响你完成并收藏这张卡。');
    }
  };

  const finalizeSubmit = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    if (ritualTimerRef.current) {
      clearTimeout(ritualTimerRef.current);
      ritualTimerRef.current = null;
    }
    try {
      await onComplete(pendingPayloadRef.current);
    } finally {
      setIsSubmitting(false);
    }
  };

  const startEjectAndImprint = (forceBlank = false) => {
    if (isSubmitting) return;
    MicroSound.tick();
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);

    const payload: MemoryCastingResult = forceBlank
      ? { memoryText: undefined, memoryPhotoUri: undefined, locationText: undefined }
      : {
          memoryText: noteText.trim() || undefined,
          memoryPhotoUri: photoUri.trim() || undefined,
          locationText: locationText.trim() || undefined,
        };
    pendingPayloadRef.current = payload;

    if (reduceMotion) {
      void finalizeSubmit();
      return;
    }

    setPhase('eject_imprint');
    // 1. 顶部卡槽物理吐片（0 → 640ms）
    polaroidY.value = -150;
    polaroidScale.value = 1;
    polaroidOpacity.value = 1;
    developFlashOpacity.value = 0.94;
    stardustBeamOpacity.value = 0;
    cardReceiveScale.value = 0.94;

    polaroidY.value = withTiming(0, {
      duration: 620,
      easing: Easing.out(Easing.cubic),
    });
    // 2. 拍立得白光化学显影（240ms → 860ms）
    developFlashOpacity.value = withDelay(
      220,
      withTiming(0, { duration: 640, easing: Easing.out(Easing.quad) })
    );
    // 3. 显影定格后，相纸化作金色星尘鎏光注入下方卡片（1020ms → 1650ms）
    polaroidScale.value = withDelay(
      1020,
      withTiming(0.52, { duration: 520, easing: Easing.in(Easing.cubic) })
    );
    polaroidY.value = withDelay(
      1020,
      withTiming(110, { duration: 520, easing: Easing.in(Easing.cubic) })
    );
    polaroidOpacity.value = withDelay(
      1120,
      withTiming(0, { duration: 420 })
    );
    stardustBeamOpacity.value = withDelay(
      980,
      withSequence(
        withTiming(1, { duration: 280 }),
        withTiming(0.25, { duration: 420 })
      )
    );
    cardReceiveScale.value = withDelay(
      1260,
      withSequence(
        withTiming(1.07, { duration: 220, easing: Easing.out(Easing.quad) }),
        withTiming(1, { duration: 220 })
      )
    );

    ritualTimerRef.current = setTimeout(() => {
      void finalizeSubmit();
    }, 1720);
  };

  const polaroidAnimStyle = useAnimatedStyle(() => ({
    opacity: polaroidOpacity.value,
    transform: [
      { translateY: polaroidY.value },
      { scale: polaroidScale.value },
    ],
  }));

  const flashAnimStyle = useAnimatedStyle(() => ({
    opacity: developFlashOpacity.value,
  }));

  const beamAnimStyle = useAnimatedStyle(() => ({
    opacity: stardustBeamOpacity.value,
  }));

  const cardTargetStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cardReceiveScale.value }],
  }));

  const serialLabel =
    formatPersonalSerial(instance.personalSerialNumber || nextSerialNumber) || 'NO.001';
  const todayStamp = getTodayShortStamp();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.cameraBody}>
          {Platform.OS === 'web' && (
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={(e) => void handleWebFileChange(e)}
            />
          )}

          {/* 顶部栏：完成一件事就很好 */}
          <View style={styles.topRow}>
            <View>
              <Text style={styles.eyebrow}>LIFE PACK · {serialLabel}</Text>
              <Text style={styles.headline}>完成一件事就很好</Text>
            </View>

            {phase === 'eject_imprint' ? (
              <TouchableOpacity
                onPress={() => void finalizeSubmit()}
                style={styles.skipPill}
              >
                <Text style={styles.skipPillText}>跳过动画</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={onClose}
                style={styles.closeBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.closeGlyph}>✕</Text>
              </TouchableOpacity>
            )}
          </View>

          {phase === 'camera' ? (
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.scrollBody}
            >
              {/* 「灵」的星芒完成回响 */}
              <View style={styles.echoBar}>
                <Text style={styles.echoStar}>✦</Text>
                <Text style={styles.echoText}>“{card.completionEcho}”</Text>
              </View>

              {/* PicoCam 灵感方形取景窗（可选拍照/选图） */}
              <TouchableOpacity
                activeOpacity={0.88}
                onPress={handlePickPhoto}
                style={styles.viewfinderFrame}
              >
                <View style={styles.viewfinderLens}>
                  {photoUri ? (
                    <Image
                      source={{ uri: photoUri }}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                    />
                  ) : (
                    <View style={styles.lensEmpty}>
                      <View style={styles.lensReticle}>
                        <Text style={styles.lensStar}>✦</Text>
                      </View>
                      <Text style={styles.lensPrompt}>轻触取景窗拍一张或选图</Text>
                      <Text style={styles.lensSub}>完全可选 · 仅存于你的本地设备</Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>

              {/* 相机快门控制行 */}
              <View style={styles.shutterRow}>
                <TouchableOpacity
                  style={styles.sideCamBtn}
                  onPress={handlePickPhoto}
                  activeOpacity={0.78}
                >
                  <Text style={styles.sideCamText}>{photoUri ? '换图' : '相册'}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.amberShutterOuter}
                  onPress={() =>
                    photoUri ? startEjectAndImprint(false) : handlePickPhoto()
                  }
                  activeOpacity={0.82}
                  accessibilityLabel="拍照或吐片显影"
                >
                  <View style={styles.amberShutterInner}>
                    <Text style={styles.shutterGlyph}>{photoUri ? '✦' : '◉'}</Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.sideCamBtn}
                  onPress={() => setPhotoUri('')}
                  disabled={!photoUri}
                  activeOpacity={0.78}
                >
                  <Text style={[styles.sideCamText, !photoUri && { opacity: 0.32 }]}>
                    清除
                  </Text>
                </TouchableOpacity>
              </View>

              {photoNotice ? <Text style={styles.noticeText}>{photoNotice}</Text> : null}

              {/* 可选短记与小地点 */}
              <View style={styles.inputBox}>
                <TextInput
                  style={styles.noteInput}
                  placeholder="在相纸背面写一句此刻感受（选填）…"
                  placeholderTextColor="rgba(255,255,255,0.38)"
                  multiline
                  maxLength={200}
                  value={noteText}
                  onChangeText={setNoteText}
                />
              </View>

              <View style={styles.locBox}>
                <TextInput
                  style={styles.locInput}
                  placeholder="小地点备注（如：楼下便利店 / 家里窗边，选填）"
                  placeholderTextColor="rgba(255,255,255,0.34)"
                  maxLength={32}
                  value={locationText}
                  onChangeText={setLocationText}
                />
              </View>

              {/* 主操作按钮 */}
              <View style={styles.footerStack}>
                <TouchableOpacity
                  style={styles.imprintPrimaryBtn}
                  onPress={() => startEjectAndImprint(false)}
                  disabled={isSubmitting}
                  activeOpacity={0.86}
                >
                  <Text style={styles.imprintPrimaryText}>
                    {photoUri
                      ? '✦ 吐片显影 · 化作鎏光印入卡背'
                      : noteText.trim()
                      ? '✦ 化作鎏光 · 印入卡背收藏'
                      : '✦ 星芒留印 · 收进卡册'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.skipBlankBtn}
                  onPress={() => startEjectAndImprint(true)}
                  disabled={isSubmitting}
                  activeOpacity={0.72}
                >
                  <Text style={styles.skipBlankText}>
                    不拍照也不写字，干净留白入册
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          ) : (
            /* Step 2: 顶部卡槽吐出拍立得相纸 → 显影 → 化作金色星尘鎏光注入卡片 */
            <View style={styles.ejectStage}>
              {/* 顶部机械出片口（对齐 相机.mp4 顶部吐片槽） */}
              <View style={styles.printerSlot} />

              <View style={styles.ejectTrack}>
                <Animated.View style={[styles.polaroidCard, polaroidAnimStyle]}>
                  <View style={styles.polaroidPhotoBox}>
                    <Image
                      source={
                        photoUri
                          ? { uri: photoUri }
                          : card.backgroundImage || card.previewImage
                      }
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                    />
                    <Animated.View
                      style={[styles.developWhiteFlash, flashAnimStyle]}
                      pointerEvents="none"
                    />
                  </View>
                  <View style={styles.polaroidChin}>
                    <Text style={styles.polaroidCaption} numberOfLines={1}>
                      {noteText.trim() || card.title}
                    </Text>
                    <Text style={styles.polaroidDate}>{todayStamp}</Text>
                  </View>
                </Animated.View>
              </View>

              {/* 鎏光星尘光束流向下方卡片 */}
              <Animated.View style={[styles.stardustBeamWrap, beamAnimStyle]} pointerEvents="none">
                <Svg width={120} height={64} viewBox="0 0 120 64">
                  <Defs>
                    <SvgLinearGradient id="goldStream" x1="0%" y1="0%" x2="0%" y2="100%">
                      <Stop offset="0%" stopColor="#FFF7D6" stopOpacity="0.95" />
                      <Stop offset="55%" stopColor="#F5C443" stopOpacity="0.72" />
                      <Stop offset="100%" stopColor="#F5C443" stopOpacity="0" />
                    </SvgLinearGradient>
                  </Defs>
                  <Path
                    d="M 42 0 L 78 0 L 64 62 L 56 62 Z"
                    fill="url(#goldStream)"
                  />
                  <Circle cx="46" cy="22" r="2.2" fill="#FFF7D6" />
                  <Circle cx="73" cy="36" r="1.8" fill="#FDE68A" />
                  <Circle cx="60" cy="48" r="2.6" fill="#FFFFFF" />
                </Svg>
              </Animated.View>

              {/* 接收鎏光的当日卡片剪影 */}
              <Animated.View style={[styles.targetCardChip, cardTargetStyle]}>
                <Text style={styles.targetCardCode}>{card.cardCode}</Text>
                <Text style={styles.targetCardTitle}>{card.title}</Text>
                <Text style={styles.targetCardStatus}>
                  ✦ 鎏光正在把此刻印入卡背…
                </Text>
              </Animated.View>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(8, 9, 14, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  cameraBody: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '90%',
    borderRadius: 30,
    backgroundColor: '#191A21',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.45,
    shadowRadius: 32,
    elevation: 18,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  eyebrow: {
    color: '#F5C443',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1,
  },
  headline: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeGlyph: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 13,
    fontWeight: '600',
  },
  skipPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  skipPillText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '600',
  },
  scrollBody: {
    gap: 12,
    paddingBottom: 4,
  },
  echoBar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(245, 196, 67, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(245, 196, 67, 0.22)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  echoStar: {
    color: '#F5C443',
    fontSize: 13,
    marginTop: 2,
  },
  echoText: {
    flex: 1,
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 12.5,
    lineHeight: 19,
    fontWeight: '500',
  },
  viewfinderFrame: {
    alignSelf: 'center',
    width: 204,
    height: 204,
    borderRadius: 34,
    backgroundColor: '#0B0C10',
    padding: 10,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  viewfinderLens: {
    flex: 1,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#13151D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lensEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    gap: 6,
  },
  lensReticle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(245, 196, 67, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  lensStar: {
    color: '#F5C443',
    fontSize: 16,
  },
  lensPrompt: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  lensSub: {
    color: 'rgba(255,255,255,0.46)',
    fontSize: 10.5,
    textAlign: 'center',
  },
  shutterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    marginVertical: 2,
  },
  sideCamBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideCamText: {
    color: 'rgba(255,255,255,0.86)',
    fontSize: 11.5,
    fontWeight: '600',
  },
  amberShutterOuter: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(245, 166, 35, 0.24)',
    borderWidth: 2,
    borderColor: '#F5A623',
    alignItems: 'center',
    justifyContent: 'center',
  },
  amberShutterInner: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#F5A623',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterGlyph: {
    color: '#18181B',
    fontSize: 19,
    fontWeight: '800',
  },
  noticeText: {
    color: '#FDE68A',
    fontSize: 11.5,
    textAlign: 'center',
  },
  inputBox: {
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  noteInput: {
    color: '#FFFFFF',
    fontSize: 13.5,
    lineHeight: 20,
    minHeight: 54,
    textAlignVertical: 'top',
  },
  locBox: {
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  locInput: {
    color: '#FFFFFF',
    fontSize: 12,
  },
  footerStack: {
    gap: 8,
    marginTop: 4,
  },
  imprintPrimaryBtn: {
    height: 48,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imprintPrimaryText: {
    color: '#14151B',
    fontSize: 14,
    fontWeight: '800',
  },
  skipBlankBtn: {
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipBlankText: {
    color: 'rgba(255,255,255,0.56)',
    fontSize: 12,
    fontWeight: '500',
  },
  ejectStage: {
    alignItems: 'center',
    paddingVertical: 10,
    minHeight: 380,
    justifyContent: 'space-between',
  },
  printerSlot: {
    width: 196,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#07080C',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    zIndex: 10,
  },
  ejectTrack: {
    width: '100%',
    alignItems: 'center',
    overflow: 'hidden',
    paddingTop: 4,
    marginTop: -6,
  },
  polaroidCard: {
    width: 176,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 10,
    paddingBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 10,
  },
  polaroidPhotoBox: {
    width: 156,
    height: 156,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: '#1E2028',
    position: 'relative',
  },
  developWhiteFlash: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#FFFDF8',
  },
  polaroidChin: {
    marginTop: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  polaroidCaption: {
    flex: 1,
    color: '#18181B',
    fontSize: 11.5,
    fontWeight: '700',
  },
  polaroidDate: {
    color: '#78716C',
    fontSize: 9.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  stardustBeamWrap: {
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: -6,
  },
  targetCardChip: {
    width: '100%',
    borderRadius: 18,
    backgroundColor: 'rgba(245, 196, 67, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245, 196, 67, 0.42)',
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 3,
  },
  targetCardCode: {
    color: '#F5C443',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1,
  },
  targetCardTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  targetCardStatus: {
    color: 'rgba(255,255,255,0.74)',
    fontSize: 11.5,
    marginTop: 2,
  },
});
