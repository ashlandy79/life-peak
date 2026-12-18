import { Platform } from 'react-native';
import type { RenderQualityMode } from '../types/user';

export type ResolvedRenderTier = 'high' | 'medium' | 'low';

export interface DeviceCapabilitySnapshot {
  platform: string;
  webglSupported: boolean;
  hardwareConcurrency?: number;
  deviceMemoryGb?: number;
  isSmallMobileViewport?: boolean;
  systemReduceMotion: boolean;
}

export interface RenderTierConfig {
  tier: ResolvedRenderTier;
  reduceMotion: boolean;
  useWebglCard: boolean;
  useHeavyPackStage: boolean;
  cardCanvasMaxWidth: number;
  enableBloomPass: boolean;
  enableAmbientParticles: boolean;
  maxParticles: number;
  enablePrismBeam: boolean;
  enableFloatingIdle: boolean;
  enableFlyingStar: boolean;
}

let cachedWebglSupport: boolean | null = null;
let runtimeWebglContextLostCount = 0;

/**
 * 探测 WebGL 可用性并立即释放临时上下文，避免占用浏览器 WebGL context 上限。
 */
export function probeWebglSupport(): boolean {
  if (Platform.OS !== 'web') return false;
  if (cachedWebglSupport !== null) return cachedWebglSupport;
  if (typeof document === 'undefined') {
    cachedWebglSupport = false;
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 2;
    const gl =
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('experimental-webgl');
    if (!gl) {
      cachedWebglSupport = false;
      return false;
    }
    const loseExt = (gl as WebGLRenderingContext).getExtension?.('WEBGL_lose_context');
    loseExt?.loseContext?.();
    cachedWebglSupport = true;
    return true;
  } catch {
    cachedWebglSupport = false;
    return false;
  }
}

export function detectSystemReduceMotionWeb(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.matchMedia) {
    return false;
  }
  try {
    return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch {
    return false;
  }
}

export function detectDeviceCapabilities(
  nativeSystemReduceMotion: boolean = false
): DeviceCapabilitySnapshot {
  const isWeb = Platform.OS === 'web';
  const nav = typeof navigator !== 'undefined' ? (navigator as any) : undefined;
  const winW = typeof window !== 'undefined' ? window.innerWidth : undefined;

  return {
    platform: Platform.OS,
    webglSupported: isWeb ? probeWebglSupport() : false,
    hardwareConcurrency:
      typeof nav?.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined,
    deviceMemoryGb:
      typeof nav?.deviceMemory === 'number' ? nav.deviceMemory : undefined,
    isSmallMobileViewport: typeof winW === 'number' ? winW < 520 : !isWeb,
    systemReduceMotion: isWeb
      ? detectSystemReduceMotionWeb()
      : Boolean(nativeSystemReduceMotion),
  };
}

/**
 * 当运行期触发 webglcontextlost 时记录降级信号；发生后自动档位优先安全回退至 Low。
 */
export function markWebglContextLost(): number {
  runtimeWebglContextLostCount += 1;
  return runtimeWebglContextLostCount;
}

export function getWebglContextLostCount(): number {
  return runtimeWebglContextLostCount;
}

export function resetWebglRuntimeStateForTest(): void {
  runtimeWebglContextLostCount = 0;
  cachedWebglSupport = null;
}

/**
 * LIFE PACK V1.0 三档渲染决策纯函数（High / Medium / Low）：
 * - 用户显式选择 low：严格不启动重 WebGL 卡面与重撕包引擎，保障零白屏与低功耗；
 * - 用户选择 high / medium：若环境不支持 WebGL 或发生上下文丢失，自动保护降级；
 * - 用户选择 auto：综合硬件并发、内存、视口与运行期上下文丢失次数自动分级；
 * - 任一档位在 reduceMotion=true 时一律关闭粒子、强光束、持续漂浮与飞星动画。
 */
export function resolveRenderTier(
  mode: RenderQualityMode,
  caps: DeviceCapabilitySnapshot,
  userReduceMotion: boolean,
  contextLostCount: number = runtimeWebglContextLostCount
): RenderTierConfig {
  const effectiveReduceMotion = Boolean(userReduceMotion || caps.systemReduceMotion);
  const canUseWebgl = caps.platform === 'web' && caps.webglSupported && contextLostCount === 0;

  let tier: ResolvedRenderTier;

  if (mode === 'low') {
    tier = 'low';
  } else if (mode === 'medium') {
    tier = caps.platform === 'web' && !canUseWebgl ? 'low' : 'medium';
  } else if (mode === 'high') {
    tier = caps.platform === 'web' && !canUseWebgl ? 'low' : 'high';
  } else {
    // auto 自适应分档
    const lowMem = typeof caps.deviceMemoryGb === 'number' && caps.deviceMemoryGb <= 2;
    const lowCpu =
      typeof caps.hardwareConcurrency === 'number' && caps.hardwareConcurrency <= 2;
    const midMem = typeof caps.deviceMemoryGb === 'number' && caps.deviceMemoryGb <= 4;
    const midCpu =
      typeof caps.hardwareConcurrency === 'number' && caps.hardwareConcurrency <= 4;

    if ((caps.platform === 'web' && !canUseWebgl) || lowMem || lowCpu) {
      tier = 'low';
    } else if (midMem || midCpu || caps.isSmallMobileViewport) {
      tier = 'medium';
    } else {
      tier = 'high';
    }
  }

  if (tier === 'low') {
    return {
      tier: 'low',
      reduceMotion: effectiveReduceMotion,
      useWebglCard: false,
      useHeavyPackStage: false,
      cardCanvasMaxWidth: 0,
      enableBloomPass: false,
      enableAmbientParticles: false,
      maxParticles: 0,
      enablePrismBeam: false,
      enableFloatingIdle: false,
      enableFlyingStar: false,
    };
  }

  if (tier === 'medium') {
    return {
      tier: 'medium',
      reduceMotion: effectiveReduceMotion,
      useWebglCard: canUseWebgl,
      useHeavyPackStage: true,
      cardCanvasMaxWidth: 720,
      enableBloomPass: false,
      enableAmbientParticles: !effectiveReduceMotion,
      maxParticles: effectiveReduceMotion ? 0 : 18,
      enablePrismBeam: false,
      enableFloatingIdle: !effectiveReduceMotion,
      enableFlyingStar: !effectiveReduceMotion,
    };
  }

  return {
    tier: 'high',
    reduceMotion: effectiveReduceMotion,
    useWebglCard: canUseWebgl,
    useHeavyPackStage: true,
    cardCanvasMaxWidth: 1080,
    enableBloomPass: true,
    enableAmbientParticles: !effectiveReduceMotion,
    maxParticles: effectiveReduceMotion ? 0 : 42,
    enablePrismBeam: !effectiveReduceMotion,
    enableFloatingIdle: !effectiveReduceMotion,
    enableFlyingStar: !effectiveReduceMotion,
  };
}
