import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StyleSheet } from 'react-native';
import { ThemeProvider, useTheme } from '../theme/ThemeContext';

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

import { DesktopWebStyles } from '../components/DesktopWebStyles';
import { FluidNoticeHost } from '../components/motion/FluidNoticeHost';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.container}>
      <DesktopWebStyles />
      <SafeAreaProvider>
        <ThemeProvider>
          <RootNav />
          <FluidNoticeHost />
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
