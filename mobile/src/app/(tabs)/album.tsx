import React, { useState, useCallback, useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CardRepository } from '../../services/CardRepository';
import { CollectionRepository } from '../../services/CollectionRepository';
import { AnalyticsService } from '../../services/AnalyticsService';
import type { SeriesProgressSnapshot } from '../../services/contracts';
import { CardDefinition, UserCardInstance } from '../../types/card';
import { CollectorBookAlbum } from '../../components/CollectorBookAlbum';
import { Series3DRewardModal } from '../../components/Series3DRewardModal';

/**
 * LIFE PACK V4.0「收集卡册」主屏（1:1 复刻素材库「护照」重工 3D 精装卡册）：
 * - 精装压纹布面封面 + 悬停轻浮与 Flighty 配重 3D 翻页 + 每页横向 2 张 MindStone 卡牌嵌入式卡槽
 * - 完整承接 4 大系列 24 张实卡进度与 3D 毕业潮玩手办展台
 */
export default function AlbumScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [allCards, setAllCards] = useState<CardDefinition[]>([]);
  const [instances, setInstances] = useState<UserCardInstance[]>([]);
  const [seriesProgress, setSeriesProgress] = useState<SeriesProgressSnapshot[]>([]);
  const [active3DModal, setActive3DModal] = useState<SeriesProgressSnapshot | null>(null);
  const [isDarkStage, setIsDarkStage] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [cards, seriesList, userInsts] = await Promise.all([
        CardRepository.getAllCards(),
        CardRepository.getAllSeries(),
        CollectionRepository.getUserCardInstances(),
      ]);
      const progressList = await CollectionRepository.getSeriesProgressList(seriesList);
      setAllCards(cards);
      setInstances(userInsts);
      setSeriesProgress(progressList);

      const collectedIds = new Set(
        userInsts.filter((i) => i.status === 'COLLECTED').map((i) => i.cardId)
      );
      void AnalyticsService.track('album_viewed', {
        collectedCount: collectedIds.size,
        totalCount: cards.length,
      });
    } catch (err) {
      console.error('[AlbumScreen] load failed:', err);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData])
  );

  const cardMap = useMemo(() => {
    const map = new Map<string, CardDefinition>();
    for (const c of allCards) map.set(c.id, c);
    return map;
  }, [allCards]);

  const collectedByCardId = useMemo(() => {
    const map = new Map<string, UserCardInstance>();
    for (const inst of instances) {
      if (inst.status === 'COLLECTED' && !map.has(inst.cardId)) {
        map.set(inst.cardId, inst);
      }
    }
    return map;
  }, [instances]);

  const activeByCardId = useMemo(() => {
    const map = new Map<string, UserCardInstance>();
    for (const inst of instances) {
      if (
        (inst.status === 'SEALED' ||
          inst.status === 'ACTIVE' ||
          inst.status === 'UNLOCKED_MEMORY') &&
        !map.has(inst.cardId)
      ) {
        map.set(inst.cardId, inst);
      }
    }
    return map;
  }, [instances]);

  const handleOpenCard = (card: CardDefinition) => {
    const ownedInst = collectedByCardId.get(card.id) || activeByCardId.get(card.id);
    if (ownedInst) {
      router.push(`/card/${ownedInst.instanceId}?from=album` as any);
    } else {
      router.push(`/card/${card.id}?from=album` as any);
    }
  };

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: isDarkStage ? '#14192B' : '#CFD6E0' },
      ]}
    >
      <View
        style={[
          styles.stage,
          {
            paddingTop: Math.max(insets.top, 10),
            paddingBottom: Math.max(insets.bottom, 10) + 74,
          },
        ]}
      >
        <CollectorBookAlbum
          seriesProgress={seriesProgress}
          cardMap={cardMap}
          collectedByCardId={collectedByCardId}
          activeByCardId={activeByCardId}
          totalCards={allCards.length}
          totalCollected={collectedByCardId.size}
          onPressCard={handleOpenCard}
          onPress3DStamp={(snap) => setActive3DModal(snap)}
          onDarkStageChange={setIsDarkStage}
        />
      </View>

      {Boolean(active3DModal) && (
        <Series3DRewardModal
          visible={true}
          series={active3DModal?.series || null}
          isUnlocked={Boolean(active3DModal?.isUnlocked3D)}
          collectedCount={active3DModal?.collectedCount || 0}
          totalCount={active3DModal?.totalCount || 6}
          onClose={() => setActive3DModal(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  stage: {
    flex: 1,
    width: '100%',
  },
});
