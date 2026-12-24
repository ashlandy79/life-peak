import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  TextInput,
  Modal,
  Platform,
  useWindowDimensions,
  Image as RNImage,
} from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Circle } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import {
  PhotoJournalRepository,
  type PhotoJournalEntry,
} from '../../services/PhotoJournalRepository';
import { MicroSound } from '../../services/MicroSoundService';
import { showNotice } from '../../services/NoticeService';
import { V2_CURATED_CARDS } from '../../data/curatedCatalog';

type PicoMode = 'gallery' | 'camera' | 'ejecting';

const VIEWFINDER_SCENES = [
  {
    label: '窗边微光',
    source: V2_CURATED_CARDS[0]?.previewImage,
  },
  {
    label: '街角晴空',
    source: V2_CURATED_CARDS[6]?.previewImage,
  },
  {
    label: '晚风咖啡',
    source: V2_CURATED_CARDS[12]?.previewImage,
  },
  {
    label: '冬夜星灯',
    source: V2_CURATED_CARDS[18]?.previewImage,
  },
];

function resolveLocalUri(asset: any): string {
  if (!asset) return '';
  if (typeof asset === 'string') return asset;
  if (typeof asset === 'object' && typeof asset.uri === 'string') return asset.uri;
  if (typeof asset === 'object' && typeof asset.default === 'string') return asset.default;
  try {
    const r = RNImage.resolveAssetSource?.(asset);
    if (r?.uri) return r.uri;
  } catch {
    // ignore
  }
  return '';
}

/**
 * LIFE PACK V4.0 — 白色瓷釉融合版 PicoCam（复刻素材库/PicoCam 灵动岛取景与拍立得吐片机制）：
 * - 整体以温润瓷白 (#F6F7FA) 与微哑珍珠白 (#FFFFFF) 为主基调，自然融入 LIFE PACK 画廊语言；
 * - 顶部凸起白瓷灵动岛舱（点击或下拉即丝滑展开为方形黑曜石光学取景窗）；
 * - 支持真实设备相册上传 + 桌面/移动实时模拟景深取景，配有柔光闪光灯切换、琥珀金快门圆顶、前后镜头切换；
 * - 按下快门 -> 取景窗收束为宽幅灵动岛出纸口 -> 白边拍立得相纸从槽口物理吐出并从过曝渐显至清晰 -> 自动归档至今日照片墙与「我的」日期记录。
 */
