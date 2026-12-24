import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Image } from 'expo-image';
import type { CardDefinition, UserCardInstance } from '../types/card';
import type { MemoryRecord } from '../types/memory';

export interface FilmWallItem {
  instance: UserCardInstance;
  card: CardDefinition;
  memory?: MemoryRecord;
}

interface PolaroidFilmWallProps {
  items: FilmWallItem[];
  onPressItem: (instanceId: string) => void;
  onPressOpenPassport?: () => void;
}

function formatShortDate(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * LIFE PACK V3.0 — 首页底部「历史胶片墙」（参考 相机.mp4 PicoCam 底部深色胶片托盘）
 * - 严格只展示用户真实完成并收藏过的生活拍立得印记，零假数据、零补签压力；
 * - 有照片时显影实拍照片，干净留白收藏时展示温润微缩卡面，点击即进入全屏星云赏玩态。
 */
export const PolaroidFilmWall: React.FC<PolaroidFilmWallProps> = ({
  items,
  onPressItem,
  onPressOpenPassport,
}) => {
  return (
    <View style={styles.tray}>
      <View style={styles.headerRow}>
        <View style={styles.titleGroup}>
          <Text style={styles.eyebrow}>MEMORY FILM</Text>
          <Text style={styles.title}>历史胶片墙 · {items.length} 张</Text>
        </View>
        {onPressOpenPassport && (
          <TouchableOpacity onPress={onPressOpenPassport} activeOpacity={0.75}>
            <Text style={styles.passportLink}>翻开生活护照 ›</Text>
          </TouchableOpacity>
        )}
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyRow}>
          {[0, 1, 2].map((idx) => (
            <View key={idx} style={styles.emptyFrame}>
              <View style={styles.emptyWell}>
                <Text style={styles.emptyIdx}>0{idx + 1}</Text>
              </View>
              <View style={styles.emptyLine} />
            </View>
          ))}
          <View style={styles.emptyCaptionOverlay} pointerEvents="none">
            <View style={styles.emptyBadge}>
              <Text style={styles.emptyCaptionText}>
                完成今天的一件小事，第一张记忆胶片将在这里显影
              </Text>
            </View>
          </View>
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filmStrip}
        >
          {items.map(({ instance, card, memory }) => {
            const hasPhoto = Boolean(memory?.photoUri);
            const dateStr = formatShortDate(
              memory?.updatedAt || instance.collectedAt || instance.obtainedAt
            );
            return (
              <TouchableOpacity
                key={instance.instanceId}
                style={styles.polaroidFrame}
                onPress={() => onPressItem(instance.instanceId)}
                activeOpacity={0.86}
              >
                <View style={styles.photoWell}>
                  <Image
                    source={
                      hasPhoto && memory?.photoUri
                        ? { uri: memory.photoUri }
                        : card.backgroundImage || card.previewImage
                    }
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                  />
                  {!hasPhoto && card.subjectImage ? (
                    <Image
                      source={card.subjectImage}
                      style={StyleSheet.absoluteFill}
                      contentFit="contain"
                    />
                  ) : null}
                  {hasPhoto && (
                    <View style={styles.photoBadge}>
                      <Text style={styles.photoBadgeText}>✦ 实拍</Text>
                    </View>
                  )}
                </View>

                <View style={styles.chin}>
                  <Text style={styles.chinTitle} numberOfLines={1}>
                    {card.title}
                  </Text>
                  <Text style={styles.chinDate}>{dateStr}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  tray: {
    borderRadius: 24,
    backgroundColor: '#16151D',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingTop: 14,
    paddingBottom: 16,
    paddingHorizontal: 16,
    gap: 12,
    shadowColor: '#09090D',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 22,
    elevation: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleGroup: {
    gap: 1,
  },
  eyebrow: {
    color: 'rgba(245, 196, 67, 0.85)',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  passportLink: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 12,
    fontWeight: '600',
  },
  emptyRow: {
    flexDirection: 'row',
    gap: 10,
    position: 'relative',
    justifyContent: 'space-between',
  },
  emptyFrame: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 6,
    padding: 6,
    paddingBottom: 12,
    gap: 8,
  },
  emptyWell: {
    aspectRatio: 1,
    borderRadius: 3,
    backgroundColor: 'rgba(0,0,0,0.34)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIdx: {
    color: 'rgba(255,255,255,0.2)',
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  emptyLine: {
    height: 6,
    width: '60%',
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  emptyCaptionOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  emptyBadge: {
    backgroundColor: 'rgba(22, 21, 29, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  emptyCaptionText: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
  },
  filmStrip: {
    gap: 10,
    paddingRight: 6,
  },
  polaroidFrame: {
    width: 104,
    backgroundColor: '#FAF9F6',
    borderRadius: 6,
    padding: 6,
    paddingBottom: 9,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
  },
  photoWell: {
    width: 92,
    height: 92,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: '#1F222E',
    position: 'relative',
  },
  photoBadge: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    backgroundColor: 'rgba(18, 19, 24, 0.72)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 999,
  },
  photoBadgeText: {
    color: '#F5C443',
    fontSize: 8.5,
    fontWeight: '700',
  },
  chin: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  chinTitle: {
    flex: 1,
    color: '#18181B',
    fontSize: 10,
    fontWeight: '700',
  },
  chinDate: {
    color: '#78716C',
    fontSize: 9,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
