import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Path, Circle, Rect, Ellipse, G, Polygon } from 'react-native-svg';

export type IpCompanionId = 'lanmei' | 'yunmeng' | 'molo' | 'shuidi';

export interface IpCompanionMeta {
  id: IpCompanionId;
  name: string;
  enName: string;
  tagline: string;
  accent: string;
  heroLightBg: string;
  heroLightBlob: string;
  heroDarkBg: string;
  heroDarkBlob: string;
  stickerSource: any;
  defaultMiniSticker: LifeStickerId;
}

export const IP_COMPANIONS: IpCompanionMeta[] = [
  {
    id: 'lanmei',
    name: '蓝莓',
    enName: 'Lanmei',
    tagline: '冷幽默观察员 · 陪你拆开生活小反转',
    accent: '#6366F1',
    heroLightBg: '#DCEBFF',
    heroLightBlob: '#F8E39A',
    heroDarkBg: '#131A2E',
    heroDarkBlob: '#273056',
    stickerSource: require('../../assets/stickers/ip_lanmei.png'),
    defaultMiniSticker: 'boba',
  },
  {
    id: 'yunmeng',
    name: '云梦',
    enName: 'Yunmeng',
    tagline: '云朵造梦家 · 把疲惫打包进柔软云端',
    accent: '#A855F7',
    heroLightBg: '#EFE5FF',
    heroLightBlob: '#FBD3E9',
    heroDarkBg: '#1D152C',
    heroDarkBlob: '#372357',
    stickerSource: require('../../assets/stickers/ip_yunmeng.png'),
    defaultMiniSticker: 'lantern',
  },
  {
    id: 'molo',
    name: '蘑乐',
    enName: 'Molo',
    tagline: '松弛漫游者 · 慢悠悠发现街角奇遇',
    accent: '#0EA5E9',
    heroLightBg: '#DBF4FF',
    heroLightBlob: '#FFF0B8',
    heroDarkBg: '#10212E',
    heroDarkBlob: '#1D3C54',
    stickerSource: require('../../assets/stickers/ip_molo.png'),
    defaultMiniSticker: 'clover',
  },
  {
    id: 'shuidi',
    name: '水滴',
    enName: 'Shuidi',
    tagline: '清透倾听者 · 收集雨声与安静微光',
    accent: '#06B6D4',
    heroLightBg: '#DFF7F5',
    heroLightBlob: '#D9ECFF',
    heroDarkBg: '#0E2026',
    heroDarkBlob: '#193C47',
    stickerSource: require('../../assets/stickers/ip_shuidi.png'),
    defaultMiniSticker: 'umbrella',
  },
];

export function getIpCompanion(id?: string): IpCompanionMeta {
  return IP_COMPANIONS.find((c) => c.id === id) || IP_COMPANIONS[0];
}

export type LifeStickerId =
  | 'boba'
  | 'holopack'
  | 'lantern'
  | 'coffee'
  | 'polaroid'
  | 'umbrella'
  | 'sunset'
  | 'clover'
  | 'notebook'
  | 'icecream'
  | 'camping'
  | 'vinyl';

export interface LifeStickerMeta {
  id: LifeStickerId;
  label: string;
  orbColorLight: string;
  orbColorDark: string;
  accent: string;
}

export const LIFE_STICKERS: LifeStickerMeta[] = [
  { id: 'boba', label: '珍珠奶茶', orbColorLight: '#FDE7F3', orbColorDark: '#3A2134', accent: '#EC4899' },
  { id: 'holopack', label: '闪卡盲袋', orbColorLight: '#E0F2FE', orbColorDark: '#172E42', accent: '#38BDF8' },
  { id: 'lantern', label: '许愿天灯', orbColorLight: '#FEF3C7', orbColorDark: '#3B2D17', accent: '#F59E0B' },
  { id: 'coffee', label: '街角拿铁', orbColorLight: '#F5E8DC', orbColorDark: '#35261D', accent: '#B45309' },
  { id: 'polaroid', label: '拍立得', orbColorLight: '#EDE9FE', orbColorDark: '#2A2242', accent: '#8B5CF6' },
  { id: 'umbrella', label: '听雨伞', orbColorLight: '#CFFAFE', orbColorDark: '#14333C', accent: '#06B6D4' },
  { id: 'sunset', label: '落日云', orbColorLight: '#FFEDD5', orbColorDark: '#3D2418', accent: '#FB923C' },
  { id: 'clover', label: '四叶草', orbColorLight: '#DCFCE7', orbColorDark: '#173624', accent: '#22C55E' },
  { id: 'notebook', label: '手账本', orbColorLight: '#FCE7F3', orbColorDark: '#361F2D', accent: '#F472B6' },
  { id: 'icecream', label: '甜筒日', orbColorLight: '#FEF9C3', orbColorDark: '#393218', accent: '#EAB308' },
  { id: 'camping', label: '星空帐篷', orbColorLight: '#E0E7FF', orbColorDark: '#1E2547', accent: '#6366F1' },
  { id: 'vinyl', label: '黑胶唱片', orbColorLight: '#F1F5F9', orbColorDark: '#23293A', accent: '#94A3B8' },
];

