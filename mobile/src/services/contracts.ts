import { CardDefinition, SeriesDefinition, UserCardInstance } from '../types/card';
import { MemoryRecord, UpsertMemoryInput } from '../types/memory';
import type { DrawResult } from './DrawService';

/**
 * LIFE PACK V2.1 前后端解耦仓储契约
 * 阶段一先以本地 AsyncStorage 实现，阶段二无缝切换至独立云端中心化 API（唯一 Instance ID + 对象存储）。
 */

export interface ICardRepository {
  getAllCards(): Promise<CardDefinition[]>;
  getDrawableCards(): Promise<CardDefinition[]>;
  getAllSeries(): Promise<SeriesDefinition[]>;
  getSeriesById(seriesId: string): Promise<SeriesDefinition | undefined>;
  getCardById(id: string): Promise<CardDefinition | undefined>;
  getCardByCode(code: string): Promise<CardDefinition | undefined>;
}

import type { LingMoodId, MoodIntensityLevel } from '../types/mood';

export interface IDrawService {
  drawDailyCard(
    packId?: string,
    moodOptions?: { moodId?: LingMoodId; intensity?: MoodIntensityLevel }
  ): Promise<DrawResult>;
  commitDraw(
    packId: string,
    instance: UserCardInstance,
    idempotencyKey?: string
  ): Promise<UserCardInstance>;
}

export interface CollectInstanceOptions {
  memoryText?: string;
  memoryPhotoUri?: string;
  locationText?: string;
}

export interface SeriesProgressSnapshot {
  series: SeriesDefinition;
  collectedCardIds: string[];
  collectedCount: number;
  totalCount: number;
  progressRatio: number;
  isUnlocked3D: boolean;
}

export interface ICollectionRepository {
  getUserCardInstances(): Promise<UserCardInstance[]>;
  getInstanceById(instanceId: string): Promise<UserCardInstance | undefined>;
  addInstance(instance: UserCardInstance): Promise<UserCardInstance>;
  acceptTask(instanceId: string): Promise<UserCardInstance | undefined>;
  deferTask(instanceId: string): Promise<UserCardInstance | undefined>;
  skipTask(instanceId: string): Promise<UserCardInstance | undefined>;
  unlockMemory(instanceId: string): Promise<UserCardInstance | undefined>;
  collectInstance(
    instanceId: string,
    options?: CollectInstanceOptions
  ): Promise<UserCardInstance | undefined>;
  togglePhysicalCardInterest(instanceId: string): Promise<UserCardInstance | undefined>;
  getSeriesProgressList(seriesList: SeriesDefinition[]): Promise<SeriesProgressSnapshot[]>;
}

export interface IMemoryRepository {
  getAllMemories(): Promise<MemoryRecord[]>;
  getMemoryByInstanceId(instanceId: string): Promise<MemoryRecord | undefined>;
  upsertMemory(
    instanceId: string,
    input: UpsertMemoryInput
  ): Promise<MemoryRecord | null>;
  deleteMemory(instanceId: string): Promise<boolean>;
  exportMemoriesJson(): Promise<string>;
}
