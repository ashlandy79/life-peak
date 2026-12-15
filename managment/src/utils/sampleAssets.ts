import { DEFAULT_LIFE_SEAL_META } from '../core/parameters';
import { renderLifeSealUiLayer } from './lifeSealUiRenderer';

export interface SampleCardBundle {
  size: [number, number];
  backgroundUrl: string;
  subjectUrl: string;
  uiUrl: string;
  structureUrl: string;
  backUrl: string;
}

let cachedBundlePromise: Promise<SampleCardBundle> | null = null;

/**
 * 单例缓存的示例卡片资产包：
 * 避免每次组件挂载或切换状态重复创建离屏 Canvas 与重绘默认 UI 贴图。
 */
export function generateSampleCardBundleAsync(): Promise<SampleCardBundle> {
  if (!cachedBundlePromise) {
    const width = 1080;
    const height = 1440;
    cachedBundlePromise = renderLifeSealUiLayer(
      DEFAULT_LIFE_SEAL_META,
      'pearl-blue',
      [width, height]
    )
      .then((uiUrl) => ({
        size: [width, height] as [number, number],
        backgroundUrl: '/forest_bg.jpg',
        subjectUrl: '/link_subject.png',
        uiUrl,
        structureUrl: '/link_subject.png',
        backUrl: '/back.png',
      }))
      .catch((err) => {
        cachedBundlePromise = null;
        throw err;
      });
  }
  return cachedBundlePromise;
}