export default function PicoCameraScreen() {
  const insets = useSafeAreaInsets();
  const { width: winW } = useWindowDimensions();
  const safeW = Math.max(320, winW || 390);
  const contentMaxW = Math.min(safeW, 460);

  const [mode, setMode] = useState<PicoMode>('gallery');
  const [photos, setPhotos] = useState<PhotoJournalEntry[]>([]);
  const [flashOn, setFlashOn] = useState(false);
  const [isFlipped, setIsFlipped] = useState(false);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [customShotUri, setCustomShotUri] = useState<string | null>(null);
  const [ejectingPhotoUri, setEjectingPhotoUri] = useState<string>('');
  const [developing, setDeveloping] = useState(false);

  const [selectedPhoto, setSelectedPhoto] = useState<PhotoJournalEntry | null>(null);
  const [captionDraft, setCaptionDraft] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  // 灵动岛展开 + 相册托盘退让 + 拍立得吐纸动画
  const islandW = useSharedValue(134);
  const islandH = useSharedValue(42);
  const islandR = useSharedValue(22);
  const sheetY = useSharedValue(0);
  const controlsOpacity = useSharedValue(0);
  const flashOpacity = useSharedValue(0);
  const ejectY = useSharedValue(-220);
  const ejectOpacity = useSharedValue(0);

  const clearTimers = () => {
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const loadPhotos = useCallback(async () => {
    const all = await PhotoJournalRepository.getAllEntries();
    setPhotos(all);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadPhotos();
    }, [loadPhotos])
  );

  // 根据模式驱动灵动岛与下方白瓷托盘物理动画
  useEffect(() => {
    const openW = Math.min(Math.round(contentMaxW * 0.68), 268);
    const openH = Math.round(openW * 1.04);

    if (mode === 'gallery') {
      islandW.value = withSpring(136, { damping: 18, stiffness: 210 });
      islandH.value = withSpring(42, { damping: 18, stiffness: 210 });
      islandR.value = withTiming(22, { duration: 300 });
      sheetY.value = withSpring(0, { damping: 20, stiffness: 180 });
      controlsOpacity.value = withTiming(0, { duration: 180 });
    } else if (mode === 'camera') {
      islandW.value = withSpring(openW, { damping: 17, stiffness: 170 });
      islandH.value = withSpring(openH, { damping: 17, stiffness: 170 });
      islandR.value = withTiming(44, { duration: 340 });
      sheetY.value = withSpring(openH + 22, { damping: 19, stiffness: 165 });
      controlsOpacity.value = withTiming(1, {
        duration: 280,
        easing: Easing.out(Easing.cubic),
      });
    } else if (mode === 'ejecting') {
      islandW.value = withSpring(Math.min(Math.round(contentMaxW * 0.62), 248), {
        damping: 18,
        stiffness: 200,
      });
      islandH.value = withSpring(46, { damping: 18, stiffness: 200 });
      islandR.value = withTiming(23, { duration: 280 });
      sheetY.value = withSpring(0, { damping: 20, stiffness: 180 });
      controlsOpacity.value = withTiming(0, { duration: 160 });
    }
  }, [mode, contentMaxW, islandW, islandH, islandR, sheetY, controlsOpacity]);

  const islandAnimStyle = useAnimatedStyle(() => ({
    width: islandW.value,
    height: islandH.value,
    borderRadius: islandR.value,
  }));

  const sheetAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetY.value }],
    opacity: 1 - controlsOpacity.value * 0.92,
  }));

  const controlsAnimStyle = useAnimatedStyle(() => ({
    opacity: controlsOpacity.value,
  }));

  const flashAnimStyle = useAnimatedStyle(() => ({
    opacity: flashOpacity.value,
  }));

  const ejectAnimStyle = useAnimatedStyle(() => ({
    opacity: ejectOpacity.value,
    transform: [{ translateY: ejectY.value }],
  }));

  const openCamera = () => {
    if (mode !== 'gallery') return;
    MicroSound.tick();
    setMode('camera');
  };

  const closeCamera = () => {
    if (mode !== 'camera') return;
    MicroSound.tick();
    setMode('gallery');
  };

  const handlePickWebFile = (e: any) => {
    const file = e?.target?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomShotUri(reader.result);
        setMode('camera');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSnapShutter = () => {
    if (mode !== 'camera') return;
    clearTimers();
    MicroSound.chime();
    if (Platform.OS !== 'web') {
      try {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch {}
    }

    // 1. 取景框快门闪光
    flashOpacity.value = 0.96;
    flashOpacity.value = withTiming(0, { duration: 300 });

    const shotUri =
      customShotUri || resolveLocalUri(VIEWFINDER_SCENES[sceneIdx].source);

    const t1 = setTimeout(() => {
      setEjectingPhotoUri(shotUri);
      setDeveloping(false);
      ejectY.value = -210;
      ejectOpacity.value = 1;
      setMode('ejecting');

      // Phase A: 相纸边缘从灵动岛宽槽探出
      const t2 = setTimeout(() => {
        ejectY.value = withTiming(-104, {
          duration: 420,
          easing: Easing.out(Easing.cubic),
        });
      }, 220);

      // Phase B: 完整吐出并缓慢显影
      const t3 = setTimeout(() => {
        setDeveloping(true);
        ejectY.value = withTiming(38, {
          duration: 960,
          easing: Easing.out(Easing.cubic),
        });
      }, 680);

      // Phase C: 写入今日拍立得记录并切回相册预览
      const t4 = setTimeout(async () => {
        const saved = await PhotoJournalRepository.addPhoto({
          photoUri: shotUri,
          caption: customShotUri ? undefined : VIEWFINDER_SCENES[sceneIdx].label,
          flashUsed: flashOn,
          flipped: isFlipped,
        });
        setCustomShotUri(null);
        await loadPhotos();
        ejectOpacity.value = withTiming(0, { duration: 220 });
        setMode('gallery');
        setSelectedPhoto(saved);
        setCaptionDraft(saved.caption || '');
        showNotice({
          title: '已拍下今日拍立得 ✦',
          subtitle: '已自动同步至「我的」今日日期记录墙',
          tone: 'success',
        });
      }, 2150);

      timersRef.current.push(t2, t3, t4);
    }, 180);

    timersRef.current.push(t1);
  };

  const handleSaveCaption = async () => {
    if (!selectedPhoto) return;
    const updated = await PhotoJournalRepository.updateCaption(
      selectedPhoto.id,
      captionDraft
    );
    if (updated) {
      setSelectedPhoto(updated);
      await loadPhotos();
      showNotice({
        title: '已保存照片配文',
        subtitle: '将同步显示在「我的」对应日期下',
        tone: 'info',
      });
    }
  };

  const handleDeletePhoto = async (id: string) => {
    await PhotoJournalRepository.deletePhoto(id);
    setSelectedPhoto(null);
    await loadPhotos();
    showNotice({
      title: '已移除这张拍立得',
      tone: 'info',
    });
  };

  const activePreviewSource = customShotUri
    ? { uri: customShotUri }
    : VIEWFINDER_SCENES[sceneIdx].source;

  const tileW = Math.floor((contentMaxW - 56 - 20) / 3);

  return (
    <View style={[styles.screen, { paddingTop: Math.max(insets.top, 12) }]}>
      {Platform.OS === 'web' && (
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handlePickWebFile}
          style={{ display: 'none' }}
        />
      )}

      {/* 顶部凸起白瓷灵动岛舱 -> 展开变身为方形黑曜石光学取景器 -> 吐纸槽 */}
      <View style={styles.islandAnchor}>
        <Pressable
          onPress={() => {
            if (mode === 'gallery') openCamera();
            else if (mode === 'camera') closeCamera();
          }}
          accessibilityRole="button"
          accessibilityLabel="打开或收起拍立得取景器"
          style={Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null}
        >
          <Animated.View style={[styles.islandHousing, islandAnimStyle]}>
            <View style={styles.islandBlack}>
              {/* 顶部微型光学镜头感 */}
              <View style={styles.islandSensors}>
                <View style={styles.sensorPill} />
                <View style={styles.sensorLens} />
              </View>

              {/* 取景窗口（仅 camera 模式展开可见） */}
              {mode === 'camera' && (
                <View style={styles.viewfinderWindow}>
                  <Image
                    source={activePreviewSource}
                    style={[
                      styles.viewfinderImg,
                      isFlipped && { transform: [{ scaleX: -1 }] },
                    ]}
                    contentFit="cover"
                  />
                  <View style={styles.viewfinderVignette} pointerEvents="none" />
                  <Animated.View
                    style={[styles.viewfinderFlash, flashAnimStyle]}
                    pointerEvents="none"
                  />
                  {/* 右下角轻巧切换取景/导入相册胶囊 */}
                  <View style={styles.vfQuickRow}>
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        MicroSound.tick();
                        setCustomShotUri(null);
                        setSceneIdx((prev) => (prev + 1) % VIEWFINDER_SCENES.length);
                      }}
                      style={styles.vfQuickPill}
                    >
                      <Text style={styles.vfQuickText}>
                        {customShotUri ? '恢复取景' : VIEWFINDER_SCENES[sceneIdx].label}
                      </Text>
                    </Pressable>
                    {Platform.OS === 'web' && (
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          fileInputRef.current?.click();
                        }}
                        style={styles.vfQuickPill}
                      >
                        <Text style={styles.vfQuickText}>选本地图</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              )}
            </View>
          </Animated.View>
        </Pressable>
      </View>

      {/* 灵动岛正下方的物理拍立得吐纸通道 */}
      {mode === 'ejecting' && (
        <View style={styles.chuteZone} pointerEvents="none">
          <Animated.View style={[styles.ejectedPolaroid, ejectAnimStyle]}>
            <View style={styles.ejectedPhotoWell}>
              {ejectingPhotoUri ? (
                <Image
                  source={{ uri: ejectingPhotoUri }}
                  style={[
                    StyleSheet.absoluteFill,
                    isFlipped && { transform: [{ scaleX: -1 }] },
                  ]}
                  contentFit="cover"
                />
              ) : null}
              <View
                style={[
                  StyleSheet.absoluteFill,
                  {
                    backgroundColor: '#F5F6FA',
                    opacity: developing ? 0.04 : 0.72,
                  },
                  Platform.OS === 'web'
                    ? ({ transition: 'opacity 1400ms ease-out' } as any)
                    : null,
                ]}
              />
            </View>
            <Text style={styles.ejectedHint}>
              {developing ? '显影中 · 写入今日档案...' : '出片中...'}
            </Text>
          </Animated.View>
        </View>
      )}

      {/* 白色融合版快门操控栏（相机展开时显现） */}
      <Animated.View
        pointerEvents={mode === 'camera' ? 'auto' : 'none'}
        style={[
          styles.cameraControls,
          { top: Math.max(insets.top, 12) + Math.min(Math.round(contentMaxW * 0.68), 268) * 1.04 + 26 },
          controlsAnimStyle,
        ]}
      >
        {/* 左侧：柔雾灰/暖琥珀闪光灯按钮 */}
        <Pressable
          onPress={() => {
            MicroSound.tick();
            setFlashOn((f) => !f);
          }}
          style={({ pressed }) => [
            styles.ctrlSmallBtn,
            flashOn && styles.ctrlFlashActive,
            Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
            pressed && { transform: [{ scale: 0.92 }] },
          ]}
          accessibilityLabel="切换闪光灯"
        >
          <Svg width={20} height={20} viewBox="0 0 24 24">
            <Path
              d="M13 2.5L5.5 13.5H12L11 21.5L18.5 10.5H12L13 2.5Z"
              fill={flashOn ? '#FFFFFF' : 'none'}
              stroke={flashOn ? '#FFFFFF' : '#3F4654'}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
          </Svg>
        </Pressable>

        {/* 中央：温润瓷环内的琥珀金实体快门圆顶 */}
        <View style={styles.shutterWell}>
          <Pressable
            onPress={handleSnapShutter}
            style={({ pressed }) => [
              styles.ctrlShutter,
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
              pressed && { transform: [{ scale: 0.91 }] },
            ]}
            accessibilityRole="button"
            accessibilityLabel="按下快门拍摄拍立得"
          />
        </View>

        {/* 右侧：镜头镜像翻转按钮 */}
        <Pressable
          onPress={() => {
            MicroSound.tick();
            setIsFlipped((v) => !v);
          }}
          style={({ pressed }) => [
            styles.ctrlSmallBtn,
            Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
            pressed && { transform: [{ scale: 0.92 }] },
          ]}
          accessibilityLabel="翻转取景方向"
        >
          <Svg width={20} height={20} viewBox="0 0 24 24">
            <Path
              d="M6.5 9.5A6.2 6.2 0 0 1 17 7.4M14.5 7.6h3v-3M17.5 14.5A6.2 6.2 0 0 1 7 16.6M9.5 16.4h-3v3"
              stroke="#3F4654"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </Svg>
        </Pressable>
      </Animated.View>

      {/* 下方白色瓷釉相册页（展开相机时整块柔隐退让，避免与底部 Tab 重叠） */}
      <Animated.View
        pointerEvents={mode === 'camera' ? 'none' : 'auto'}
        style={[styles.gallerySheet, sheetAnimStyle]}
      >
        {/* 极简白瓷顶栏：展开相机按钮 / pico cam 衬线标 / 胶卷计数 */}
        <View style={styles.picoHeader}>
          <Pressable
            onPress={mode === 'camera' ? closeCamera : openCamera}
            style={({ pressed }) => [
              styles.headerCircleBtn,
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
              pressed && { opacity: 0.72 },
            ]}
            accessibilityLabel="切换拍照模式"
          >
            <Svg width={18} height={18} viewBox="0 0 24 24">
              <Path
                d="M4 8.5C4 7.4 4.9 6.5 6 6.5h2.2l1.2-2h5.2l1.2 2H18c1.1 0 2 .9 2 2v9c0 1.1-.9 2-2 2H6c-1.1 0-2-.9-2-2v-9z"
                fill="none"
                stroke="#262A34"
                strokeWidth="1.8"
              />
              <Circle cx="12" cy="12.8" r="3.2" fill="none" stroke="#262A34" strokeWidth="1.8" />
            </Svg>
          </Pressable>

          <Pressable
            onPress={mode === 'camera' ? closeCamera : openCamera}
            style={styles.picoLogoBox}
          >
            <Text style={styles.logoTop}>pico</Text>
            <Text style={styles.logoBottom}>cam · life pack</Text>
          </Pressable>

          <View style={styles.counterPill}>
            <Text style={styles.counterText}>{photos.length}</Text>
          </View>
        </View>

        {/* 内凹柔和珍珠灰拍立得托盘（融于白瓷产品语境） */}
        <View style={styles.galleryTray}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.trayScrollContent}
          >
            {photos.length === 0 ? (
              <View style={styles.emptyTray}>
                <View style={styles.emptySlotsRow}>
                  {[0, 1, 2].map((i) => (
                    <View
                      key={i}
                      style={[
                        styles.emptyPolaroidSlot,
                        { width: tileW, height: Math.round(tileW * 1.2) },
                      ]}
                    >
                      <View style={styles.emptySlotInner} />
                    </View>
                  ))}
                </View>
                <Text style={styles.emptyTitle}>随手定格今天的一个小片段</Text>
                <Text style={styles.emptySub}>
                  轻触顶部白瓷灵动岛展开取景器，拍下的每一张拍立得都会自动归档到「我的」对应日期下。
                </Text>
                <Pressable
                  onPress={openCamera}
                  style={({ pressed }) => [
                    styles.openCamCta,
                    Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                    pressed && { opacity: 0.85 },
                  ]}
                  accessibilityRole="button"
                >
                  <Text style={styles.openCamCtaText}>展开取景器拍一张</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <View style={styles.polaroidGrid}>
                  {photos.map((item) => (
                    <Pressable
                      key={item.id}
                      onPress={() => {
                        MicroSound.tick();
                        setSelectedPhoto(item);
                        setCaptionDraft(item.caption || '');
                      }}
                      style={({ pressed }) => [
                        styles.gridPolaroid,
                        { width: tileW, height: Math.round(tileW * 1.22) },
                        Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                        pressed && { transform: [{ scale: 0.96 }] },
                      ]}
                    >
                      <View style={styles.gridPhotoWell}>
                        <Image
                          source={{ uri: item.photoUri }}
                          style={[
                            StyleSheet.absoluteFill,
                            item.flipped && { transform: [{ scaleX: -1 }] },
                          ]}
                          contentFit="cover"
                        />
                      </View>
                      <Text style={styles.gridPolaroidDate} numberOfLines={1}>
                        {item.caption || item.dateKey.slice(5)}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <Pressable
                  onPress={openCamera}
                  style={({ pressed }) => [
                    styles.shootMorePill,
                    Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <Text style={styles.shootMoreText}>+ 轻触继续拍摄拍立得</Text>
                </Pressable>
              </>
            )}
          </ScrollView>
        </View>
      </Animated.View>

      {/* 单张拍立得详情与配文弹窗 */}
      <Modal
        visible={Boolean(selectedPhoto)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedPhoto(null)}
      >
        <View style={styles.detailBackdrop}>
          <View style={styles.detailTopBar}>
            <Pressable
              onPress={() => setSelectedPhoto(null)}
              style={styles.detailRoundBtn}
            >
              <Text style={styles.detailRoundText}>‹</Text>
            </Pressable>
            <View style={{ alignItems: 'center' }}>
              <Text style={styles.detailDateText}>
                {selectedPhoto?.dateKey || '今天'}
              </Text>
              <Text style={styles.detailTimeText}>
                {selectedPhoto?.timeLabel || ''}
              </Text>
            </View>
            <Pressable
              onPress={() => selectedPhoto && void handleDeletePhoto(selectedPhoto.id)}
              style={styles.detailRoundBtn}
            >
              <Text style={[styles.detailRoundText, { fontSize: 12 }]}>删</Text>
            </Pressable>
          </View>

          {selectedPhoto && (
            <View style={styles.detailCardWrap}>
              <View style={styles.detailPolaroidCard}>
                <View style={styles.detailPhotoSquare}>
                  <Image
                    source={{ uri: selectedPhoto.photoUri }}
                    style={[
                      StyleSheet.absoluteFill,
                      selectedPhoto.flipped && { transform: [{ scaleX: -1 }] },
                    ]}
                    contentFit="cover"
                  />
                </View>
                <TextInput
                  value={captionDraft}
                  onChangeText={setCaptionDraft}
                  placeholder="给这张照片留一句今天的心情..."
                  placeholderTextColor="#9CA3AF"
                  style={styles.detailCaptionInput}
                  maxLength={48}
                />
              </View>

              <Pressable
                onPress={() => void handleSaveCaption()}
                style={({ pressed }) => [
                  styles.detailSaveBtn,
                  pressed && { opacity: 0.86 },
                ]}
              >
                <Text style={styles.detailSaveText}>保存配文并同步至日期档案</Text>
              </Pressable>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F5F7FA',
    alignItems: 'center',
    overflow: 'hidden',
  },
  islandAnchor: {
    width: '100%',
    alignItems: 'center',
    zIndex: 35,
    paddingTop: 4,
  },
  islandHousing: {
    padding: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(24, 28, 38, 0.08)',
    shadowColor: '#1E293B',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 22,
    elevation: 12,
  },
  islandBlack: {
    flex: 1,
    borderRadius: 36,
    backgroundColor: '#0E1015',
    overflow: 'hidden',
    alignItems: 'center',
  },
  islandSensors: {
    marginTop: 8,
    width: 82,
    height: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    zIndex: 4,
  },
  sensorPill: {
    width: 38,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#1C1E26',
  },
  sensorLens: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
    backgroundColor: '#1B2A4A',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  viewfinderWindow: {
    position: 'absolute',
    top: 30,
    left: 16,
    right: 16,
    bottom: 16,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#171920',
  },
  viewfinderImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  viewfinderVignette: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: 24,
  },
  viewfinderFlash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
  },
  vfQuickRow: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  vfQuickPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(15, 18, 28, 0.62)',
    borderWidth: 0.75,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  vfQuickText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '600',
  },
  chuteZone: {
    position: 'absolute',
    top: 54,
    width: 240,
    height: 360,
    overflow: 'hidden',
    alignItems: 'center',
    zIndex: 32,
  },
  ejectedPolaroid: {
    width: 204,
    backgroundColor: '#FFFFFF',
    padding: 12,
    paddingBottom: 28,
    borderRadius: 6,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.24,
    shadowRadius: 24,
    elevation: 14,
  },
  ejectedPhotoWell: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: '#E5E7EB',
    overflow: 'hidden',
    borderRadius: 2,
  },
  ejectedHint: {
    marginTop: 10,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  cameraControls: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 32,
    zIndex: 25,
  },
  ctrlSmallBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(24, 28, 38, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  ctrlFlashActive: {
    backgroundColor: '#F59E0B',
    borderColor: '#D97706',
  },
  shutterWell: {
    width: 82,
    height: 82,
    borderRadius: 41,
    padding: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: 'rgba(24, 28, 38, 0.10)',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrlShutter: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#F59E0B',
    borderWidth: 2,
    borderColor: '#1E2430',
  },
  gallerySheet: {
    flex: 1,
    width: '100%',
    maxWidth: 460,
    marginTop: 14,
    zIndex: 16,
  },
  picoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingBottom: 14,
  },
  headerCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(24, 28, 38, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  picoLogoBox: {
    alignItems: 'center',
  },
  logoTop: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -1,
    color: '#181B22',
    lineHeight: 28,
    fontFamily: Platform.select({
      ios: 'Georgia',
      android: 'serif',
      default: 'Georgia, serif',
    }),
  },
  logoBottom: {
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 1.4,
    color: '#7A8396',
    marginTop: 1,
  },
  counterPill: {
    minWidth: 38,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(24, 28, 38, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#181B22',
    fontVariant: ['tabular-nums'],
  },
  galleryTray: {
    flex: 1,
    marginHorizontal: 14,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: '#E9EDF4',
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    overflow: 'hidden',
  },
  trayScrollContent: {
    padding: 14,
    paddingBottom: 112,
    flexGrow: 1,
  },
  emptyTray: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 28,
    gap: 12,
  },
  emptySlotsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 8,
  },
  emptyPolaroidSlot: {
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderRadius: 6,
    padding: 6,
    paddingBottom: 18,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.24)',
  },
  emptySlotInner: {
    flex: 1,
    backgroundColor: 'rgba(203, 213, 225, 0.38)',
    borderRadius: 3,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E2430',
  },
  emptySub: {
    fontSize: 12.5,
    lineHeight: 19,
    color: '#64748B',
    textAlign: 'center',
    paddingHorizontal: 18,
  },
  openCamCta: {
    marginTop: 6,
    height: 44,
    paddingHorizontal: 26,
    borderRadius: 999,
    backgroundColor: '#181B22',
    alignItems: 'center',
    justifyContent: 'center',
  },
  openCamCtaText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  polaroidGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  gridPolaroid: {
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    padding: 6,
    paddingBottom: 8,
    justifyContent: 'space-between',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  gridPhotoWell: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: '#E2E8F0',
  },
  gridPolaroidDate: {
    marginTop: 4,
    fontSize: 10,
    fontWeight: '600',
    color: '#475569',
    textAlign: 'center',
  },
  shootMorePill: {
    marginTop: 20,
    alignSelf: 'center',
    paddingHorizontal: 20,
    height: 40,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(24, 28, 38, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shootMoreText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E2430',
  },
  detailBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(245, 247, 250, 0.96)',
    paddingTop: 52,
    paddingHorizontal: 22,
    paddingBottom: 32,
  },
  detailTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  detailRoundBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(24, 28, 38, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailRoundText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#181B22',
  },
  detailDateText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#181B22',
  },
  detailTimeText: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  detailCardWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
  },
  detailPolaroidCard: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 16,
    paddingBottom: 22,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.14,
    shadowRadius: 32,
    elevation: 12,
  },
  detailPhotoSquare: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: '#E5E7EB',
  },
  detailCaptionInput: {
    marginTop: 14,
    fontSize: 14,
    fontWeight: '500',
    color: '#1E2430',
    textAlign: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(24, 28, 38, 0.08)',
  },
  detailSaveBtn: {
    height: 46,
    paddingHorizontal: 28,
    borderRadius: 999,
    backgroundColor: '#181B22',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailSaveText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
});
