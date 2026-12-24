import { useEffect } from 'react';
import { useRouter } from 'expo-router';

/**
 * V2.1 已移除独立任务 Tab：访问旧路径时静默重定向回「今日」主舞台。
 */
export default function LegacyTasksTabRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/(tabs)');
  }, [router]);
  return null;
}
