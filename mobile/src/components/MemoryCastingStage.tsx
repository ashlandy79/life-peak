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
  Animated,
  Easing,
} from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../theme/ThemeContext';
import { SettingsRepository } from '../services/SettingsRepository';
import { CardDefinition, UserCardInstance } from '../types/card';
import { formatPersonalSerial } from '../types/memory';
import { componentSizes } from '../theme/tokens';
import { DoodleSparkle } from './DoodleDeco';
import { MicroSound } from '../services/MicroSoundService';

export type CastingChoice = 'text' | 'photo' | 'none';
type CastingStep = 'choose' | 'casting' | 'back_reveal';

export interface MemoryCastingResult {
  memoryText?: string;
  memoryPhotoUri?: string;
  skippedAnimation: boolean;
}

interface MemoryCastingStageProps {
  visible: boolean;
  card: CardDefinition;
  instance: UserCardInstance;
  initialText?: string;
  initialPhotoUri?: string;
  nextSerialNumber?: number;
  onClose: () => void;
  onComplete: (result: MemoryCastingResult) => Promise<void> | void;
}

const DEFAULT_QUICK_REPLIES = [
  '居然比想象中轻松一点',
  '虽然很小，但今天多了一点光',
  '给自己留了十几分钟的空白',
];

function formatDateStamp(): string {
  const d = new Date();
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

/**
 * LIFE PACK V1.0 — 记忆铸卡（Memory Casting）仪式组件（V1.0 §2.4）
 * 流程：
 * 1. choose：零压力三选一「留一句话 / 放一张照片 / 先不记录」（支持同时留字与留图，允许随时直接跳步入册）；
 * 2. casting：500-900ms 光束流入卡背的轻克制仪式（全程 ≤ 1.8s，严格响应 reduceMotion，且全程提供「跳过动画」按钮）；
 * 3. back_reveal：翻转呈现卡背（含「我的第 00X 张」个人序号、日期、可选图/文或干净留白纸面），点击「收进卡册」幂等落盘。
 */
export const MemoryCastingStage: React.FC<MemoryCastingStageProps> = ({
  visible,
  card,
  instance,
  initialText = '',
  initialPhotoUri = '',
  nextSerialNumber,
  onClose,
  onComplete,
}) => {
  const { colors, isDark } = useTheme();

  const [step, setStep] = useState<CastingStep>('choose');
  const [choice, setChoice] = useState<CastingChoice>('text');
  const [noteText, setNoteText] = useState(initialText);
  const [photoUri, setPhotoUri] = useState(initialPhotoUri);
  const [photoNotice, setPhotoNotice] = useState<string>('');
  const [reduceMotion, setReduceMotion] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [skippedAnim, setSkippedAnim] = useState(false);

  const fileInputRef = useRef<any>(null);
  const castingTimerRef = useRef<any>(null);
  const glowAnim = useRef(new Animated.Value(0)).current;
  const revealAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let active = true;
    SettingsRepository.getSettings().then((s) => {
      if (active) setReduceMotion(Boolean(s.reduceMotion));
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (visible) {
      setStep('choose');
      setNoteText(initialText || '');
      setPhotoUri(initialPhotoUri || '');
      setChoice(initialPhotoUri ? 'photo' : 'text');
      setPhotoNotice('');
      setIsSubmitting(false);
      setSkippedAnim(false);
      glowAnim.setValue(0);
      revealAnim.setValue(0);
    }
    return () => {
      if (castingTimerRef.current) {
        clearTimeout(castingTimerRef.current);
        castingTimerRef.current = null;
      }
    };
  }, [visible, initialText, initialPhotoUri, glowAnim, revealAnim]);

  const triggerHaptic = (
    style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light
  ) => {
    if (Platform.OS !== 'web') {
      try {
        void Haptics.impactAsync(style);
      } catch {
        // ignore
      }
    }
  };

  const getEffectiveMemory = () => {
    if (choice === 'none') {
      return { text: undefined, photo: undefined };
    }
    const cleanedText = noteText.trim() || undefined;
    const cleanedPhoto = photoUri.trim() || undefined;
    return { text: cleanedText, photo: cleanedPhoto };
  };

  const enterBackReveal = (wasSkipped: boolean) => {
    if (castingTimerRef.current) {
      clearTimeout(castingTimerRef.current);
      castingTimerRef.current = null;
    }
    setSkippedAnim(wasSkipped);
    setStep('back_reveal');
    revealAnim.setValue(wasSkipped || reduceMotion ? 1 : 0);
    if (!wasSkipped && !reduceMotion) {
      Animated.timing(revealAnim, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }
  };

  const startCastingRitual = () => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    MicroSound.tick();

    if (reduceMotion) {
      enterBackReveal(false);
      return;
    }

    setStep('casting');
    glowAnim.setValue(0);
    Animated.timing(glowAnim, {
      toValue: 1,
      duration: 1250,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    }).start();

    castingTimerRef.current = setTimeout(() => {
      enterBackReveal(false);
    }, 1350);
  };

  const handleInstantCollect = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const { text, photo } = getEffectiveMemory();
      await onComplete({
        memoryText: text,
        memoryPhotoUri: photo,
        skippedAnimation: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmCollect = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);
    try {
      const { text, photo } = getEffectiveMemory();
      await onComplete({
        memoryText: text,
        memoryPhotoUri: photo,
        skippedAnimation: skippedAnim,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePickPhoto = () => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
    setPhotoNotice('');
    if (Platform.OS === 'web' && fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    } else {
      setPhotoNotice(
        '当前原生预览尚未开启相册权限，你可以先写一句话或直接不记录收进卡册，稍后再补充照片。'
      );
    }
  };

  const handleWebFileChange = (event: any) => {
    try {
      const file = event?.target?.files?.[0];
      if (!file) return;
      if (!file.type?.startsWith('image/')) {
        setPhotoNotice('请选择图片文件（JPG / PNG / WebP），或先跳过照片直接收藏。');
        return;
      }
      if (file.size > 6 * 1024 * 1024) {
        setPhotoNotice('图片超过 6MB，建议换一张轻量照片，或先文字/留白收藏。');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPhotoUri(reader.result);
          setPhotoNotice('');
        }
      };
      reader.onerror = () => {
        setPhotoNotice('照片读取失败，但这不会影响你完成并收藏这张卡。');
      };
      reader.readAsDataURL(file);
    } catch {
      setPhotoNotice('照片选择未成功，你可以继续直接收藏卡片。');
    }
  };

  const handleTapQuickReply = (reply: string) => {
    triggerHaptic();
    if (choice === 'none') setChoice('text');
    setNoteText((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return reply;
      if (trimmed.includes(reply)) return trimmed;
      return `${trimmed} ${reply}`;
    });
  };

  const displaySerial =
    formatPersonalSerial(instance.personalSerialNumber || nextSerialNumber) ||
    '我的收藏卡';
  const dateStamp = formatDateStamp();
  const effective = getEffectiveMemory();
  const hasAnyMemory = Boolean(effective.text || effective.photo);
  const quickReplies =
    card.recordQuickReplies && card.recordQuickReplies.length > 0
      ? card.recordQuickReplies
      : DEFAULT_QUICK_REPLIES;

  const beamTranslateY = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-36, 48],
  });
  const beamOpacity = glowAnim.interpolate({
    inputRange: [0, 0.25, 0.8, 1],
    outputRange: [0, 1, 0.9, 0.2],
  });
  const cardGlowScale = glowAnim.interpolate({
    inputRange: [0, 0.6, 1],
    outputRange: [0.94, 1.03, 1],
  });

  const modalSurface = colors.surface;
  const mutedSurface = colors.surfaceSecondary;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.backdrop,
          { backgroundColor: isDark ? 'rgba(9, 12, 19, 0.86)' : 'rgba(31, 27, 24, 0.56)' },
        ]}
      >
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: modalSurface,
              borderColor: colors.border,
            },
          ]}
        >
          {/* Web 端隐藏文件选择器（仅用于用户主动选图，绝不强制） */}
          {Platform.OS === 'web' && (
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handleWebFileChange}
            />
          )}

          {/* 顶部栏 */}
          <View style={styles.topHeader}>
            <View style={styles.eyebrowRow}>
              <DoodleSparkle size={14} color={colors.gold} />
              <Text style={[styles.eyebrow, { color: colors.accent }]}>
                {step === 'choose'
                  ? '记忆铸卡 · 可选留念'
                  : step === 'casting'
                  ? '正在融入卡背'
                  : '卡背印记已生成'}
              </Text>
            </View>

            {step === 'casting' ? (
              <TouchableOpacity
                onPress={() => enterBackReveal(true)}
                style={[styles.topActionPill, { borderColor: colors.border }]}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={[styles.topActionText, { color: colors.textSecondary }]}>
                  跳过动画
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={onClose}
                style={styles.closeBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={[styles.closeIcon, { color: colors.textSecondary }]}>✕</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Step 1: 零压力选择记录形式 */}
          {step === 'choose' && (
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.stepContent}
            >
              <Text style={[styles.title, { color: colors.textPrimary }]}>
                {card.recordPrompt || `完成「${card.title}」了，要不要留下一点回声？`}
              </Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                不写文字、不传照片同样可以完整收藏这张卡；所有记录默认仅你自己可见。
              </Text>

              {/* 三选一轻选项 */}
              <View style={styles.choiceRow}>
                {(
                  [
                    { key: 'text', label: '留一句话', hint: '随手写一句' },
                    { key: 'photo', label: '放一张照片', hint: '可选配图' },
                    { key: 'none', label: '先不记录', hint: '干净留白' },
                  ] as const
                ).map((item) => {
                  const active = choice === item.key;
                  return (
                    <TouchableOpacity
                      key={item.key}
                      activeOpacity={0.8}
                      onPress={() => {
                        triggerHaptic();
                        setChoice(item.key);
                      }}
                      style={[
                        styles.choicePill,
                        {
                          backgroundColor: active ? colors.textPrimary : mutedSurface,
                          borderColor: active ? colors.textPrimary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.choiceLabel,
                          { color: active ? colors.surface : colors.textPrimary },
                        ]}
                      >
                        {item.label}
                      </Text>
                      <Text
                        style={[
                          styles.choiceHint,
                          {
                            color: active
                              ? isDark
                                ? 'rgba(26, 32, 47, 0.72)'
                                : 'rgba(255, 253, 249, 0.76)'
                              : colors.textSecondary,
                          },
                        ]}
                      >
                        {item.hint}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* 文字输入区 */}
              {choice === 'text' && (
                <View style={styles.editorBlock}>
                  <View style={styles.quickRow}>
                    {quickReplies.slice(0, 3).map((reply) => (
                      <TouchableOpacity
                        key={reply}
                        onPress={() => handleTapQuickReply(reply)}
                        activeOpacity={0.75}
                        style={[
                          styles.quickChip,
                          { backgroundColor: mutedSurface, borderColor: colors.border },
                        ]}
                      >
                        <Text style={[styles.quickChipText, { color: colors.accent }]}>
                          + {reply}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <View
                    style={[
                      styles.inputBox,
                      { backgroundColor: mutedSurface, borderColor: colors.border },
                    ]}
                  >
                    <TextInput
                      style={[styles.textInput, { color: colors.textPrimary }]}
                      placeholder="写一句关于此刻的真实感受（选填）…"
                      placeholderTextColor={colors.textSecondary}
                      multiline
                      numberOfLines={3}
                      maxLength={200}
                      value={noteText}
                      onChangeText={setNoteText}
                    />
                    <Text style={[styles.counter, { color: colors.textSecondary }]}>
                      {noteText.length}/200
                    </Text>
                  </View>
                </View>
              )}

              {/* 照片选择区 */}
              {choice === 'photo' && (
                <View style={styles.editorBlock}>
                  {photoUri ? (
                    <View
                      style={[
                        styles.photoPreviewBox,
                        { backgroundColor: mutedSurface, borderColor: colors.border },
                      ]}
                    >
                      <Image
                        source={{ uri: photoUri }}
                        style={styles.photoPreviewImg}
                        contentFit="cover"
                      />
                      <View style={styles.photoPreviewActions}>
                        <TouchableOpacity
                          onPress={handlePickPhoto}
                          style={[
                            styles.smallGhostBtn,
                            { backgroundColor: modalSurface, borderColor: colors.border },
                          ]}
                        >
                          <Text style={[styles.smallGhostText, { color: colors.textPrimary }]}>
                            更换照片
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => setPhotoUri('')}
                          style={[
                            styles.smallGhostBtn,
                            { backgroundColor: modalSurface, borderColor: colors.border },
                          ]}
                        >
                          <Text style={[styles.smallGhostText, { color: colors.textSecondary }]}>
                            移除照片
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : (
                    <TouchableOpacity
                      onPress={handlePickPhoto}
                      activeOpacity={0.8}
                      style={[
                        styles.photoUploadDropzone,
                        { backgroundColor: mutedSurface, borderColor: colors.border },
                      ]}
                    >
                      <Text style={[styles.photoDropTitle, { color: colors.textPrimary }]}>
                        选择一张此刻的照片（可选）
                      </Text>
                      <Text style={[styles.photoDropSub, { color: colors.textSecondary }]}>
                        仅保存在你的本地设备中，随时可以删除或替换
                      </Text>
                    </TouchableOpacity>
                  )}

                  {photoNotice ? (
                    <Text style={[styles.photoNoticeText, { color: colors.accent }]}>
                      {photoNotice}
                    </Text>
                  ) : null}

                  <View
                    style={[
                      styles.inputBox,
                      { backgroundColor: mutedSurface, borderColor: colors.border },
                    ]}
                  >
                    <TextInput
                      style={[styles.textInputCompact, { color: colors.textPrimary }]}
                      placeholder="也可以顺手附上一句短备注（选填）…"
                      placeholderTextColor={colors.textSecondary}
                      maxLength={120}
                      value={noteText}
                      onChangeText={setNoteText}
                    />
                  </View>
                </View>
              )}

              {/* 留白说明 */}
              {choice === 'none' && (
                <View
                  style={[
                    styles.blankNoteCard,
                    { backgroundColor: mutedSurface, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.blankNoteTitle, { color: colors.textPrimary }]}>
                    卡背将保留温润的留白纸面
                  </Text>
                  <Text style={[styles.blankNoteSub, { color: colors.textSecondary }]}>
                    仅盖上今日日期与「{displaySerial}」个人印记；以后任何时候翻开卡背，都可以回来补记。
                  </Text>
                </View>
              )}

              {/* 主操作按钮 */}
              <View style={styles.footerActions}>
                <TouchableOpacity
                  style={[
                    styles.primaryBtn,
                    { backgroundColor: colors.textPrimary },
                  ]}
                  onPress={startCastingRitual}
                  disabled={isSubmitting}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.primaryBtnText, { color: colors.surface }]}>
                    {hasAnyMemory
                      ? '✦ 将此刻铸入卡背'
                      : '✦ 盖上日期印记并收藏'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.skipRitualLink}
                  onPress={() => void handleInstantCollect()}
                  disabled={isSubmitting}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.skipRitualText, { color: colors.textSecondary }]}>
                    {isSubmitting ? '正在保存…' : '跳过仪式，直接收进卡册'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          )}

          {/* Step 2: 记忆铸卡柔和鎏光动画（可随时点击跳过） */}
          {step === 'casting' && (
            <View style={styles.castingStage}>
              <Animated.View
                style={[
                  styles.castingGlowOrb,
                  {
                    backgroundColor: isDark
                      ? 'rgba(218, 179, 108, 0.22)'
                      : 'rgba(196, 137, 46, 0.16)',
                    borderColor: colors.gold,
                    opacity: beamOpacity,
                    transform: [{ translateY: beamTranslateY }],
                  },
                ]}
              >
                <Text style={[styles.castingStar, { color: colors.gold }]}>✦</Text>
              </Animated.View>

              <Animated.View
                style={[
                  styles.castingCardFrame,
                  {
                    backgroundColor: mutedSurface,
                    borderColor: colors.gold,
                    transform: [{ scale: cardGlowScale }],
                  },
                ]}
              >
                <Text style={[styles.castingCardCode, { color: colors.textSecondary }]}>
                  {card.cardCode} · {dateStamp}
                </Text>
                <Text style={[styles.castingCardTitle, { color: colors.textPrimary }]}>
                  {card.title}
                </Text>
                <Text style={[styles.castingStatusText, { color: colors.accent }]}>
                  {hasAnyMemory
                    ? '暖光正在把这份回忆轻印在卡背…'
                    : '正在为你的卡背盖上今日印记…'}
                </Text>
              </Animated.View>
            </View>
          )}

          {/* Step 3: 卡背成型预览 + 确认收进卡册 */}
          {step === 'back_reveal' && (
            <Animated.View
              style={[
                styles.revealStage,
                {
                  opacity: revealAnim,
                  transform: [
                    {
                      scale: revealAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.95, 1],
                      }),
                    },
                  ],
                },
              ]}
            >
              <View
                style={[
                  styles.archivalBackCard,
                  {
                    backgroundColor: isDark ? '#1D2230' : '#FAF6EE',
                    borderColor: colors.gold,
                  },
                ]}
              >
                <View style={styles.backHeaderRow}>
                  <Text style={[styles.backMetaText, { color: colors.textSecondary }]}>
                    {dateStamp}
                  </Text>
                  <Text style={[styles.backSerialBadge, { color: colors.gold }]}>
                    {displaySerial}
                  </Text>
                </View>

                <Text style={[styles.backCardTitle, { color: colors.textPrimary }]}>
                  {card.title}
                </Text>

                {effective.photo ? (
                  <Image
                    source={{ uri: effective.photo }}
                    style={[styles.backPhotoThumb, { borderColor: colors.border }]}
                    contentFit="cover"
                  />
                ) : null}

                {effective.text ? (
                  <View
                    style={[
                      styles.backNoteBox,
                      {
                        backgroundColor: isDark
                          ? 'rgba(255, 255, 255, 0.04)'
                          : 'rgba(138, 127, 117, 0.08)',
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.backNoteText, { color: colors.textPrimary }]}>
                      {effective.text}
                    </Text>
                  </View>
                ) : !effective.photo ? (
                  <View style={styles.backBlankGrace}>
                    <Text style={[styles.backBlankIcon, { color: colors.gold }]}>✦</Text>
                    <Text style={[styles.backBlankCopy, { color: colors.textSecondary }]}>
                      此刻已安静留存，卡背为你保留空白纸面
                    </Text>
                  </View>
                ) : null}

                <View style={styles.backFooterRow}>
                  <Text style={[styles.backFooterTag, { color: colors.textSecondary }]}>
                    {card.cardCode} · 仅自己可见
                  </Text>
                  <Text style={[styles.backStampText, { color: colors.gold }]}>
                    ✦ 此刻已收藏
                  </Text>
                </View>
              </View>

              <View style={styles.footerActions}>
                <TouchableOpacity
                  style={[
                    styles.primaryBtn,
                    { backgroundColor: colors.textPrimary },
                  ]}
                  onPress={() => void handleConfirmCollect()}
                  disabled={isSubmitting}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.primaryBtnText, { color: colors.surface }]}>
                    {isSubmitting ? '正在收入卡册…' : '收进卡册 ✦'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.skipRitualLink}
                  onPress={() => setStep('choose')}
                  disabled={isSubmitting}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.skipRitualText, { color: colors.textSecondary }]}>
                    返回修改这段记忆
                  </Text>
                </TouchableOpacity>
              </View>
            </Animated.View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 24,
  },
  sheet: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '90%',
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.25,
    shadowRadius: 26,
    elevation: 14,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIcon: {
    fontSize: 15,
    fontWeight: '700',
  },
  topActionPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  topActionText: {
    fontSize: 12,
    fontWeight: '600',
  },
  stepContent: {
    paddingBottom: 4,
  },
  title: {
    fontSize: 17.5,
    lineHeight: 25,
    fontWeight: '800',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 12.5,
    lineHeight: 19,
    marginBottom: 16,
  },
  choiceRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  choicePill: {
    flex: 1,
    minHeight: 54,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  choiceLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  choiceHint: {
    fontSize: 10.5,
    marginTop: 2,
  },
  editorBlock: {
    gap: 10,
    marginBottom: 16,
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  quickChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  quickChipText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  inputBox: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  textInput: {
    fontSize: 14,
    lineHeight: 21,
    minHeight: 74,
    textAlignVertical: 'top',
  },
  textInputCompact: {
    fontSize: 13.5,
    minHeight: 34,
  },
  counter: {
    fontSize: 11,
    textAlign: 'right',
    marginTop: 4,
  },
  photoUploadDropzone: {
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingVertical: 22,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoDropTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  photoDropSub: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
  photoPreviewBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 10,
    gap: 10,
  },
  photoPreviewImg: {
    width: '100%',
    height: 170,
    borderRadius: 12,
  },
  photoPreviewActions: {
    flexDirection: 'row',
    gap: 8,
  },
  smallGhostBtn: {
    flex: 1,
    minHeight: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallGhostText: {
    fontSize: 12,
    fontWeight: '600',
  },
  photoNoticeText: {
    fontSize: 12,
    lineHeight: 18,
  },
  blankNoteCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  blankNoteTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  blankNoteSub: {
    fontSize: 12.5,
    lineHeight: 19,
  },
  footerActions: {
    gap: 8,
    marginTop: 4,
  },
  primaryBtn: {
    minHeight: componentSizes.buttonPrimaryHeight,
    borderRadius: componentSizes.buttonPrimaryRadius,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  primaryBtnText: {
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  skipRitualLink: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipRitualText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  castingStage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    minHeight: 280,
  },
  castingGlowOrb: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  castingStar: {
    fontSize: 28,
    fontWeight: '700',
  },
  castingCardFrame: {
    width: '100%',
    borderRadius: 20,
    borderWidth: 1.2,
    padding: 20,
    alignItems: 'center',
  },
  castingCardCode: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  castingCardTitle: {
    fontSize: 19,
    fontWeight: '800',
    marginBottom: 10,
  },
  castingStatusText: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  revealStage: {
    gap: 16,
  },
  archivalBackCard: {
    borderRadius: 20,
    borderWidth: 1.2,
    padding: 18,
    gap: 12,
  },
  backHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backMetaText: {
    fontSize: 12,
    fontWeight: '600',
  },
  backSerialBadge: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  backCardTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  backPhotoThumb: {
    width: '100%',
    height: 156,
    borderRadius: 12,
    borderWidth: 1,
  },
  backNoteBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  backNoteText: {
    fontSize: 13.5,
    lineHeight: 21,
  },
  backBlankGrace: {
    paddingVertical: 22,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  backBlankIcon: {
    fontSize: 22,
  },
  backBlankCopy: {
    fontSize: 12.5,
    textAlign: 'center',
  },
  backFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
  },
  backFooterTag: {
    fontSize: 11,
    fontWeight: '600',
  },
  backStampText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
});
