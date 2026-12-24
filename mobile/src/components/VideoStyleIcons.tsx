import React from 'react';
import Svg, { Path, Circle, Rect, Line, G } from 'react-native-svg';

type WeatherType = 'sunny' | 'cloudy' | 'rainy' | 'windy' | 'snowy';
type MoodType = 'happy' | 'curious' | 'calm' | 'tired' | 'anxious';

interface GlyphProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
  filled?: boolean;
}

/**
 * 统一高精度线条图标系统（参考 Lucide / Phosphor 几何光学网格，完美适配浅/暗双主题）
 */
export const WeatherGlyph: React.FC<{
  weather: WeatherType;
  size?: number;
  color?: string;
}> = ({ weather, size = 16, color = '#F4F6FA' }) => {
  switch (weather) {
    case 'sunny':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx="12" cy="12" r="4.5" stroke={color} strokeWidth="2" />
          <Path
            d="M12 2.5V4.5M12 19.5V21.5M4.5 12H2.5M21.5 12H19.5M5.3 5.3L6.7 6.7M17.3 17.3L18.7 18.7M18.7 5.3L17.3 6.7M6.7 17.3L5.3 18.7"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </Svg>
      );
    case 'cloudy':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M17.5 19H7.2C4.9 19 3 17.2 3 14.9C3 12.8 4.6 11.1 6.7 10.9C7.4 8.1 9.9 6 13 6C16.5 6 19.4 8.8 19.5 12.3C20.9 12.8 22 14.1 22 15.7C22 17.5 20.5 19 18.7 19H17.5Z"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'rainy':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M16.5 15H7.2C5.1 15 3.5 13.4 3.5 11.3C3.5 9.5 4.8 8 6.6 7.7C7.3 5.5 9.4 4 11.8 4C14.8 4 17.2 6.3 17.4 9.2C19.2 9.5 20.5 11 20.5 12.8C20.5 14 19.4 15 18 15H16.5Z"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M8.5 18.2L7.5 20.6M12.5 18.2L11.5 20.6M16.5 18.2L15.5 20.6"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </Svg>
      );
    case 'windy':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M3 8.5H14.5C16.2 8.5 17.5 7.2 17.5 5.6C17.5 4.1 16.3 3 14.8 3C13.6 3 12.6 3.7 12.3 4.8"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <Path
            d="M3 13H18.5C20.1 13 21.5 14.3 21.5 15.9C21.5 17.5 20.1 18.8 18.5 18.8C17.2 18.8 16.2 18 15.8 16.9"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <Path
            d="M3 17.5H10.5"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </Svg>
      );
    case 'snowy':
    default:
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 3V21M4.2 7.5L19.8 16.5M19.8 7.5L4.2 16.5"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <Path
            d="M10 5L12 6.8L14 5M10 19L12 17.2L14 19"
            stroke={color}
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
  }
};

/**
 * 参考视频 02 · 极简线条情绪小圆脸（暗面板圆形按钮内使用，选中时反白高对比）
 */
export const MoodFaceGlyph: React.FC<{
  mood: MoodType;
  size?: number;
  color?: string;
}> = ({ mood, size = 22, color = '#1A1E2B' }) => {
  switch (mood) {
    case 'happy':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M7.5 10.2C8 9 9.5 9 10 10.2M14 10.2C14.5 9 16 9 16.5 10.2"
            stroke={color}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <Path
            d="M8.5 14.5C9.5 16.4 14.5 16.4 15.5 14.5"
            stroke={color}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </Svg>
      );
    case 'curious':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx="8.8" cy="10" r="1.4" fill={color} />
          <Circle cx="15.2" cy="10" r="1.4" fill={color} />
          <Path
            d="M9.6 15C10.5 15.9 11.4 15.9 12 15.1C12.6 15.9 13.5 15.9 14.4 15"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'calm':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M7.5 10.2H10.2M13.8 10.2H16.5" stroke={color} strokeWidth="2.1" strokeLinecap="round" />
          <Path d="M9.2 14.8C10.6 15.8 13.4 15.8 14.8 14.8" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </Svg>
      );
    case 'tired':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M7.2 10.8L10.2 9.6M16.8 10.8L13.8 9.6" stroke={color} strokeWidth="2" strokeLinecap="round" />
          <Path d="M9.2 15.2H14.8" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </Svg>
      );
    case 'anxious':
    default:
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx="8.8" cy="10.2" r="1.35" fill={color} />
          <Circle cx="15.2" cy="10.2" r="1.35" fill={color} />
          <Path
            d="M9 15.8C10.4 14.3 13.6 14.3 15 15.8"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </Svg>
      );
  }
};