export function getLifeStickerMeta(id?: string): LifeStickerMeta {
  return LIFE_STICKERS.find((s) => s.id === id) || LIFE_STICKERS[0];
}

/**
 * 12 枚手绘风白边模切 SVG 收藏贴纸（替代视频中的生活贴纸，用于头图浮标、7 天情绪条与 5 周手账月历）
 */
export const LifeStickerSvg: React.FC<{
  stickerId: LifeStickerId;
  size?: number;
}> = ({ stickerId, size = 34 }) => {
  switch (stickerId) {
    case 'boba':
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Circle cx="24" cy="24" r="21" fill="#FFFFFF" opacity="0.96" />
          <Path d="M26 7L29 15" stroke="#FB7185" strokeWidth="3.5" strokeLinecap="round" />
          <Path d="M15 16H33L30.5 38C30.2 39.6 28.9 40.5 27.3 40.5H20.7C19.1 40.5 17.8 39.6 17.5 38L15 16Z" fill="#FDE68A" stroke="#78350F" strokeWidth="2" strokeLinejoin="round" />
          <Path d="M14 16C14 13.8 18.5 12 24 12C29.5 12 34 13.8 34 16H14Z" fill="#FEF3C7" stroke="#78350F" strokeWidth="2" strokeLinejoin="round" />
          <Circle cx="20.5" cy="34.5" r="2.1" fill="#451A03" />
          <Circle cx="25.5" cy="35.5" r="2.1" fill="#451A03" />
          <Circle cx="28" cy="31.5" r="1.9" fill="#451A03" />
          <Circle cx="21.5" cy="25" r="1.3" fill="#451A03" />
          <Circle cx="26.5" cy="25" r="1.3" fill="#451A03" />
          <Path d="M22.8 27.3C23.5 28.2 24.5 28.2 25.2 27.3" stroke="#451A03" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        </Svg>
      );
    case 'holopack':
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Circle cx="24" cy="24" r="21" fill="#FFFFFF" opacity="0.96" />
          <Rect x="13" y="10" width="22" height="28" rx="4.5" fill="#7DD3FC" stroke="#0C4A6E" strokeWidth="2" />
          <Path d="M13 15H35" stroke="#0C4A6E" strokeWidth="1.8" strokeDasharray="3 2" />
          <Polygon points="24,18 26.2,23.2 31.5,25.5 26.2,27.8 24,33 21.8,27.8 16.5,25.5 21.8,23.2" fill="#FEF08A" stroke="#0C4A6E" strokeWidth="1.4" strokeLinejoin="round" />
        </Svg>
      );
    case 'lantern':
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Circle cx="24" cy="24" r="21" fill="#FFFFFF" opacity="0.96" />
          <Path d="M15 18C15 12.5 19 9 24 9C29 9 33 12.5 33 18L30 33H18L15 18Z" fill="#FBBF24" stroke="#92400E" strokeWidth="2" strokeLinejoin="round" />
          <Ellipse cx="24" cy="23" rx="5.5" ry="6.5" fill="#FEF3C7" opacity="0.85" />
          <Rect x="19" y="33" width="10" height="3.5" rx="1.5" fill="#92400E" />
          <Circle cx="13" cy="12" r="1.5" fill="#F59E0B" />
          <Circle cx="36" cy="14" r="1.3" fill="#F59E0B" />
        </Svg>
      );
    case 'coffee':
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Circle cx="24" cy="24" r="21" fill="#FFFFFF" opacity="0.96" />
          <Path d="M19 11C19 9 21 9 21 11M25 10C25 8 27 8 27 10" stroke="#A16207" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <Path d="M13 17H31V29C31 33.4 27.4 37 23 37H21C16.6 37 13 33.4 13 29V17Z" fill="#D97706" stroke="#451A03" strokeWidth="2" strokeLinejoin="round" />
          <Path d="M31 20H34.5C36.4 20 38 21.6 38 23.5C38 25.4 36.4 27 34.5 27H31" stroke="#451A03" strokeWidth="2" fill="none" />
          <Path d="M19 25C19 23.8 20.5 23.2 22 24.8C23.5 23.2 25 23.8 25 25C25 27 22 28.8 22 28.8C22 28.8 19 27 19 25Z" fill="#FEF3C7" />
        </Svg>
      );
    case 'polaroid':
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Circle cx="24" cy="24" r="21" fill="#FFFFFF" opacity="0.96" />
          <Rect x="11" y="13" width="26" height="22" rx="4.5" fill="#C4B5FD" stroke="#4C1D95" strokeWidth="2" />
          <Circle cx="24" cy="24" r="6" fill="#EDE9FE" stroke="#4C1D95" strokeWidth="2" />
          <Circle cx="24" cy="24" r="2.6" fill="#4C1D95" />
          <Circle cx="32" cy="18" r="1.8" fill="#FDE047" />
          <Path d="M14 29H18" stroke="#F472B6" strokeWidth="2.5" strokeLinecap="round" />
        </Svg>
      );
    case 'umbrella':
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Circle cx="24" cy="24" r="21" fill="#FFFFFF" opacity="0.96" />
          <Path d="M10 24C10 16.3 16.3 11 24 11C31.7 11 38 16.3 38 24H10Z" fill="#67E8F9" stroke="#155E75" strokeWidth="2" strokeLinejoin="round" />
          <Path d="M24 11V34C24 36.2 25.8 37.5 27.5 37.5C29.2 37.5 30.2 36.4 30.2 35" stroke="#155E75" strokeWidth="2.1" strokeLinecap="round" fill="none" />
          <Circle cx="16" cy="30" r="1.4" fill="#38BDF8" />
          <Circle cx="32" cy="31" r="1.4" fill="#38BDF8" />
        </Svg>
      );
    case 'sunset':
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Circle cx="24" cy="24" r="21" fill="#FFFFFF" opacity="0.96" />
          <Circle cx="26" cy="20" r="7.5" fill="#FB923C" stroke="#9A3412" strokeWidth="2" />
          <Path d="M12 31C12 27.8 14.5 25.5 17.5 25.5C18.5 23 21 21.5 23.8 21.5C27.4 21.5 30.3 24 30.8 27.4C33 27.7 34.8 29.4 34.8 31.6C34.8 33.8 33 35.5 30.8 35.5H16C13.8 35.5 12 33.5 12 31Z" fill="#FED7AA" stroke="#9A3412" strokeWidth="2" strokeLinejoin="round" />
        </Svg>
      );
    case 'clover':
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Circle cx="24" cy="24" r="21" fill="#FFFFFF" opacity="0.96" />
          <Circle cx="20" cy="18" r="5.5" fill="#86EFAC" stroke="#166534" strokeWidth="2" />
          <Circle cx="28" cy="18" r="5.5" fill="#4ADE80" stroke="#166534" strokeWidth="2" />
          <Circle cx="20" cy="26" r="5.5" fill="#4ADE80" stroke="#166534" strokeWidth="2" />
          <Circle cx="28" cy="26" r="5.5" fill="#86EFAC" stroke="#166534" strokeWidth="2" />
          <Path d="M24 28V38.5" stroke="#166534" strokeWidth="2.4" strokeLinecap="round" />
        </Svg>
      );
    case 'notebook':
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Circle cx="24" cy="24" r="21" fill="#FFFFFF" opacity="0.96" />
          <Rect x="13" y="11" width="22" height="26" rx="3.5" fill="#FBCFE8" stroke="#831843" strokeWidth="2" />
          <Path d="M18 11V37" stroke="#831843" strokeWidth="1.8" />
          <Path d="M22 19H30M22 24H29M22 29H27" stroke="#9D174D" strokeWidth="2" strokeLinecap="round" />
        </Svg>
      );
    case 'icecream':
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Circle cx="24" cy="24" r="21" fill="#FFFFFF" opacity="0.96" />
          <Polygon points="17,24 31,24 24,39" fill="#FCD34D" stroke="#92400E" strokeWidth="2" strokeLinejoin="round" />
          <Circle cx="24" cy="18.5" r="7.5" fill="#F9A8D4" stroke="#831843" strokeWidth="2" />
          <Circle cx="21" cy="16.5" r="1.4" fill="#FFFFFF" />
        </Svg>
      );
    case 'camping':
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Circle cx="24" cy="24" r="21" fill="#FFFFFF" opacity="0.96" />
          <Polygon points="24,13 37,35 11,35" fill="#A5B4FC" stroke="#312E81" strokeWidth="2" strokeLinejoin="round" />
          <Polygon points="24,23 29.5,35 18.5,35" fill="#FEF08A" stroke="#312E81" strokeWidth="1.8" strokeLinejoin="round" />
          <Circle cx="33" cy="15" r="2.2" fill="#FDE047" />
        </Svg>
      );
    case 'vinyl':
    default:
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Circle cx="24" cy="24" r="21" fill="#FFFFFF" opacity="0.96" />
          <Circle cx="24" cy="24" r="13.5" fill="#1E293B" stroke="#0F172A" strokeWidth="2" />
          <Circle cx="24" cy="24" r="9" fill="none" stroke="#475569" strokeWidth="1" />
          <Circle cx="24" cy="24" r="4.8" fill="#F472B6" />
          <Circle cx="24" cy="24" r="1.6" fill="#FFFFFF" />
        </Svg>
      );
  }
};

/**
 * 模切角色贴纸组件：渲染 LIFE PACK 四大官方 IP 透明白边贴纸
 */
export const IpMascotSticker: React.FC<{
  companionId: IpCompanionId;
  size?: number;
  style?: any;
}> = ({ companionId, size = 132, style }) => {
  const meta = getIpCompanion(companionId);
  return (
    <View style={[styles.mascotWrap, { width: size, height: size }, style]}>
      <Image
        source={meta.stickerSource}
        style={styles.mascotImg}
        contentFit="contain"
        transition={220}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  mascotWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascotImg: {
    width: '100%',
    height: '100%',
  },
});
