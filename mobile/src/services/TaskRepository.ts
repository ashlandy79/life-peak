import AsyncStorage from '@react-native-async-storage/async-storage';
import { TaskItem, PuzzleState } from '../types/task';
import { MOCK_DAILY_TASKS, MOCK_PUZZLE_STATE } from '../data/mockTasks';

const TASKS_STORAGE_KEY = 'lifepack_daily_tasks_v1';
const PUZZLE_STORAGE_KEY = 'lifepack_puzzle_state_v1';

class TaskRepositoryImpl {
  private tasks: TaskItem[] = [];
  private puzzle: PuzzleState = { ...MOCK_PUZZLE_STATE };
  private initialized = false;

  private async init() {
    if (this.initialized) return;
    try {
      const storedTasks = await AsyncStorage.getItem(TASKS_STORAGE_KEY);
      if (storedTasks) {
        this.tasks = JSON.parse(storedTasks);
      } else {
        this.tasks = [...MOCK_DAILY_TASKS];
      }

      const storedPuzzle = await AsyncStorage.getItem(PUZZLE_STORAGE_KEY);
      if (storedPuzzle) {
        this.puzzle = JSON.parse(storedPuzzle);
      } else {
        this.puzzle = { ...MOCK_PUZZLE_STATE };
      }
    } catch {
      this.tasks = [...MOCK_DAILY_TASKS];
      this.puzzle = { ...MOCK_PUZZLE_STATE };
    }
    this.initialized = true;
  }

  async getDailyTasks(): Promise<TaskItem[]> {
    await this.init();
    return [...this.tasks];
  }

  async getTaskById(taskId: string): Promise<TaskItem | undefined> {
    await this.init();
    return this.tasks.find((t) => t.id === taskId);
  }

  async toggleTask(taskId: string): Promise<TaskItem[]> {
    return this.toggleTaskCompletion(taskId);
  }

  async toggleTaskCompletion(taskId: string): Promise<TaskItem[]> {
    await this.init();
    const task = this.tasks.find((t) => t.id === taskId);
    if (!task) return [...this.tasks];

    if (task.status === 'COMPLETED') {
      task.status = 'ACTIVE';
      task.completedAt = undefined;
      if (
        task.rewardPuzzlePieceIndex !== undefined &&
        this.puzzle.collectedPieceIndices.includes(task.rewardPuzzlePieceIndex)
      ) {
        this.puzzle.collectedPieceIndices = this.puzzle.collectedPieceIndices.filter(
          (idx) => idx !== task.rewardPuzzlePieceIndex
        );
      }
    } else {
      task.status = 'COMPLETED';
      task.completedAt = new Date().toISOString();
      if (
        task.rewardPuzzlePieceIndex !== undefined &&
        !this.puzzle.collectedPieceIndices.includes(task.rewardPuzzlePieceIndex)
      ) {
        this.puzzle.collectedPieceIndices.push(task.rewardPuzzlePieceIndex);
      }
    }

    await this.persist();
    return [...this.tasks];
  }

  async getPuzzleState(): Promise<PuzzleState> {
    await this.init();
    return {
      ...this.puzzle,
      collectedPieceIndices: [...(this.puzzle.collectedPieceIndices || [])],
    };
  }

  /**
   * 卡片奇遇完成并收进卡册时，自动补发下一块未点亮的拼图碎片（V1.0 §2.8 & C4）
   * 严格幂等：不会越界也不会重复插入同一索引。
   */
  async awardNextPuzzlePiece(): Promise<{
    awarded: boolean;
    pieceIndex?: number;
    puzzle: PuzzleState;
  }> {
    await this.init();
    const total = Math.max(1, this.puzzle.totalPieces || 5);
    const collected = new Set<number>(this.puzzle.collectedPieceIndices || []);
    for (let idx = 0; idx < total; idx++) {
      if (!collected.has(idx)) {
        collected.add(idx);
        this.puzzle = {
          ...this.puzzle,
          collectedPieceIndices: Array.from(collected).sort((a, b) => a - b),
        };
        await this.persist();
        return {
          awarded: true,
          pieceIndex: idx,
          puzzle: {
            ...this.puzzle,
            collectedPieceIndices: [...this.puzzle.collectedPieceIndices],
          },
        };
      }
    }
    return {
      awarded: false,
      puzzle: {
        ...this.puzzle,
        collectedPieceIndices: [...(this.puzzle.collectedPieceIndices || [])],
      },
    };
  }

  /**
   * 安全重置任务与拼图状态（绝不抹除用户配置）
   */
  async resetProgression(): Promise<void> {
    this.tasks = MOCK_DAILY_TASKS.map((t) => ({ ...t }));
    this.puzzle = {
      ...MOCK_PUZZLE_STATE,
      collectedPieceIndices: [...MOCK_PUZZLE_STATE.collectedPieceIndices],
    };
    this.initialized = true;
    await this.persist();
  }

  async reloadFromStorage(): Promise<void> {
    this.initialized = false;
    await this.init();
  }

  private async persist() {
    try {
      await AsyncStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(this.tasks));
      await AsyncStorage.setItem(PUZZLE_STORAGE_KEY, JSON.stringify(this.puzzle));
    } catch {
      // ignore in dev/fallback
    }
  }
}

export const TaskRepository = new TaskRepositoryImpl();
