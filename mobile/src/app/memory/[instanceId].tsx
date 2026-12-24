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
import { showNotice } from '../../services/NoticeService';

export default function MemoryRecordScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { instanceId } = useLocalSearchParams<{ instanceId: string }>();

  const [memoryText, setMemoryText] = useState('');
  const [photoUri, setPhotoUri] = useState('');
  const [locationText, setLocationText] = useState('');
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
      setLocationText(record.locationText || '');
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
      setPhotoNotice('原生相册接入将在下一阶段开放，现在可以先写一句话或直接留白收藏。');
    }
  };

  const handleWebFileChange = (event: any) => {
    try {
      const file = event?.target?.files?.[0];
      if (!file || !file.type?.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPhotoUri(reader.result);
          setPhotoNotice('');
        }
      };
      reader.readAsDataURL(file);
    } catch {
      setPhotoNotice('照片读取未成功，你仍可直接保存文字或直接收藏。');
    }
  };

  const handleSave = async () => {
    if (saving || !instanceId) return;
    setSaving(true);
    try {
      await CollectionRepository.collectInstance(instanceId, {
        memoryText: memoryText.trim(),
        memoryPhotoUri: photoUri.trim(),
        locationText: locationText.trim(),
      });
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
      setLocationText('');
      setHasExistingMemory(false);
      showNotice({
        title: '个人记忆已删除',
        subtitle: '卡片收藏与编号完好保留',
        tone: 'info',
      });
    } finally {
      setSaving(false);
    }
  };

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

      <View style={[styles.screen, { paddingTop: Math.max(insets.top, 14) }]}>
        <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
          <TouchableOpacity
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
            style={styles.topBtn}
          >
            <Text style={[styles.topBtnText, { color: colors.textSecondary }]}>取消</Text>
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>卡背记忆</Text>
          <TouchableOpacity
            onPress={() => void handleSave()}
            style={[styles.topBtn, { alignItems: 'flex-end' }]}
            disabled={saving}
          >
            <Text style={[styles.topBtnText, { color: colors.textPrimary, fontWeight: '700' }]}>
              完成
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={[styles.cardBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>此刻想法（选填）</Text>
            <TextInput
              style={[styles.textInput, { color: colors.textPrimary }]}
              placeholder="写下关于这件事的小细节，不写也完全可以…"
              placeholderTextColor={colors.textMuted}
              multiline
              maxLength={200}
              value={memoryText}
              onChangeText={setMemoryText}
            />
            <Text style={[styles.counter, { color: colors.textMuted }]}>{memoryText.length}/200</Text>
          </View>

          <View style={[styles.cardBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>小地点备注（选填，不读取定位）</Text>
            <TextInput
              style={[styles.singleInput, { color: colors.textPrimary }]}
              placeholder="例如：楼下便利店 / 家里阳台"
              placeholderTextColor={colors.textMuted}
              maxLength={32}
              value={locationText}
              onChangeText={setLocationText}
            />
          </View>

          <View style={[styles.cardBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>附带照片（选填）</Text>
            {photoUri ? (
              <View style={{ gap: 10 }}>
                <Image source={{ uri: photoUri }} style={styles.photoPreview} contentFit="cover" />
                <View style={styles.photoRow}>
                  <TouchableOpacity
                    style={[styles.smallBtn, { borderColor: colors.border }]}
                    onPress={handlePickPhoto}
                  >
                    <Text style={[styles.smallBtnText, { color: colors.textPrimary }]}>更换</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.smallBtn, { borderColor: colors.border }]}
                    onPress={() => setPhotoUri('')}
                  >
                    <Text style={[styles.smallBtnText, { color: colors.textSecondary }]}>移除</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.photoDrop, { borderColor: colors.border, backgroundColor: colors.bg }]}
                onPress={handlePickPhoto}
              >
                <Text style={[styles.photoDropText, { color: colors.textSecondary }]}>
                  点击选择本地照片（仅存在本地设备）
                </Text>
              </TouchableOpacity>
            )}
            {photoNotice ? <Text style={[styles.noticeText, { color: colors.accent }]}>{photoNotice}</Text> : null}
          </View>

          {hasExistingMemory && (
            <TouchableOpacity
              style={[styles.deleteBtn, { borderColor: colors.border, backgroundColor: colors.surface }]}
              onPress={() => void handleDeleteMemory()}
              disabled={saving}
            >
              <Text style={[styles.deleteText, { color: colors.textSecondary }]}>
                仅删除个人记忆（保留卡片收藏）
              </Text>
            </TouchableOpacity>
          )}
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 20) }]}>
          <TouchableOpacity
            style={[styles.saveBtn, { backgroundColor: isDark ? '#F4F2EC' : '#18181B' }]}
            onPress={() => void handleSave()}
            disabled={saving}
          >
            <Text style={[styles.saveBtnText, { color: isDark ? '#0E1015' : '#FFFFFF' }]}>
              {saving ? '正在保存…' : '保存并返回卡片'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  screen: { flex: 1, justifyContent: 'space-between' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  topBtn: { minWidth: 54 },
  topBtnText: { fontSize: 14, fontWeight: '500' },
  headerTitle: { fontSize: 15.5, fontWeight: '700' },
  scrollContent: {
    padding: 20,
    gap: 14,
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
  },
  cardBox: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  label: { fontSize: 12, fontWeight: '600' },
  textInput: { fontSize: 14.5, lineHeight: 22, minHeight: 96, textAlignVertical: 'top' },
  singleInput: { fontSize: 14, paddingVertical: 4 },
  counter: { fontSize: 11, textAlign: 'right' },
  photoPreview: { width: '100%', height: 180, borderRadius: 12 },
  photoRow: { flexDirection: 'row', gap: 10 },
  smallBtn: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallBtnText: { fontSize: 13, fontWeight: '600' },
  photoDrop: {
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingVertical: 18,
    alignItems: 'center',
  },
  photoDropText: { fontSize: 13, fontWeight: '500' },
  noticeText: { fontSize: 12 },
  deleteBtn: {
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: { fontSize: 13, fontWeight: '600' },
  footer: { paddingHorizontal: 20, paddingTop: 10, maxWidth: 520, width: '100%', alignSelf: 'center' },
  saveBtn: { height: 50, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  saveBtnText: { fontSize: 15, fontWeight: '700' },
});
