import React from 'react';
import { Tabs, useRouter } from 'expo-router';
import { BottomTabBar } from '../../components/BottomTabBar';

/**
 * LIFE PACK V2.1 极简三 Tab 导航架构：今日 / 卡册 / 我的
 * 彻底移除「任务」Tab，不再将生活拆包变成打卡清单。
 */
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
          const targetName = key === 'home' ? 'index' : key;
          const targetRoute = route || (key === 'home' ? '/' : `/${key}`);
          try {
            const targetRouteObj = state?.routes?.find(
              (r: any) => r.name === targetName
            );
            if (targetRouteObj && navigation?.emit && navigation?.navigate) {
              const event = navigation.emit({
                type: 'tabPress',
                target: targetRouteObj.key,
                canPreventDefault: true,
              });
              if (!event?.defaultPrevented) {
                navigation.navigate(targetRouteObj.name, targetRouteObj.params);
                return;
              }
            }
          } catch {
            // fallback to expo-router
          }
          try {
            router.navigate(targetRoute as any);
          } catch (e) {
            console.warn('[TabsLayout] navigate failed:', e);
          }
        };

        return (
          <BottomTabBar
            currentTab={currentKey}
            onSelectTab={navigateToTab}
          />
        );
      }}
    >
      <Tabs.Screen name="index" options={{ title: '今日' }} />
      <Tabs.Screen name="album" options={{ title: '护照' }} />
      <Tabs.Screen name="camera" options={{ title: '拍照' }} />
      <Tabs.Screen name="profile" options={{ title: '我的' }} />
      <Tabs.Screen name="tasks" options={{ href: null }} />
    </Tabs>
  );
}
