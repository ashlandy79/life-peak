import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import { useColorScheme } from 'react-native';
import {
  ThemeConfig,
  ThemeColors,
  dayTheme,
  nightTheme,
} from './colors';
import { SettingsRepository } from '../services/SettingsRepository';
import { ThemeMode } from '../types/user';

interface ThemeContextType {
  /** 用户设置值：支持 system（跟随系统）/ day（暖纸白）/ night（柔和深墨蓝） */
  themeMode: ThemeMode;
  /** 实际生效的外观模式 */
  resolvedMode: 'day' | 'night';
  theme: ThemeConfig;
  colors: ThemeColors;
  isDark: boolean;
  bgImage: any;
  statusBarStyle: 'dark' | 'light';
  toggleTheme: () => void;
  setThemeMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  themeMode: 'day',
  resolvedMode: 'day',
  theme: dayTheme,
  colors: dayTheme.colors,
  isDark: false,
  bgImage: dayTheme.bgImage,
  statusBarStyle: 'dark',
  toggleTheme: () => {},
  setThemeMode: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemScheme = useColorScheme();
  const [themeMode, setMode] = useState<ThemeMode>('day');

  useEffect(() => {
    let mounted = true;
    SettingsRepository.getSettings().then((s) => {
      if (mounted && s.themeMode) {
        setMode(s.themeMode);
      }
    });

    const unsubscribe = SettingsRepository.subscribe((s) => {
      if (mounted && s.themeMode) {
        setMode(s.themeMode);
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  const resolvedMode: 'day' | 'night' = useMemo(() => {
    if (themeMode === 'system') {
      return systemScheme === 'dark' ? 'night' : 'day';
    }
    return themeMode;
  }, [themeMode, systemScheme]);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setMode(mode);
    void SettingsRepository.updateSettings({ themeMode: mode });
  }, []);

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = resolvedMode === 'day' ? 'night' : 'day';
    setMode(next);
    void SettingsRepository.updateSettings({ themeMode: next });
  }, [resolvedMode]);

  const themeConfig = resolvedMode === 'day' ? dayTheme : nightTheme;

  const value = useMemo<ThemeContextType>(
    () => ({
      themeMode,
      resolvedMode,
      theme: themeConfig,
      colors: themeConfig.colors,
      isDark: themeConfig.isDark,
      bgImage: themeConfig.bgImage,
      statusBarStyle: themeConfig.statusBarStyle,
      toggleTheme,
      setThemeMode,
    }),
    [themeMode, resolvedMode, themeConfig, toggleTheme, setThemeMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeContextType {
  return useContext(ThemeContext);
}
