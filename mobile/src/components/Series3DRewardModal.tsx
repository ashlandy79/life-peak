import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import { SeriesDefinition } from '../types/card';
import { getIpProfile } from '../utils/cardDimensions';
import { AnalyticsService } from '../services/AnalyticsService';
import { useTheme } from '../theme/ThemeContext';

interface Series3DRewardModalProps {
  visible: boolean;
  series: SeriesDefinition | null;
  isUnlocked: boolean;
  collectedCount: number;
  totalCount: number;
  onClose: () => void;
}

/**
 * LIFE PACK V2.1 系列集齐 3D 潮玩手办展台弹窗：
 * - 仅在用户主动打开已解锁系列时按需加载 Three.js + GLTFLoader，零首屏开销
 * - Web 端渲染高质感 360° 可旋转 3D 角色模型 + 极简美术馆底座
 * - Native 端或 WebGL 不可用时优雅降级为高清角色典藏展台，绝不白屏
 */
export const Series3DRewardModal: React.FC<Series3DRewardModalProps> = ({
  visible,
  series,
  isUnlocked,
  collectedCount,
  totalCount,
  onClose,
}) => {
  const { colors, isDark } = useTheme();
  const mountRef = useRef<any>(null);
  const [loading3D, setLoading3D] = useState(false);
  const [fallbackMode, setFallbackMode] = useState(Platform.OS !== 'web');
  const [merchInterested, setMerchInterested] = useState(false);

  const ipProfile = series ? getIpProfile(series.featuredIpId) : null;

  useEffect(() => {
    if (!visible || !series) return;
    setMerchInterested(false);
    void AnalyticsService.track('series_3d_viewed', {
      seriesId: series.id,
      unlocked: isUnlocked,
    });
  }, [visible, series, isUnlocked]);

  useEffect(() => {
    if (!visible || !series || !isUnlocked || Platform.OS !== 'web') {
      setFallbackMode(Platform.OS !== 'web');
      return;
    }

    let disposed = false;
    let rafId = 0;
    let renderer: any = null;
    let controls: any = null;
    let resizeObserver: ResizeObserver | null = null;
    let canvasEl: HTMLCanvasElement | null = null;

    const container: HTMLDivElement | null = mountRef.current;
    if (!container) return;

    setFallbackMode(false);
    setLoading3D(true);

    (async () => {
      try {
        const THREE = await import('three');
        const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
        const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js');
        if (disposed || !container) return;

        const w = Math.max(260, container.clientWidth || 320);
        const h = Math.max(280, container.clientHeight || 320);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 100);
        camera.position.set(0, 1.35, 3.9);

        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;

        const el = renderer.domElement as HTMLCanvasElement;
        canvasEl = el;
        el.style.width = '100%';
        el.style.height = '100%';
        el.style.display = 'block';
        el.style.outline = 'none';
        container.innerHTML = '';
        container.appendChild(el);

        el.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          if (!disposed) setFallbackMode(true);
        });

        // 三点画廊柔光
        const hemi = new THREE.HemisphereLight(0xfffaf2, 0xb8c4d4, 1.25);
        scene.add(hemi);
        const keyLight = new THREE.DirectionalLight(0xfff8eb, 1.45);
        keyLight.position.set(3.2, 5.2, 4.4);
        scene.add(keyLight);
        const rimLight = new THREE.DirectionalLight(0xc2dcff, 0.85);
        rimLight.position.set(-3.5, 3.0, -3.5);
        scene.add(rimLight);

        // 极简亚克力/哑光石材圆盘底座（零重贴图）
        const pedestalGeo = new THREE.CylinderGeometry(0.95, 1.06, 0.14, 48);
        const pedestalMat = new THREE.MeshStandardMaterial({
          color: isDark ? 0x262b38 : 0xebe6dc,
          roughness: 0.42,
          metalness: 0.08,
        });
        const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
        pedestal.position.y = -0.78;
        scene.add(pedestal);

        const ringGeo = new THREE.TorusGeometry(0.96, 0.012, 16, 64);
        const ringMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(series.reward3dAccentHex || series.accentColor || '#6495B4'),
          roughness: 0.3,
          metalness: 0.45,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = -0.71;
        scene.add(ring);

        controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.06;
        controls.enablePan = false;
        controls.minDistance = 2.4;
        controls.maxDistance = 6.2;
        controls.autoRotate = true;
        controls.autoRotateSpeed = 1.6;
        controls.target.set(0, 0.1, 0);

        const loader = new GLTFLoader();
        loader.load(
          series.reward3dModelUrl,
          (gltf: any) => {
            if (disposed) return;
            const model = gltf.scene;
            const box = new THREE.Box3().setFromObject(model);
            const size = new THREE.Vector3();
            const center = new THREE.Vector3();
            box.getSize(size);
            box.getCenter(center);

            const maxDim = Math.max(size.x, size.y, size.z) || 1;
            const targetScale = 1.78 / maxDim;
            model.scale.setScalar(targetScale);

            const scaledBox = new THREE.Box3().setFromObject(model);
            const scaledCenter = new THREE.Vector3();
            scaledBox.getCenter(scaledCenter);
            model.position.x -= scaledCenter.x;
            model.position.z -= scaledCenter.z;
            model.position.y -= scaledBox.min.y + 0.71;

            scene.add(model);
            setLoading3D(false);
          },
          undefined,
          () => {
            if (!disposed) {
              setLoading3D(false);
              setFallbackMode(true);
            }
          }
        );

        const animate = () => {
          if (disposed) return;
          rafId = requestAnimationFrame(animate);
          controls?.update();
          renderer?.render(scene, camera);
        };
        animate();

        if (typeof ResizeObserver !== 'undefined') {
          resizeObserver = new ResizeObserver(() => {
            if (disposed || !container || !renderer) return;
            const nw = Math.max(240, container.clientWidth);
            const nh = Math.max(260, container.clientHeight);
            camera.aspect = nw / nh;
            camera.updateProjectionMatrix();
            renderer.setSize(nw, nh);
          });
          resizeObserver.observe(container);
        }
      } catch {
        if (!disposed) {
          setLoading3D(false);
          setFallbackMode(true);
        }
      }
    })();

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (resizeObserver) resizeObserver.disconnect();
      if (controls) controls.dispose();
      if (renderer) {
        renderer.dispose();
      }
      if (container && canvasEl && container.contains(canvasEl)) {
        container.removeChild(canvasEl);
      }
    };
  }, [visible, series, isUnlocked, isDark]);

  if (!series) return null;

  const handleToggleMerchInterest = () => {
    const next = !merchInterested;
    setMerchInterested(next);
    void AnalyticsService.track('physical_card_interest', {
      seriesId: series.id,
      interested: next,
    });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.eyebrow, { color: series.accentColor }]}>
                {series.code} · 3D 潮玩毕业奖励
              </Text>
              <Text style={[styles.title, { color: colors.textPrimary }]}>
                {series.reward3dTitle}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { borderColor: colors.border }]}
              activeOpacity={0.75}
            >
              <Text style={[styles.closeGlyph, { color: colors.textPrimary }]}>✕</Text>
            </TouchableOpacity>
          </View>

          <View
            style={[
              styles.viewportBox,
              {
                backgroundColor: isDark ? '#12151E' : '#F4F1EA',
                borderColor: colors.border,
              },
            ]}
          >
            {isUnlocked ? (
              Platform.OS === 'web' && !fallbackMode ? (
                <View style={styles.webCanvasHolder}>
                  <div
                    ref={mountRef}
                    style={{ width: '100%', height: '100%', cursor: 'grab' }}
                  />
                  {loading3D && (
                    <View style={styles.loaderOverlay}>
                      <ActivityIndicator size="small" color={series.accentColor} />
                      <Text style={[styles.loaderText, { color: colors.textSecondary }]}>
                        正在加载 3D 潮玩模型...
                      </Text>
                    </View>
                  )}
                </View>
              ) : (
                <View style={styles.fallbackStage}>
                  {ipProfile?.stickerAsset && (
                    <Image
                      source={ipProfile.stickerAsset}
                      style={styles.fallbackPortrait}
                      contentFit="contain"
                    />
                  )}
                  <View
                    style={[
                      styles.unlockPill,
                      { backgroundColor: series.accentColor },
                    ]}
                  >
                    <Text style={styles.unlockPillText}>已解锁 · 3D 手办典藏凭证</Text>
                  </View>
                </View>
              )
            ) : (
              <View style={styles.lockedStage}>
                {ipProfile?.stickerAsset && (
                  <Image
                    source={ipProfile.stickerAsset}
                    style={[styles.fallbackPortrait, { opacity: 0.24 }]}
                    contentFit="contain"
                  />
                )}
                <View
                  style={[
                    styles.lockBadge,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.lockBadgeTitle, { color: colors.textPrimary }]}>
                    集齐本系列解锁 ({collectedCount} / {totalCount})
                  </Text>
                  <Text style={[styles.lockBadgeSub, { color: colors.textMuted }]}>
                    无需花钱或冲榜，慢慢完成 {series.title} 的 {totalCount} 张卡即可点亮
                  </Text>
                </View>
              </View>
            )}
          </View>

          <Text style={[styles.caption, { color: colors.textSecondary }]}>
            {isUnlocked
              ? Platform.OS === 'web' && !fallbackMode
                ? '单指拖动 360° 赏玩你的毕业手办 · 双指/滚轮可缩放细节'
                : `恭喜你完成「${series.title}」全部 ${totalCount} 张藏卡，这位伙伴已正式入驻你的展台。`
              : `「${series.title}」毕业纪念手办：每收藏一张本系列卡片，展台就会更靠近点亮一步。`}
          </Text>

          {isUnlocked && (
            <TouchableOpacity
              style={[
                styles.merchProbeBtn,
                {
                  backgroundColor: merchInterested
                    ? isDark
                      ? 'rgba(126,180,212,0.18)'
                      : 'rgba(24,24,27,0.08)'
                    : 'transparent',
                  borderColor: colors.border,
                },
              ]}
              onPress={handleToggleMerchInterest}
              activeOpacity={0.78}
            >
              <Text style={[styles.merchProbeText, { color: colors.textPrimary }]}>
                {merchInterested
                  ? '✓ 已记录你的实体手办期待'
                  : '如果未来推出实体手办，我会有兴趣'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 12, 18, 0.62)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  sheet: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  title: {
    fontSize: 18,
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
  closeGlyph: {
    fontSize: 13,
    fontWeight: '600',
  },
  viewportBox: {
    width: '100%',
    height: 320,
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  webCanvasHolder: {
    flex: 1,
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  loaderOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  loaderText: {
    fontSize: 12,
    fontWeight: '500',
  },
  fallbackStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 12,
  },
  fallbackPortrait: {
    width: 170,
    height: 170,
  },
  unlockPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  unlockPillText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
  },
  lockedStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  lockBadge: {
    position: 'absolute',
    bottom: 18,
    left: 16,
    right: 16,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
    gap: 4,
  },
  lockBadgeTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  lockBadgeSub: {
    fontSize: 11.5,
    textAlign: 'center',
    lineHeight: 17,
  },
  caption: {
    fontSize: 12.5,
    lineHeight: 19,
    textAlign: 'center',
  },
  merchProbeBtn: {
    height: 42,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  merchProbeText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
});
