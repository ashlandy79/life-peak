import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CollectionRepository } from '../../services/CollectionRepository';
import { MemoryRepository } from '../../services/MemoryRepository';
import { useTheme } from '../../theme/ThemeContext';
import { FullscreenThemeBackground } from '../../components/FullscreenThemeBackground';
import { DoodleCat } from '../../components/DoodleDeco';
import { componentSizes } from '../../theme/tokens';
import { showNotice } from '../../services/NoticeService';

export default function MemoryRecordScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { instanceId } = useLocalSearchParams<{ instanceId: string }>();

  const [memoryText, setMemoryText] = useState('');
  const [photoUri, setPhotoUri] = useState('');
  const [photoNotice, setPhotoNotice] = useState('');
  const [hasExistingMemory, setHasExistingMemory] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<any>(null);

  useEffect(() => {
    if (!instanceId) return;
    let active = true;
    MemoryRepository.getMemoryByInstanceId(instanceId).then((record) => {
      if (!active || !record) return;
      setMemoryText(record.text || '');
      setPhotoUri(record.photoUri || '');
      setHasExistingMemory(true);
    });
    return () => {
      active = false;
    };
  }, [instanceId]);

  const handlePickPhoto = () => {
    setPhotoNotice('');
    if (Platform.OS === 'web' && fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    } else {
      setPhotoNotice('当前原生预览尚未接入相册权限，你可以先留一句话或直接收进卡册。');
    }
  };

  const handleWebFileChange = (event: any) => {
    try {
      const file = event?.target?.files?.[0];
      if (!file) return;
      if (!file.type?.startsWith('image/')) {
        setPhotoNotice('请选择图片文件，或直接留文字/留白收藏。');
        return;
      }
      if (file.size > 6 * 1024 * 1024) {
        setPhotoNotice('图片超过 6MB，建议更换一张轻量照片。');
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
        setPhotoNotice('图片读取未成功，但这不会影响你收藏这张卡。');
      };
      reader.readAsDataURL(file);
    } catch {
      setPhotoNotice('图片选择异常，你仍可直接完成并收藏卡片。');
    }
  };

  const handleSave = async () => {
    if (saving || !instanceId) return;
    setSaving(true);
    try {
      await CollectionRepository.collectInstance(instanceId, {
        memoryText: memoryText.trim(),
        memoryPhotoUri: photoUri.trim(),
      });
      router.replace(`/card/${instanceId}` as any);
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = async () => {
    if (saving || !instanceId) return;
    setSaving(true);
    try {
      await CollectionRepository.collectInstance(instanceId);
      router.replace(`/card/${instanceId}` as any);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMemory = async () => {
    if (!instanceId || saving) return;
    setSaving(true);
    try {
      await MemoryRepository.deleteMemory(instanceId);
      setMemoryText('');
      setPhotoUri('');
      setHasExistingMemory(false);
      showNotice({
        title: '个人记忆已删除',
        subtitle: '卡片收藏状态完好保留',
        tone: 'info',
      });
    } finally {
      setSaving(false);
    }
  };

  const hasContent = Boolean(memoryText.trim() || photoUri.trim());

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <FullscreenThemeBackground />
      {Platform.OS === 'web' && (
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handleWebFileChange}
        />
      )}

      <View style={[styles.screen, { paddingTop: Math.max(insets.top, 16) }]}>
        {/* Top Header */}
        <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
          <TouchableOpacity
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
            style={styles.topActionBtn}
            activeOpacity={0.7}
          >
            <Text style={[styles.cancelText, { color: colors.textSecondary }]}>取消</Text>
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>留下一段可选记忆</Text>
          <TouchableOpacity
            onPress={() => void handleSkip()}
            style={[styles.topActionBtn, { alignItems: 'flex-end' }]}
            activeOpacity={0.7}
            disabled={saving}
          >
            <Text style={[styles.skipText, { color: colors.accent }]}>先不记录</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Note Paper Card */}
          <View
            style={[
              styles.paperCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.paperHeader}>
              <DoodleCat size={20} color={colors.textPrimary} />
              <Text style={[styles.paperHeaderText, { color: colors.textPrimary }]}>
                此刻的想法与感受（选填）
              </Text>
            </View>

            <TextInput
              style={[styles.textInput, { color: colors.textPrimary }]}
              placeholder="写下关于这次小事的微小细节吧… 不写也可以直接收进卡册。"
              placeholderTextColor={colors.textSecondary}
              multiline
              numberOfLines={5}
              value={memoryText}
              onChangeText={setMemoryText}
              maxLength={200}
            />

            <Text style={[styles.charCount, { color: colors.textSecondary }]}>
              {memoryText.length} / 200
            </Text>
          </View>

          {/* Optional Photo Card */}
          <View
            style={[
              styles.paperCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.paperHeaderText, { color: colors.textPrimary, marginBottom: 10 }]}>
              放一张照片（选填）
            </Text>

            {photoUri ? (
              <View style={styles.photoBox}>
                <Image
                  source={{ uri: photoUri }}
                  style={[styles.photoPreview, { borderColor: colors.border }]}
                  contentFit="cover"
                />
                <View style={styles.photoActions}>
                  <TouchableOpacity
                    style={[
                      styles.photoBtn,
                      { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
                    ]}
                    onPress={handlePickPhoto}
                  >
                    <Text style={[styles.photoBtnText, { color: colors.textPrimary }]}>更换照片</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.photoBtn,
                      { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
                    ]}
                    onPress={() => setPhotoUri('')}
                  >
                    <Text style={[styles.photoBtnText, { color: colors.textSecondary }]}>移除照片</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <TouchableOpacity
                onPress={handlePickPhoto}
                style={[
                  styles.photoPickerZone,
                  { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
                ]}
                activeOpacity={0.8}
              >
                <Text style={[styles.photoPickerText, { color: colors.textPrimary }]}>
                  点击选择本地照片（可选）
                </Text>
              </TouchableOpacity>
            )}

            {photoNotice ? (
              <Text style={[styles.photoNotice, { color: colors.accent }]}>{photoNotice}</Text>
            ) : null}
          </View>

          <View
            style={[
              styles.privacyHintBox,
              { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.privacyHintTitle, { color: colors.textPrimary }]}>
              记录完全自愿，仅你本人可见
            </Text>
            <Text style={[styles.privacyHintSub, { color: colors.textSecondary }]}>
              不上传照片、不写文字也可以完成并收藏这张卡；删除记忆绝不会影响你的卡片收藏与个人序号。
            </Text>
          </View>

          {hasExistingMemory && (
            <TouchableOpacity
              style={[
                styles.deleteMemBtn,
                { borderColor: colors.border, backgroundColor: colors.surface },
              ]}
              onPress={() => void handleDeleteMemory()}
              disabled={saving}
            >
              <Text style={[styles.deleteMemText, { color: colors.textSecondary }]}>
                仅删除这段记忆（保留卡片收藏）
              </Text>
            </TouchableOpacity>
          )}
        </ScrollView>

        {/* Bottom Actions */}
        <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 20) }]}>
          <TouchableOpacity
            style={[styles.saveButton, { backgroundColor: colors.textPrimary }]}
            onPress={() => void handleSave()}
            disabled={saving}
            activeOpacity={0.85}
          >
            <Text style={[styles.saveButtonText, { color: colors.surface }]}>
              {saving
                ? '正在保存…'
                : hasContent
                ? '保存记忆并收进卡册'
                : '直接收进卡册'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  screen: {
    flex: 1,
    justifyContent: 'space-between',
    zIndex: 10,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  topActionBtn: {
    minWidth: 64,
    minHeight: componentSizes.minTouchTarget,
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  skipText: {
    fontSize: 14,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 20,
    gap: 14,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  paperCard: {
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
  },
  paperHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  paperHeaderText: {
    fontSize: 14,
    fontWeight: '700',
  },
  textInput: {
    fontSize: 14,
    lineHeight: 22,
    minHeight: 110,
    textAlignVertical: 'top',
  },
  charCount: {
    fontSize: 11,
    textAlign: 'right',
    marginTop: 8,
  },
  photoBox: {
    gap: 10,
  },
  photoPreview: {
    width: '100%',
    height: 180,
    borderRadius: 14,
    borderWidth: 1,
  },
  photoActions: {
    flexDirection: 'row',
    gap: 10,
  },
  photoBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  photoPickerZone: {
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoPickerText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  photoNotice: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: 8,
  },
  privacyHintBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  privacyHintTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    marginBottom: 4,
  },
  privacyHintSub: {
    fontSize: 12,
    lineHeight: 19,
  },
  deleteMemBtn: {
    minHeight: componentSizes.minTouchTarget,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  deleteMemText: {
    fontSize: 13,
    fontWeight: '600',
  },
  bottomBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  saveButton: {
    height: componentSizes.buttonPrimaryHeight,
    borderRadius: componentSizes.buttonPrimaryRadius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonText: {
    fontSize: 15,
    fontWeight: '800',
  },
});
