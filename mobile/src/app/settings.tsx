import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
  Alert,
  Platform,
  Share,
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
import { MemoryRepository } from '../services/MemoryRepository';
import { PhotoJournalRepository } from '../services/PhotoJournalRepository';
import { AnalyticsService } from '../services/AnalyticsService';
import type { RenderQualityMode, ThemeMode } from '../types/user';
import { showNotice } from '../services/NoticeService';

const THEME_OPTIONS: { key: ThemeMode; label: string }[] = [
  { key: 'day', label: '日间画廊' },
  { key: 'night', label: '夜间哑光' },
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
  const { colors, isDark, themeMode, setThemeMode } = useTheme();
  const { effectiveTier, reduceMotion: effectiveReduceMotion } = useMotionAndRender();

  const [reduceMotion, setReduceMotion] = useState(DEFAULT_USER_SETTINGS.reduceMotion);
  const [hapticsEnabled, setHapticsEnabled] = useState(DEFAULT_USER_SETTINGS.hapticsEnabled);
  const [soundEnabled, setSoundEnabled] = useState(DEFAULT_USER_SETTINGS.soundEnabled);
  const [renderQuality, setRenderQuality] = useState<RenderQualityMode>(
    DEFAULT_USER_SETTINGS.renderQuality
  );
  const [zeroBudgetOnly, setZeroBudgetOnly] = useState(
    Boolean(DEFAULT_USER_SETTINGS.zeroBudgetOnly)
  );
  const [avoidStrangers, setAvoidStrangers] = useState(
    Boolean(DEFAULT_USER_SETTINGS.avoidStrangers)
  );

  const [showMetrics, setShowMetrics] = useState(false);
  const [metricsSummary, setMetricsSummary] = useState<{
    totalEvents: number;
    counts: Record<string, number>;
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    SettingsRepository.getSettings().then((s) => {
      if (!mounted) return;
      setReduceMotion(s.reduceMotion);
      setHapticsEnabled(s.hapticsEnabled);
      setSoundEnabled(s.soundEnabled);
      setRenderQuality(s.renderQuality || 'auto');
      setZeroBudgetOnly(Boolean(s.zeroBudgetOnly));
      setAvoidStrangers(Boolean(s.avoidStrangers));
    });
    const unsub = SettingsRepository.subscribe((s) => {
      if (!mounted) return;
      setReduceMotion(s.reduceMotion);
      setHapticsEnabled(s.hapticsEnabled);
      setSoundEnabled(s.soundEnabled);
      setRenderQuality(s.renderQuality || 'auto');
      setZeroBudgetOnly(Boolean(s.zeroBudgetOnly));
      setAvoidStrangers(Boolean(s.avoidStrangers));
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  const handleExportMemories = async () => {
    try {
      const json = await MemoryRepository.exportMemoriesJson();
      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `lifepack-memories-${dateStr}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showNotice({
          title: '记忆 JSON 已导出',
          subtitle: `lifepack-memories-${dateStr}.json 已下载到本地`,
          tone: 'success',
        });
      } else {
        await Share.share({
          title: `LIFE PACK 记忆导出 (${dateStr})`,
          message: json,
        });
      }
    } catch {
      showNotice({
        title: '导出未完成',
        subtitle: '请稍后重试',
        tone: 'info',
      });
    }
  };

  const handleLoadDemoShowcase = async () => {
    await CollectionRepository.loadDemoShowcaseSnapshot();
    showNotice({
      title: '演示合集已加载',
      subtitle: '已集齐 SERIES 01 全部 6 张卡，去卡册体验 3D 蓝莓潮玩手办吧',
      tone: 'success',
    });
  };

  const handleToggleMetrics = async () => {
    if (!showMetrics) {
      const counts = await AnalyticsService.getMetricsSummary();
      const totalEvents = Object.values(counts).reduce((sum, n) => sum + n, 0);
      setMetricsSummary({ totalEvents, counts });
    }
    setShowMetrics((prev) => !prev);
  };

  const performReset = async () => {
    await CollectionRepository.resetProgression();
    await PhotoJournalRepository.resetAll();
    await AnalyticsService.clearEvents();
    setMetricsSummary(null);
    showNotice({
      title: '本地藏卡与记忆已清空',
      subtitle: '已恢复纯净初始状态（你的外观与安全偏好已保留）',
      tone: 'info',
    });
  };

  const handleResetAll = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const ok = window.confirm(
        '确认清空全部本地藏卡、记忆与今日抽卡状态吗？此操作无法撤销，建议先导出记忆 JSON。'
      );
      if (ok) void performReset();
      return;
    }
    Alert.alert(
      '清空全部本地数据',
      '将删除本地全部藏卡、私密记忆与今日抽卡记录，你的外观与安全偏好会被保留。',
      [
        { text: '取消', style: 'cancel' },
        { text: '确认清空', style: 'destructive', onPress: () => void performReset() },
      ]
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      <FullscreenThemeBackground />

      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 14) }]}>
        <TouchableOpacity
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace('/(tabs)/profile' as any)
          }
          style={[styles.circleBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          activeOpacity={0.75}
        >
          <Text style={[styles.backGlyph, { color: colors.textPrimary }]}>‹</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>设置与隐私</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 24) + 32 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. 外观与画质 */}
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>外观与渲染</Text>
        <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>主题模式</Text>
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
                      backgroundColor: active
                        ? isDark
                          ? '#F4F2EC'
                          : '#18181B'
                        : colors.bg,
                      borderColor: active ? 'transparent' : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color: active
                          ? isDark
                            ? '#0E1015'
                            : '#FFFFFF'
                          : colors.textPrimary,
                      },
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
          <Text style={[styles.rowDesc, { color: colors.textMuted }]}>
            {`当前生效：${
              effectiveTier === 'high'
                ? '高画质'
                : effectiveTier === 'medium'
                ? '均衡'
                : '轻量省电（零 WebGL）'
            }${effectiveReduceMotion ? ' · 已减弱动态' : ''}`}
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
                      backgroundColor: active
                        ? isDark
                          ? '#F4F2EC'
                          : '#18181B'
                        : colors.bg,
                      borderColor: active ? 'transparent' : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color: active
                          ? isDark
                            ? '#0E1015'
                            : '#FFFFFF'
                          : colors.textPrimary,
                      },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* 2. 抽卡安全边界偏好（V2.0 唯一允许的过滤规则，不破坏纯粹未知感） */}
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>安心边界偏好</Text>
        <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.switchRow}>
            <View style={styles.switchTextWrap}>
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>仅抽零消费小事</Text>
              <Text style={[styles.rowDesc, { color: colors.textMuted }]}>
                开启后，每日一抽将优先避开需要买饮品/小物的卡片
              </Text>
            </View>
            <Switch
              value={zeroBudgetOnly}
              onValueChange={(v) => {
                setZeroBudgetOnly(v);
                void SettingsRepository.updateSettings({ zeroBudgetOnly: v });
              }}
              trackColor={{ false: colors.border, true: colors.accent }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.switchRow}>
            <View style={styles.switchTextWrap}>
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>避开陌生人互动</Text>
              <Text style={[styles.rowDesc, { color: colors.textMuted }]}>
                开启后，每日一抽将只抽取适合独自完成的小事
              </Text>
            </View>
            <Switch
              value={avoidStrangers}
              onValueChange={(v) => {
                setAvoidStrangers(v);
                void SettingsRepository.updateSettings({ avoidStrangers: v });
              }}
              trackColor={{ false: colors.border, true: colors.accent }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* 3. 动效与反馈 */}
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>动效与反馈</Text>
        <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.switchRow}>
            <View style={styles.switchTextWrap}>
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>减弱动态效果</Text>
              <Text style={[styles.rowDesc, { color: colors.textMuted }]}>
                关闭持续漂浮与反光扫动，保留清晰状态反馈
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
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>触感震动</Text>
              <Text style={[styles.rowDesc, { color: colors.textMuted }]}>
                撕包与翻卡节点轻触反馈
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
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>轻量音效</Text>
              <Text style={[styles.rowDesc, { color: colors.textMuted }]}>
                铝箔撕裂与卡片滑出的克制声效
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
        </View>

        {/* 4. 隐私与数据主权（V2.0 §11.5） */}
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>隐私与数据主权</Text>
        <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.privacyText, { color: colors.textSecondary }]}>
            • 你的文字记忆与照片默认完全私密，仅保存在本机设备中，绝不公开展示。{'\n'}
            • 分享海报默认不附带个人卡背文字，只有你主动开启开关才会写入。{'\n'}
            • 删除任何记忆都不会影响卡片收藏；你随时可以一键导出全部记忆 JSON。
          </Text>

          <View style={styles.actionBtnStack}>
            <TouchableOpacity
              style={[
                styles.actionBtn,
                { backgroundColor: isDark ? '#F4F2EC' : '#18181B' },
              ]}
              onPress={() => void handleExportMemories()}
              activeOpacity={0.85}
            >
              <Text
                style={[
                  styles.actionBtnText,
                  { color: isDark ? '#0E1015' : '#FFFFFF' },
                ]}
              >
                一键导出我的全部记忆 (JSON)
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.outlineBtn, { borderColor: colors.border }]}
              onPress={() => void handleLoadDemoShowcase()}
              activeOpacity={0.8}
            >
              <Text style={[styles.outlineBtnText, { color: colors.textPrimary }]}>
                加载演示合集（体验集齐系列与 3D 蓝莓手办）
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.outlineBtn, { borderColor: colors.border }]}
              onPress={() => void handleToggleMetrics()}
              activeOpacity={0.8}
            >
              <Text style={[styles.outlineBtnText, { color: colors.textSecondary }]}>
                {showMetrics ? '收起本地匿名验证指标' : '查看本地匿名验证指标（零隐私采集）'}
              </Text>
            </TouchableOpacity>

            {showMetrics && metricsSummary && (
              <View
                style={[
                  styles.metricsBox,
                  { backgroundColor: colors.bg, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.metricsTitle, { color: colors.textPrimary }]}>
                  已记录匿名行为事件：{metricsSummary.totalEvents} 条
                </Text>
                {Object.keys(metricsSummary.counts).length === 0 ? (
                  <Text style={[styles.metricsLine, { color: colors.textMuted }]}>
                    暂无事件记录
                  </Text>
                ) : (
                  Object.entries(metricsSummary.counts).map(([k, v]) => (
                    <Text key={k} style={[styles.metricsLine, { color: colors.textSecondary }]}>
                      {k}: {v}
                    </Text>
                  ))
                )}
              </View>
            )}

            <TouchableOpacity
              style={[styles.outlineBtn, { borderColor: colors.border }]}
              onPress={handleResetAll}
              activeOpacity={0.8}
            >
              <Text style={[styles.outlineBtnText, { color: '#C25B56' }]}>
                清空全部本地藏卡与记忆
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={[styles.versionFooter, { color: colors.textMuted }]}>
          LIFE PACK · V2.1（做好一件事就好）
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 10,
    zIndex: 10,
  },
  circleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backGlyph: { fontSize: 22, fontWeight: '500', marginTop: -2 },
  headerTitle: { fontSize: 16, fontWeight: '700' },
  scroll: { flex: 1, zIndex: 10 },
  content: {
    paddingHorizontal: 20,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
    marginBottom: 8,
    marginTop: 14,
    marginLeft: 4,
  },
  panel: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    marginBottom: 8,
  },
  rowTitle: { fontSize: 14.5, fontWeight: '700', marginBottom: 2 },
  rowDesc: { fontSize: 12, lineHeight: 18 },
  segmentedRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  segmentBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  segmentText: { fontSize: 12, fontWeight: '600' },
  divider: { height: 1, marginVertical: 14 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  switchTextWrap: { flex: 1 },
  privacyText: { fontSize: 12.5, lineHeight: 20, marginBottom: 14 },
  actionBtnStack: { gap: 10 },
  actionBtn: {
    height: 46,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: { fontSize: 13.5, fontWeight: '700' },
  outlineBtn: {
    minHeight: 44,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnText: { fontSize: 13, fontWeight: '600', textAlign: 'center' },
  metricsBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  metricsTitle: { fontSize: 12.5, fontWeight: '700', marginBottom: 2 },
  metricsLine: { fontSize: 11.5, fontVariant: ['tabular-nums'] },
  versionFooter: { textAlign: 'center', fontSize: 11.5, marginTop: 18 },
});
