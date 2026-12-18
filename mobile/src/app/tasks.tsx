import React from 'react';
import { Redirect } from 'expo-router';

/**
 * 兼容重定向：原独立 /tasks 路由已按 V1.0 方案收编至 4 个一级 Tab 中的「任务」页
 */
export default function LegacyTasksRedirect() {
  return <Redirect href={'/(tabs)/tasks' as any} />;
}
