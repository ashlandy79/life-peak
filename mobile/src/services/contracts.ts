import { CardDefinition, UserCardInstance } from '../types/card';
import { MemoryRecord, UpsertMemoryInput } from '../types/memory';
import type { UserDrawContext } from './ContextDrawEngine';
import type { DrawResult } from './DrawService';

/**
 * LIFE PACK V1.0 前后端解耦仓储契约（Mock-First / 未来可平滑替换为 REST API 实现）
 * UI 页面仅依赖这些方法签名，不耦合本地 AsyncStorage 或后端传输协议细节。
 */

export interface ICardRepository {
  getAllCards(): Promise<CardDefinition[]>;
  getCardById(id: string): Promise<CardDefinition | undefined>;
  getCardByCode(code: string): Promise<CardDefinition | undefined>;
}

export interface IDrawService {
  drawFromPack(
    packId: string,
    overrideContext?: Partial<UserDrawContext>
  ): Promise<DrawResult>;
  commitDraw(
    packId: string,
    instance: UserCardInstance,
    idempotencyKey?: string
  ): Promise<UserCardInstance>;
  swapPendingQuest(
    instanceId: string,
    currentCardId: string,
    options?: { preferSoloOrIndoor?: boolean }
  ): Promise<{ instance: UserCardInstance; card: CardDefinition } | null>;
}

export interface CollectInstanceOptions {
  memoryText?: string;
  memoryPhotoUri?: string;
}

export interface ICollectionRepository {
  getUserCardInstances(): Promise<UserCardInstance[]>;
  getInstanceById(instanceId: string): Promise<UserCardInstance | undefined>;
  addInstance(instance: UserCardInstance): Promise<UserCardInstance>;
  acceptTask(instanceId: string): Promise<UserCardInstance | undefined>;
  deferTask(instanceId: string): Promise<UserCardInstance | undefined>;
  markTaskCompleted(instanceId: string): Promise<UserCardInstance | undefined>;
  collectInstance(
    instanceId: string,
    options?: CollectInstanceOptions
  ): Promise<UserCardInstance | undefined>;
  swapInstanceCard(
    instanceId: string,
    nextCard: CardDefinition
  ): Promise<UserCardInstance | undefined>;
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
