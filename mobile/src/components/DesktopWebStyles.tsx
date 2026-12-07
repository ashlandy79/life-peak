import React from 'react';
import { Platform } from 'react-native';

/**
 * 仅在 Web/PC 端注入桌面体验优化样式：
 * 1. 细腻的暗/浅通用滚动条，避免 Windows 默认粗滚动条破坏精致展柜氛围
 * 2. 禁止页面边缘橡皮筋回弹与横向溢出
 * 3. 平滑字体渲染与卡片网格悬停微抬升效果
 */
export const DesktopWebStyles: React.FC = () => {
  if (Platform.OS !== 'web') return null;

  return (
    <style
      dangerouslySetInnerHTML={{
        __html: `
          html, body, #root {
            overscroll-behavior: none;
            -webkit-font-smoothing: antialiased;
            -moz-osx-font-smoothing: grayscale;
          }

          * {
            scrollbar-width: thin;
            scrollbar-color: rgba(148, 163, 184, 0.35) transparent;
          }

          *::-webkit-scrollbar {
            width: 6px;
            height: 6px;
          }

          *::-webkit-scrollbar-track {
            background: transparent;
          }

          *::-webkit-scrollbar-thumb {
            background: rgba(148, 163, 184, 0.35);
            border-radius: 999px;
          }

          *::-webkit-scrollbar-thumb:hover {
            background: rgba(148, 163, 184, 0.6);
          }

          .album-card-hover {
            transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 220ms ease;
          }

          @media (hover: hover) {
            .album-card-hover:hover {
              transform: translateY(-4px);
            }
          }

          .fluid-notice-glass {
            backdrop-filter: blur(20px) saturate(180%);
            -webkit-backdrop-filter: blur(20px) saturate(180%);
          }

          .elastic-iridescent {
            box-shadow: 0 0 0 1px rgba(124, 232, 255, 0.35), 0 0 14px rgba(192, 132, 252, 0.25);
          }

          .arc-glass-sheen {
            background: linear-gradient(105deg, transparent 35%, rgba(255, 255, 255, 0.28) 50%, transparent 65%);
          }
        `,
      }}
    />
  );
};
