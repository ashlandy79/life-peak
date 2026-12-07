import React from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
} from 'react-native';
import { Image } from 'expo-image';
import Svg, { Path } from 'react-native-svg';
import { PuzzleState } from '../types/task';
import { useTheme } from '../theme/ThemeContext';
import { TactilePress } from './motion/MotionPrimitives';
import { DoodleSparkle } from './DoodleDeco';

interface PuzzleShowcaseModalProps {
  visible: boolean;
  puzzleState: PuzzleState | null;
  onClose: () => void;
  onGoTasks?: () => void;
}

const { width: SCREEN_W } = Dimensions.get('window');
const BOARD_W = Math.min(SCREEN_W - 76, 300);
const BOARD_H = Math.round(BOARD_W * 1.15);

/**
 * 5 切片真实藏品插画拼图矩阵（3 上 + 2 下黄金咬合布局）
 */
const SLICE_LAYOUT = [
  // Row 0: 3 pieces (each 1/3 width, 54% height)
  { idx: 0, left: 0, top: 0, wFrac: 1 / 3, hFrac: 0.54, imgLeft: 0, imgTop: 0 },
  { idx: 1, left: 1 / 3, top: 0, wFrac: 1 / 3, hFrac: 0.54, imgLeft: -1, imgTop: 0 },
  { idx: 2, left: 2 / 3, top: 0, wFrac: 1 / 3, hFrac: 0.54, imgLeft: -2, imgTop: 0 },
  // Row 1: 2 wide pieces (each 1/2 width, 46% height)
  { idx: 3, left: 0, top: 0.54, wFrac: 0.5, hFrac: 0.46, imgLeft: 0, imgTop: -0.54 },
  { idx: 4, left: 0.5, top: 0.54, wFrac: 0.5, hFrac: 0.46, imgLeft: -1, imgTop: -0.54 },
];

export const PuzzleShowcaseModal: React.FC<PuzzleShowcaseModalProps> = ({
  visible,
  puzzleState,
  onClose,
  onGoTasks,
}) => {
  const { colors, isDark } = useTheme();
  if (!puzzleState) return null;

  const collected = puzzleState.collectedPieceIndices || [];
  const total = puzzleState.totalPieces || 5;
  const remaining = Math.max(0, total - collected.length);
  const artSource =
    puzzleState.previewImage || require('../../assets/cards/ip_v1/lp_0120_preview.jpg');

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: isDark ? '#12151F' : '#FAF9F6',
              borderColor: isDark ? 'rgba(124, 232, 255, 0.28)' : 'rgba(13, 16, 23, 0.14)',
            },
          ]}
        >
          {/* 顶栏 */}
          <View style={styles.topRow}>
            <View style={styles.titleRow}>
              <DoodleSparkle size={16} color={colors.gold} />
              <Text style={[styles.title, { color: colors.textPrimary }]}>限定拼图画框</Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[
                styles.closeBtn,
                { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)' },
              ]}
            >
              <Text style={[styles.closeText, { color: colors.textSecondary }]}>✕</Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.seriesName, { color: colors.gold }]}>{puzzleState.name}</Text>

          {/* 5 切片真实原画拼图画板 */}
          <View
            style={[
              styles.boardWrap,
              {
                width: BOARD_W,
                height: BOARD_H,
                borderColor: remaining === 0 ? colors.gold : colors.border,
              },
            ]}
          >
            {SLICE_LAYOUT.map((slice) => {
              const unlocked = collected.includes(slice.idx);
              const tileW = BOARD_W * slice.wFrac;
              const tileH = BOARD_H * slice.hFrac;
              const offsetX = -BOARD_W * slice.left;
              const offsetY = -BOARD_H * slice.top;

              return (
                <View
                  key={slice.idx}
                  style={[
                    styles.tileFrame,
                    {
                      left: BOARD_W * slice.left,
                      top: BOARD_H * slice.top,
                      width: tileW,
                      height: tileH,
                      borderColor: unlocked
                        ? 'rgba(229, 194, 125, 0.55)'
                        : 'rgba(148, 163, 184, 0.22)',
                    },
                  ]}
                >
                  {/* 真实原画精准切片映射 */}
                  <Image
                    source={artSource}
                    style={{
                      position: 'absolute',
                      left: offsetX,
                      top: offsetY,
                      width: BOARD_W,
                      height: BOARD_H,
                      opacity: unlocked ? 1 : 0.16,
                    }}
                    contentFit="cover"
                  />

                  {/* 未解锁槽位的磨砂遮罩与星芒锁徽 */}
                  {!unlocked && (
                    <View
                      style={[
                        styles.lockedMask,
                        {
                          backgroundColor: isDark
                            ? 'rgba(11, 14, 22, 0.72)'
                            : 'rgba(226, 232, 240, 0.78)',
                        },
                      ]}
                    >
                      <Svg width={20} height={20} viewBox="0 0 24 24">
                        <Path
                          d="M7 11 V8 A5 5 0 0 1 17 8 V11 M5 11 H19 V20 H5 Z"
                          fill="none"
                          stroke={isDark ? '#94A3B8' : '#475569'}
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </Svg>
                      <Text
                        style={[
                          styles.sliceBadgeNum,
                          { color: isDark ? '#94A3B8' : '#475569' },
                        ]}
                      >
                        {`0${slice.idx + 1}`}
                      </Text>
                    </View>
                  )}

                  {unlocked && (
                    <View style={styles.unlockedTag}>
                      <Text style={styles.unlockedTagText}>✦</Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>

          <Text style={[styles.progressHint, { color: colors.textSecondary }]}>
            {remaining === 0
              ? '✨ 5 枚切片已全部咬合！获得本期限时纪念卡画藏品'
              : `还差 ${remaining} 片拼图（完成「今日充能小事」即可自动点亮）`}
          </Text>

          <View style={styles.btnRow}>
            {remaining > 0 && onGoTasks && (
              <TactilePress
                onPress={() => {
                  onClose();
                  onGoTasks();
                }}
                style={[styles.primaryBtn, { backgroundColor: isDark ? '#F4F6FA' : '#0D1017' }]}
              >
                <Text style={[styles.primaryBtnText, { color: isDark ? '#08090D' : '#F4F6FA' }]}>
                  去完成充能小事拿碎片 →
                </Text>
              </TactilePress>
            )}
            <TouchableOpacity onPress={onClose} style={styles.secondaryBtn} activeOpacity={0.75}>
              <Text style={[styles.secondaryBtnText, { color: colors.textSecondary }]}>
                {remaining === 0 ? '收下纪念画框' : '先逛逛首页'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 7, 12, 0.76)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  sheet: {
    width: '100%',
    maxWidth: 368,
    borderRadius: 28,
    borderWidth: 1.2,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
    elevation: 10,
  },
  topRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontSize: 13,
    fontWeight: '800',
  },
  seriesName: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 6,
    marginBottom: 14,
    letterSpacing: 0.5,
  },
  boardWrap: {
    position: 'relative',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1.5,
  },
  tileFrame: {
    position: 'absolute',
    overflow: 'hidden',
    borderWidth: 0.8,
  },
  lockedMask: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  sliceBadgeNum: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  unlockedTag: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(13, 16, 23, 0.62)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unlockedTagText: {
    fontSize: 10,
    color: '#FDE047',
  },
  progressHint: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 14,
    marginBottom: 16,
  },
  btnRow: {
    width: '100%',
    gap: 8,
    alignItems: 'center',
  },
  primaryBtn: {
    width: '100%',
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  secondaryBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  secondaryBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
