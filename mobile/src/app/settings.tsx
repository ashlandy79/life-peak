import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { useMotionAndRender } from '../hooks/useMotionAndRender';
import { FullscreenThemeBackground } from '../components/FullscreenThemeBackground';
import {
  SettingsRepository,
  DEFAULT_USER_SETTINGS,
} from '../services/SettingsRepository';
import { CollectionRepository } from '../services/CollectionRepository';
import { TaskRepository } from '../services/TaskRepository';
import type { RenderQualityMode, ThemeMode } from '../types/user';
import { componentSizes, spacing, typography } from '../theme/tokens';
import { showNotice } from '../services/NoticeService';

const THEME_OPTIONS: { key: ThemeMode; label: string }[] = [
  { key: 'day', label: '浅色纸感' },
  { key: 'night', label: '柔和暗色' },
  { key: 'system', label: '跟随系统' },
];

const QUALITY_OPTIONS: { key: RenderQualityMode; label: string }[] = [
  { key: 'auto', label: '自动' },
  { key: 'high', label: '高画质' },
  { key: 'medium', label: '均衡' },
  { key: 'low', label: '轻量省电' },
];

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, themeMode, setThemeMode } = useTheme();
  const { effectiveTier, reduceMotion: effectiveReduceMotion } = useMotionAndRender();

  const [reduceMotion, setReduceMotion] = useState(DEFAULT_USER_SETTINGS.reduceMotion);
  const [hapticsEnabled, setHapticsEnabled] = useState(DEFAULT_USER_SETTINGS.hapticsEnabled);
  const [soundEnabled, setSoundEnabled] = useState(DEFAULT_USER_SETTINGS.soundEnabled);
  const [renderQuality, setRenderQuality] = useState<RenderQualityMode>(
    DEFAULT_USER_SETTINGS.renderQuality
  );
  const [showDailyMicroTasks, setShowDailyMicroTasks] = useState(
    DEFAULT_USER_SETTINGS.showDailyMicroTasks
  );

  useEffect(() => {
    let mounted = true;
    SettingsRepository.getSettings().then((s) => {
      if (!mounted) return;
      setReduceMotion(s.reduceMotion);
      setHapticsEnabled(s.hapticsEnabled);
      setSoundEnabled(s.soundEnabled);
      setRenderQuality(s.renderQuality || 'auto');
      setShowDailyMicroTasks(Boolean(s.showDailyMicroTasks));
    });
    const unsub = SettingsRepository.subscribe((s) => {
      if (!mounted) return;
      setReduceMotion(s.reduceMotion);
      setHapticsEnabled(s.hapticsEnabled);
      setSoundEnabled(s.soundEnabled);
      setRenderQuality(s.renderQuality || 'auto');
      setShowDailyMicroTasks(Boolean(s.showDailyMicroTasks));
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  const handleResetDemo = () => {
    Alert.alert(
      '重置本地体验数据',
      '将清空本地卡片实例与任务进度并恢复初始演示状态，你的主题与动效偏好将被保留。',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '确认重置',
          style: 'destructive',
          onPress: async () => {
            await Promise.all([
              CollectionRepository.resetProgression(),
              TaskRepository.resetProgression(),
            ]);
            showNotice({
              title: '已恢复初始演示状态',
              subtitle: '偏好设置已保留',
              tone: 'info',
            });
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      <FullscreenThemeBackground />

      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 14) }]}>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/profile' as any))}
          style={styles.backBtn}
          activeOpacity={0.75}
        >
          <Text style={[styles.backText, { color: colors.textPrimary }]}>← 返回</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>系统设置</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 24) + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. 外观与主题 */}
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>外观与显示</Text>
        <View
          style={[
            styles.panel,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>主题模式</Text>
          <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>
            默认暖纸白手账风，支持柔和暗色与跟随系统切换
          </Text>
          <View style={styles.segmentedRow}>
            {THEME_OPTIONS.map((opt) => {
              const active = themeMode === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  onPress={() => setThemeMode(opt.key)}
                  activeOpacity={0.8}
                  style={[
                    styles.segmentBtn,
                    {
                      backgroundColor: active ? colors.textPrimary : colors.surfaceSecondary,
                      borderColor: active ? colors.textPrimary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: active ? colors.surface : colors.textPrimary },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>卡片渲染档位</Text>
          <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>
            {`低端设备建议选择「轻量省电」，保留清晰卡面同时降低 GPU 负担 · 当前生效：${
              effectiveTier === 'high'
                ? '高画质 (High)'
                : effectiveTier === 'medium'
                ? '均衡 (Medium)'
                : '轻量省电 (Low · 零 WebGL)'
            }${effectiveReduceMotion ? ' · 已开启减少动态' : ''}`}
          </Text>
          <View style={styles.segmentedRow}>
            {QUALITY_OPTIONS.map((opt) => {
              const active = renderQuality === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  onPress={() => {
                    setRenderQuality(opt.key);
                    void SettingsRepository.updateSettings({ renderQuality: opt.key });
                  }}
                  activeOpacity={0.8}
                  style={[
                    styles.segmentBtn,
                    {
                      backgroundColor: active ? colors.textPrimary : colors.surfaceSecondary,
                      borderColor: active ? colors.textPrimary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: active ? colors.surface : colors.textPrimary },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* 2. 动效与反馈 */}
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>动效与交互体验</Text>
        <View
          style={[
            styles.panel,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.switchRow}>
            <View style={styles.switchTextWrap}>
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>减少动态效果</Text>
              <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>
                关闭持续漂浮、粒子与强闪光，保留清晰状态反馈
              </Text>
            </View>
            <Switch
              value={reduceMotion}
              onValueChange={(v) => {
                setReduceMotion(v);
                void SettingsRepository.updateSettings({ reduceMotion: v });
              }}
              trackColor={{ false: colors.border, true: colors.accent }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.switchRow}>
            <View style={styles.switchTextWrap}>
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>触感震动反馈</Text>
              <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>
                仅在撕包与关键收藏节点轻触发
              </Text>
            </View>
            <Switch
              value={hapticsEnabled}
              onValueChange={(v) => {
                setHapticsEnabled(v);
                void SettingsRepository.updateSettings({ hapticsEnabled: v });
              }}
              trackColor={{ false: colors.border, true: colors.accent }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.switchRow}>
            <View style={styles.switchTextWrap}>
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>轻量音效反馈</Text>
              <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>
                撕开封口与卡片翻转的柔和声效
              </Text>
            </View>
            <Switch
              value={soundEnabled}
              onValueChange={(v) => {
                setSoundEnabled(v);
                void SettingsRepository.updateSettings({ soundEnabled: v });
              }}
              trackColor={{ false: colors.border, true: colors.accent }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.switchRow}>
            <View style={styles.switchTextWrap}>
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>显示每日轻小事建议</Text>
              <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>
                在任务页默认展开 3–4 条辅助生活小事（关闭后仅聚焦当前卡片奇遇）
              </Text>
            </View>
            <Switch
              value={showDailyMicroTasks}
              onValueChange={(v) => {
                setShowDailyMicroTasks(v);
                void SettingsRepository.updateSettings({ showDailyMicroTasks: v });
              }}
              trackColor={{ false: colors.border, true: colors.accent }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* 3. 隐私与本地数据 */}
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>隐私与数据承诺</Text>
        <View
          style={[
            styles.panel,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.privacyText, { color: colors.textSecondary }]}>
            • 你的文字手账与现场照片仅保存于本地设备，默认完全私密，不公开展示。{'\n'}
            • 完成任务不强制拍照或写字，跳过记录仍可正常收藏卡片。{'\n'}
            • 个人记忆不会用于任何公开 AI 训练或营销素材，也不采集不必要的定位信息。
          </Text>

          <TouchableOpacity
            style={[
              styles.dangerBtn,
              {
                backgroundColor: colors.surfaceSecondary,
                borderColor: colors.border,
              },
            ]}
            onPress={handleResetDemo}
            activeOpacity={0.8}
          >
            <Text style={[styles.dangerBtnText, { color: colors.textPrimary }]}>
              重置本地体验数据
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={[styles.versionFooter, { color: colors.textSecondary }]}>
          LIFE PACK · V1.0.0（把生活，收藏成卡片）
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.pagePadding,
    paddingBottom: 12,
    zIndex: 10,
  },
  backBtn: {
    minWidth: 64,
    minHeight: componentSizes.minTouchTarget,
    justifyContent: 'center',
  },
  backText: {
    fontSize: 15,
    fontWeight: '700',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  scroll: {
    flex: 1,
    zIndex: 10,
  },
  content: {
    paddingHorizontal: spacing.pagePadding,
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  sectionTitle: {
    fontSize: typography.caption.fontSize,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 12,
    marginLeft: 4,
  },
  panel: {
    borderRadius: componentSizes.panelRadius,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 3,
  },
  rowDesc: {
    fontSize: 12,
    lineHeight: 18,
  },
  segmentedRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    marginVertical: 14,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: componentSizes.minTouchTarget,
  },
  switchTextWrap: {
    flex: 1,
  },
  privacyText: {
    fontSize: 12.5,
    lineHeight: 20,
    marginBottom: 14,
  },
  dangerBtn: {
    height: componentSizes.buttonSecondaryHeight,
    borderRadius: componentSizes.buttonSecondaryRadius,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  versionFooter: {
    textAlign: 'center',
    fontSize: 12,
    marginTop: 16,
  },
});
