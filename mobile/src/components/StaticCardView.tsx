import React from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { Image } from 'expo-image';
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  RadialGradient,
  Stop,
  Circle,
  Path,
} from 'react-native-svg';
import {
  EVENT_MATERIAL_STYLES,
  SEASONAL_MATERIAL_STYLE,
  type CardDefinition,
} from '../types/card';
import {
  MINDSTONE_SWIRL_PATH,
  STAR4_CONCAVE_PATH,
} from '../utils/mindstoneVectors';

interface StaticCardViewProps {
  card?: CardDefinition | null;
  width?: number;
  height?: number;
  isSealed?: boolean;
  /** 未收藏卡牌：呈现素材库/卡牌同款云旋雾银卡背（严禁剧透原画） */
  isMysteryPlaceholder?: boolean;
  compact?: boolean;
  style?: any;
}

/**
 * LIFE PACK V4.0 — 1:1 复刻素材库/卡牌（mymind MindStone）实体收藏卡组件
 * - 正面：温润白瓷外框（限定卡深渊暗釉冷箔）、左上圆弧星标印章、居中优雅衬线名、底部正中立体 3D 晶体灵珠与 4 颗凹星元信息栏；
 * - 未收藏占位：1:1 复刻霜银同心云旋卡背 + 中心星轨徽章。
 */
