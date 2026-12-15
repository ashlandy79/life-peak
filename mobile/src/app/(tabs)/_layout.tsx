import React from 'react';
import { Tabs, useRouter } from 'expo-router';
import { BottomTabBar } from '../../components/BottomTabBar';
import { DockCoordinationService } from '../../services/DockCoordinationService';

export default function TabsLayout() {
  const router = useRouter();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
      }}
      tabBar={(props: any) => {
        const { navigation, state } = props;
        const currentRouteName = state?.routes?.[state?.index]?.name || 'index';
        const currentKey = currentRouteName === 'index' ? 'home' : currentRouteName;

        const navigateToTab = (key: string, route: string) => {
          const targetRoute = route || (key === 'home' ? '/' : `/${key}`);
          try {
            if (navigation && typeof navigation.navigate === 'function') {
              navigation.navigate(key === 'home' ? 'index' : key);
              return;
            }
          } catch {
            // 回退到 router.navigate
          }
          try {
            router.navigate(targetRoute as any);
          } catch (e) {
            console.warn('[TabsLayout] router.navigate failed:', e);
          }
        };

        return (
          <BottomTabBar
            currentTab={currentKey}
            onPressPrimaryAction={() => {
              // 源自参考视频 05 · Dock with Action：无论在哪个标签页，点右端主圆钮均回首页顶并展开不压暗手账/抽包面板
              if (currentKey !== 'home') {
                navigateToTab('home', '/');
              }
              setTimeout(() => {
                DockCoordinationService.triggerHomeQuickAction();
              }, currentKey === 'home' ? 0 : 120);
            }}
            onSelectTab={navigateToTab}
          />
        );
      }}
    >
      <Tabs.Screen name="index" options={{ title: '今日' }} />
      <Tabs.Screen name="album" options={{ title: '卡册' }} />
      <Tabs.Screen name="profile" options={{ title: '我的' }} />
    </Tabs>
  );
}
