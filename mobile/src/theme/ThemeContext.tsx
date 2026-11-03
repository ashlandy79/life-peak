import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import {
  ThemeConfig,
  ThemeColors,
  dayTheme,
  nightTheme,
} from './colors';
import { SettingsRepository } from '../services/SettingsRepository';
import { ThemeMode } from '../types/user';

interface ThemeContextType {
  themeMode: ThemeMode;
  theme: ThemeConfig;
  colors: ThemeColors;
  isDark: boolean;
  bgImage: any;
  statusBarStyle: 'dark' | 'light';
  toggleTheme: () => void;
  setThemeMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  themeMode: 'night',
  theme: nightTheme,
  colors: nightTheme.colors,
  isDark: true,
  bgImage: nightTheme.bgImage,
  statusBarStyle: 'light',
  toggleTheme: () => {},
  setThemeMode: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [themeMode, setMode] = useState<ThemeMode>('night');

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

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setMode(mode);
    void SettingsRepository.updateSettings({ themeMode: mode });
  }, []);

  const toggleTheme = useCallback(() => {
    setMode((prev) => {
      const next = prev === 'day' ? 'night' : 'day';
      void SettingsRepository.updateSettings({ themeMode: next });
      return next;
    });
  }, []);

  const themeConfig = themeMode === 'day' ? dayTheme : nightTheme;

  const value = useMemo<ThemeContextType>(() => ({
    themeMode,
    theme: themeConfig,
    colors: themeConfig.colors,
    isDark: themeConfig.isDark,
    bgImage: themeConfig.bgImage,
    statusBarStyle: themeConfig.statusBarStyle,
    toggleTheme,
    setThemeMode,
  }), [themeMode, themeConfig, toggleTheme, setThemeMode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeContextType {
  return useContext(ThemeContext);
}
