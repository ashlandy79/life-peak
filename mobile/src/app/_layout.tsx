import React, { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StyleSheet } from 'react-native';
import { ThemeProvider, useTheme } from '../theme/ThemeContext';
import { DesktopWebStyles } from '../components/DesktopWebStyles';
import { FluidNoticeHost } from '../components/motion/FluidNoticeHost';
import { AppleInvitesSplash } from '../components/AppleInvitesSplash';
import { SplashState } from '../services/SplashState';

function RootNav() {
  const { colors, statusBarStyle } = useTheme();

  return (
    <>
      <StatusBar style={statusBarStyle} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="pack/[packId]"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="pack/opening"
          options={{
            headerShown: false,
            animation: 'fade',
          }}
        />
        <Stack.Screen
          name="draw/reveal"
          options={{
            headerShown: false,
            animation: 'fade',
          }}
        />
        <Stack.Screen
          name="task/[taskId]"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="task/complete/[instanceId]"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="memory/[instanceId]"
          options={{
            headerShown: false,
            presentation: 'modal',
          }}
        />
        <Stack.Screen
          name="card/[instanceId]"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="share/[shareId]"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="settings"
          options={{ headerShown: false }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [splashVisible, setSplashVisible] = useState<boolean>(() =>
    SplashState.shouldShowOnColdStart()
  );

  useEffect(() => {
    return SplashState.subscribe((next) => setSplashVisible(next));
  }, []);

  return (
    <GestureHandlerRootView style={styles.container}>
      <DesktopWebStyles />
      <SafeAreaProvider>
        <ThemeProvider>
          <RootNav />
          <FluidNoticeHost />
          <AppleInvitesSplash
            visible={splashVisible}
            onDismiss={() => SplashState.dismiss()}
          />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