export const StaticCardView: React.FC<StaticCardViewProps> = ({
  card,
  width = 240,
  height = 320,
  isSealed = false,
  isMysteryPlaceholder = false,
  compact = false,
  style,
}) => {
  const safeW = Math.max(48, Math.round(Number.isFinite(width) ? width : 240));
  const safeH = Math.max(64, Math.round(Number.isFinite(height) ? height : 320));

  const isSeasonal = card?.editionType === 'seasonal';
  const catStyle =
    EVENT_MATERIAL_STYLES[card?.eventCategory || 'self'] ||
    EVENT_MATERIAL_STYLES.self;

  const isDarkShell = isSeasonal && !isMysteryPlaceholder;
  const shellBg = isMysteryPlaceholder
    ? '#EDF2F8'
    : isDarkShell
    ? '#14192E'
    : '#F7F9FC';

  const orbMid = isSeasonal ? '#818CF8' : catStyle.accentHex || '#B517FF';
  const orbDeep = isSeasonal ? '#312E81' : '#7A00D4';
  const inkMeta = isDarkShell ? 'rgba(226,232,240,0.78)' : '#6C7688';
  const inkCredit = isDarkShell ? 'rgba(203,213,225,0.48)' : '#A1AAB8';

  const isTight = compact || safeW < 168;
  const pad = isTight ? 5 : Math.max(7, Math.round(safeW * 0.03));
  const radius = isTight ? 11 : Math.round(safeW * 0.054);
  const innerR = isTight ? 8 : Math.round(safeW * 0.036);
  const footH = isTight ? 24 : Math.max(38, Math.round(safeH * 0.14));
  const orbSize = isTight ? 20 : Math.max(28, Math.round(safeW * 0.135));
  const notchSize = isTight ? 22 : Math.round(safeW * 0.175);

  const hasLayers = Boolean(
    card?.hasLayeredArt && card?.backgroundImage && card?.subjectImage
  );

  // 未收藏占位：1:1 复刻素材库/卡牌 霜银云旋卡背
  if (isMysteryPlaceholder) {
    return (
      <View
        style={[
          styles.cardContainer,
          {
            width: safeW,
            height: safeH,
            borderRadius: radius,
            backgroundColor: '#F2F5FA',
            padding: pad,
          },
          style,
        ]}
      >
        <View
          style={[
            styles.mysteryBackInner,
            { borderRadius: innerR },
          ]}
        >
          <Svg
            width="100%"
            height="100%"
            viewBox="0 0 220 314"
            preserveAspectRatio="none"
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          >
            <Path d={MINDSTONE_SWIRL_PATH} fillRule="evenodd" fill="#CFD8E3" />
          </Svg>

          {/* 中央星芒徽标 */}
          <View style={styles.mysteryCrest}>
            <Svg
              width={Math.round(safeW * 0.34)}
              height={Math.round(safeW * 0.34)}
              viewBox="0 0 64 64"
            >
              <Circle
                cx="32"
                cy="32"
                r="24"
                fill="none"
                stroke="#8590A2"
                strokeWidth="2.2"
                strokeDasharray="4 4"
              />
              <Circle
                cx="32"
                cy="32"
                r="17"
                fill="none"
                stroke="#7C8492"
                strokeWidth="2.4"
              />
              <Path
                d="M32 18 C33.5 27 37 30.5 46 32 C37 33.5 33.5 37 32 46 C30.5 37 27 33.5 18 32 C27 30.5 30.5 27 32 18 Z"
                fill="#7C8492"
              />
            </Svg>
            {!compact && card?.cardCode ? (
              <Text style={styles.mysteryCode}>{card.cardCode}</Text>
            ) : null}
          </View>
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.cardContainer,
        {
          width: safeW,
          height: safeH,
          borderRadius: radius,
          backgroundColor: shellBg,
          padding: pad,
          paddingBottom: compact ? 3 : Math.round(pad * 0.7),
          borderColor: isDarkShell
            ? 'rgba(186, 230, 253, 0.36)'
            : 'rgba(255, 255, 255, 0.92)',
        },
        style,
      ]}
    >
      {/* 右缘金属微缺口装饰 */}
      {!compact && (
        <View
          pointerEvents="none"
          style={[
            styles.rightNotch,
            {
              backgroundColor: isDarkShell
                ? 'rgba(186, 230, 253, 0.55)'
                : 'rgba(175, 186, 204, 0.65)',
            },
          ]}
        />
      )}

      {/* 画窗主体（顶部圆角 + 左上圆形凹口印章） */}
      <View
        style={[
          styles.artWindow,
          {
            borderRadius: innerR,
            backgroundColor: isDarkShell ? '#0F1426' : '#ECE9F2',
          },
        ]}
      >
        {card ? (
          hasLayers ? (
            <>
              <Image
                source={card.backgroundImage}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
              />
              {card.midgroundImage ? (
                <Image
                  source={card.midgroundImage}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                />
              ) : null}
              <Image
                source={card.subjectImage}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
              />
            </>
          ) : (
            <Image
              source={card.previewImage || card.backgroundImage}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
            />
          )
        ) : null}

        {/* 柔光虹彩薄膜（对齐卡面全息层次） */}
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            Platform.OS === 'web'
              ? ({
                  background:
                    'linear-gradient(128deg, rgba(255,174,224,0.16) 0%, rgba(162,232,255,0.16) 35%, rgba(182,248,206,0.14) 65%, rgba(202,180,255,0.18) 100%)',
                  mixBlendMode: 'soft-light',
                } as any)
              : null,
          ]}
        />

        {/* 底部轻微护底渐变 */}
        <View
          pointerEvents="none"
          style={[
            styles.bottomVignette,
            Platform.OS === 'web'
              ? ({
                  background:
                    'linear-gradient(to top, rgba(32,26,40,0.58) 0%, rgba(32,26,40,0.18) 55%, transparent 100%)',
                } as any)
              : { backgroundColor: 'rgba(24, 20, 32, 0.34)' },
          ]}
        />

        {/* 左上角圆弧凹口星芒印章（1:1 复刻卡面左上凹口） */}
        <View
          pointerEvents="none"
          style={[
            styles.cornerScallop,
            {
              width: notchSize,
              height: notchSize,
              borderBottomRightRadius: Math.round(notchSize * 0.88),
              backgroundColor: shellBg,
            },
          ]}
        >
          <Svg
            width={Math.round(notchSize * 0.44)}
            height={Math.round(notchSize * 0.44)}
            viewBox="0 0 16 16"
          >
            <Path
              d={STAR4_CONCAVE_PATH}
              fill={isDarkShell ? '#BAE6FD' : '#939CAD'}
            />
          </Svg>
        </View>

        {/* 待启封胶囊 */}
        {isSealed && !compact && (
          <View style={styles.sealedPill}>
            <Text style={styles.sealedPillText}>待启封</Text>
          </View>
        )}

        {/* 画窗底部优雅居中标题（衬线体） */}
        {card && (
          <View
            style={[
              styles.titleOverlay,
              { bottom: isTight ? Math.round(orbSize * 0.55) + 4 : Math.round(orbSize * 0.72) + 4 },
            ]}
            pointerEvents="none"
          >
            <Text
              style={[
                styles.artTitle,
                isTight && { fontSize: 13.5, lineHeight: 16.5 },
              ]}
              numberOfLines={1}
            >
              {card.title}
            </Text>
            {Boolean(card.subtitle) && (
              <Text
                style={[styles.artSub, isTight && { fontSize: 8.5 }]}
                numberOfLines={1}
              >
                {card.subtitle}
              </Text>
            )}
          </View>
        )}
      </View>

      {/* 底部正中立体 3D 晶体灵珠（.mindstone-orb-bezel） */}
      <View
        pointerEvents="none"
        style={[
          styles.orbBezel,
          {
            width: orbSize,
            height: orbSize,
            borderRadius: orbSize / 2,
            bottom: footH - Math.round(orbSize * 0.34),
            backgroundColor: shellBg,
          },
        ]}
      >
        <Svg width={orbSize - 5} height={orbSize - 5} viewBox="0 0 36 36">
          <Defs>
            <RadialGradient id={`msOrb-${card?.id || 'x'}`} cx="68%" cy="28%" r="72%">
              <Stop offset="0%" stopColor="#FFF8FF" />
              <Stop offset="24%" stopColor={isSeasonal ? '#BAE6FD' : '#F5B8FF'} />
              <Stop offset="62%" stopColor={orbMid} />
              <Stop offset="100%" stopColor={orbDeep} />
            </RadialGradient>
            <SvgLinearGradient id={`msSheen-${card?.id || 'x'}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor="rgba(255,255,255,0.65)" />
              <Stop offset="100%" stopColor="rgba(255,255,255,0)" />
            </SvgLinearGradient>
          </Defs>
          <Circle cx="18" cy="18" r="17" fill={`url(#msOrb-${card?.id || 'x'})`} />
          <Path
            d="M18 9 C18.8 14.8 21.2 17.2 27 18 C21.2 18.8 18.8 21.2 18 27 C17.2 21.2 14.8 18.8 9 18 C14.8 17.2 17.2 14.8 18 9 Z"
            fill="rgba(255,255,255,0.92)"
          />
          <Circle cx="23.5" cy="11.5" r="3.2" fill={`url(#msSheen-${card?.id || 'x'})`} />
        </Svg>
      </View>

      {/* 底部极简双行元信息区 */}
      <View style={[styles.footerArea, { height: footH }]}>
        <View style={styles.metaRow}>
          <View style={styles.metaSide}>
            <View
              style={[
                styles.tierPill,
                { backgroundColor: isDarkShell ? '#5A6EA8' : '#8C9CB5' },
              ]}
            >
              <Text style={[styles.tierPillText, compact && { fontSize: 7.5 }]}>
                {isSeasonal ? 'S' : (catStyle.enLabel || 'L').slice(0, 1)}
              </Text>
            </View>
            {!isTight && (
              <Text style={[styles.metaLabel, { color: inkMeta }]} numberOfLines={1}>
                {isSeasonal
                  ? card?.seasonalLabel || SEASONAL_MATERIAL_STYLE.label
                  : catStyle.label}
              </Text>
            )}
          </View>

          <View style={styles.metaSide}>
            <Text style={[styles.metaCode, { color: inkMeta }]} numberOfLines={1}>
              {card?.cardCode || 'LP-0001'}
            </Text>
            {!isTight && (
              <View
                style={[
                  styles.sunDot,
                  { backgroundColor: isDarkShell ? '#6378B8' : '#9CA8BE' },
                ]}
              >
                <Svg width={9} height={9} viewBox="0 0 16 16">
                  <Path d={STAR4_CONCAVE_PATH} fill="#FFFFFF" />
                </Svg>
              </View>
            )}
          </View>
        </View>

        {!isTight && (
          <View style={styles.creditsRow}>
            <Text style={[styles.creditText, { color: inkCredit }]}>
              Art by LIFE PACK
            </Text>
            <View style={styles.starsRow}>
              {[0, 1, 2, 3].map((i) => (
                <Svg key={i} width={6.5} height={6.5} viewBox="0 0 16 16">
                  <Path
                    d={STAR4_CONCAVE_PATH}
                    fill={isDarkShell ? 'rgba(186,230,253,0.72)' : '#5B6372'}
                  />
                </Svg>
              ))}
            </View>
            <Text style={[styles.creditText, { color: inkCredit }]}>
              © LIFE PACK
            </Text>
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    position: 'relative',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    shadowColor: '#202A3E',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.22,
    shadowRadius: 24,
    elevation: 10,
    overflow: 'hidden',
    justifyContent: 'space-between',
  },
  mysteryBackInner: {
    flex: 1,
    width: '100%',
    backgroundColor: '#E4EAF2',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mysteryCrest: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  mysteryCode: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: '#6C7688',
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
  },
  rightNotch: {
    position: 'absolute',
    right: 2,
    top: '45%',
    width: 2,
    height: 24,
    borderRadius: 2,
    zIndex: 6,
  },
  artWindow: {
    flex: 1,
    width: '100%',
    overflow: 'hidden',
    position: 'relative',
  },
  bottomVignette: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '42%',
  },
  cornerScallop: {
    position: 'absolute',
    top: -1,
    left: -1,
    zIndex: 5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingRight: 3,
    paddingBottom: 3,
  },
  sealedPill: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 22, 34, 0.56)',
    borderWidth: 0.75,
    borderColor: 'rgba(255, 255, 255, 0.34)',
  },
  sealedPillText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '700',
  },
  titleOverlay: {
    position: 'absolute',
    left: 10,
    right: 10,
    alignItems: 'center',
    zIndex: 4,
  },
  artTitle: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '600',
    fontFamily: Platform.select({
      ios: 'Georgia',
      android: 'serif',
      default: 'Georgia, "Songti SC", serif',
    }),
    textShadowColor: 'rgba(32, 22, 36, 0.38)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 8,
  },
  artSub: {
    marginTop: 2,
    color: 'rgba(255, 255, 255, 0.92)',
    fontSize: 10,
    fontWeight: '400',
    textShadowColor: 'rgba(32, 22, 36, 0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  orbBezel: {
    position: 'absolute',
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 8,
    shadowColor: '#6616AF',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.34,
    shadowRadius: 8,
    elevation: 6,
  },
  footerArea: {
    width: '100%',
    justifyContent: 'flex-end',
    paddingHorizontal: 4,
    paddingTop: 4,
    paddingBottom: 2,
    zIndex: 5,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  metaSide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tierPill: {
    width: 17,
    height: 13,
    borderRadius: 3.5,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ skewX: '-9deg' }],
  },
  tierPillText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
    fontStyle: 'italic',
  },
  metaLabel: {
    fontSize: 9,
    fontWeight: '500',
  },
  metaCode: {
    fontSize: 8.5,
    fontWeight: '600',
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
  },
  sunDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  creditsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 1,
  },
  creditText: {
    fontSize: 7,
    fontWeight: '400',
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
  },
});
