import { useEffect } from 'react';
import { useRouter } from 'expo-router';

/**
 * V2.1 已移除旧版独立任务系统：访问历史深链时静默返回今日主舞台。
 */
export default function LegacyTaskDetailRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/(tabs)');
  }, [router]);
  return null;
}