export const GridAppsGlyph: React.FC<GlyphProps> = ({ size = 18, color = '#FFFFFF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="4" y="4" width="6.5" height="6.5" rx="2" stroke={color} strokeWidth="2" />
    <Rect x="13.5" y="4" width="6.5" height="6.5" rx="2" stroke={color} strokeWidth="2" />
    <Rect x="4" y="13.5" width="6.5" height="6.5" rx="2" stroke={color} strokeWidth="2" />
    <Rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2" stroke={color} strokeWidth="2" />
  </Svg>
);

export const ArrowRightGlyph: React.FC<GlyphProps> = ({ size = 18, color = '#FFFFFF', strokeWidth = 2.2 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M5 12H19M13.5 6.5L19 12L13.5 17.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const ArrowUpRightGlyph: React.FC<GlyphProps> = ({ size = 16, color = '#FFFFFF', strokeWidth = 2.2 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M7 17L17 7M9 7H17V15" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const ChevronLeftGlyph: React.FC<GlyphProps> = ({ size = 18, color = '#FFFFFF', strokeWidth = 2.2 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M14.5 6.5L9 12L14.5 17.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const ChevronRightGlyph: React.FC<GlyphProps> = ({ size = 18, color = '#FFFFFF', strokeWidth = 2.2 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M9.5 6.5L15 12L9.5 17.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const CloseGlyph: React.FC<GlyphProps> = ({ size = 16, color = '#FFFFFF', strokeWidth = 2.2 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
  </Svg>
);

export const PlusGlyph: React.FC<GlyphProps> = ({ size = 16, color = '#FFFFFF', strokeWidth = 2.2 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M12 5V19M5 12H19" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
  </Svg>
);

export const SparkleGlyph: React.FC<GlyphProps> = ({ size = 18, color = '#FFFFFF', filled = true }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 2.5L14.4 9.6L21.5 12L14.4 14.4L12 21.5L9.6 14.4L2.5 12L9.6 9.6L12 2.5Z"
      fill={filled ? color : 'none'}
      stroke={color}
      strokeWidth={filled ? '1' : '2'}
      strokeLinejoin="round"
    />
  </Svg>
);

export const PenEditGlyph: React.FC<GlyphProps> = ({ size = 16, color = '#FFFFFF', strokeWidth = 2 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M16.5 3.5L20.5 7.5L8 20H4V16L16.5 3.5Z"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const LayersGlyph: React.FC<GlyphProps> = ({ size = 17, color = '#FFFFFF', strokeWidth = 2 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M12 3L21 8L12 13L3 8L12 3Z" stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" />
    <Path d="M3 13L12 18L21 13" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M3 17.5L12 22L21 17.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const CalendarGridGlyph: React.FC<GlyphProps> = ({ size = 18, color = '#FFFFFF', strokeWidth = 2 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="3.5" y="5" width="17" height="15.5" rx="3" stroke={color} strokeWidth={strokeWidth} />
    <Path d="M8 3V6.5M16 3V6.5M3.5 10H20.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    <Circle cx="8.5" cy="14.5" r="1.2" fill={color} />
    <Circle cx="12" cy="14.5" r="1.2" fill={color} />
    <Circle cx="15.5" cy="14.5" r="1.2" fill={color} />
  </Svg>
);

export const SwapStickerGlyph: React.FC<GlyphProps> = ({ size = 15, color = '#FFFFFF', strokeWidth = 2 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M17 3L21 7L17 11" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M3 11V9C3 7.9 3.9 7 5 7H21" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    <Path d="M7 21L3 17L7 13" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M21 13V15C21 16.1 20.1 17 19 17H3" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
  </Svg>
);

export const FlameStreakGlyph: React.FC<GlyphProps> = ({ size = 15, color = '#F59E0B' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12.5 2.5C12.5 2.5 17.5 6.8 17.5 12.2C17.5 16.2 14.9 19.5 12 20.5C9.1 19.5 6.5 16.2 6.5 12.5C6.5 10.1 7.8 7.8 9.2 6.5C9.2 8.2 10.2 9.4 11.2 9.4C10.8 6.8 11.4 4.3 12.5 2.5Z"
      fill={color}
      stroke={color}
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  </Svg>
);

export const SlidersGlyph: React.FC<GlyphProps> = ({ size = 16, color = '#FFFFFF', strokeWidth = 2 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Line x1="4" y1="7" x2="20" y2="7" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    <Circle cx="9" cy="7" r="2.2" fill={color} />
    <Line x1="4" y1="17" x2="20" y2="17" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    <Circle cx="15" cy="17" r="2.2" fill={color} />
  </Svg>
);
