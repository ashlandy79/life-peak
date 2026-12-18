import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import {
  DEFAULT_USER_SETTINGS,
  SettingsRepository,
} from '../services/SettingsRepository';
import {
  detectDeviceCapabilities,
  getWebglContextLostCount,
  resolveRenderTier,
  type RenderTierConfig,
} from '../services/RenderTierService';
import type { RenderQualityMode } from '../types/user';

export interface MotionAndRenderState {
  renderQualityMode: RenderQualityMode;
  reduceMotion: boolean;
  renderConfig: RenderTierConfig;
  effectiveTier: RenderTierConfig['tier'];
}

export function useMotionAndRender(): MotionAndRenderState {
  const [renderQualityMode, setRenderQualityMode] = useState<RenderQualityMode>(
    DEFAULT_USER_SETTINGS.renderQuality
  );
  const [userReduceMotion, setUserReduceMotion] = useState<boolean>(
    DEFAULT_USER_SETTINGS.reduceMotion
  );
  const [systemReduceMotion, setSystemReduceMotion] = useState<boolean>(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.matchMedia) {
      try {
        return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      } catch {
        return false;
      }
    }
    return false;
  });

  useEffect(() => {
    let active = true;

    SettingsRepository.getSettings().then((s) => {
      if (!active) return;
      setRenderQualityMode(s.renderQuality || 'auto');
      setUserReduceMotion(Boolean(s.reduceMotion));
    });

    const unsubSettings = SettingsRepository.subscribe((s) => {
      if (!active) return;
      setRenderQualityMode(s.renderQuality || 'auto');
      setUserReduceMotion(Boolean(s.reduceMotion));
    });

    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.matchMedia) {
      const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
      const onChange = (e: MediaQueryListEvent) => {
        if (active) setSystemReduceMotion(Boolean(e.matches));
      };
      try {
        mql.addEventListener?.('change', onChange);
      } catch {
        // Safari fallback
        (mql as any).addListener?.(onChange);
      }
      return () => {
        active = false;
        unsubSettings();
        try {
          mql.removeEventListener?.('change', onChange);
        } catch {
          (mql as any).removeListener?.(onChange);
        }
      };
    }

    // Native OS Reduced Motion listener
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setSystemReduceMotion(Boolean(enabled));
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (enabled) => {
      if (active) setSystemReduceMotion(Boolean(enabled));
    });

    return () => {
      active = false;
      unsubSettings();
      sub?.remove?.();
    };
  }, []);

  const renderConfig = useMemo(() => {
    const caps = detectDeviceCapabilities(systemReduceMotion);
    return resolveRenderTier(
      renderQualityMode,
      caps,
      userReduceMotion,
      getWebglContextLostCount()
    );
  }, [renderQualityMode, userReduceMotion, systemReduceMotion]);

  return {
    renderQualityMode,
    reduceMotion: renderConfig.reduceMotion,
    renderConfig,
    effectiveTier: renderConfig.tier,
  };
}
