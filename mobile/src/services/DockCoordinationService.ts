/**
 * 悬浮底栏联动协调服务（源自参考视频 03 不压暗面板 + 05 底栏嵌主按钮）：
 * 1. 当任意 ScrimlessSheet 升起时，通知 BottomTabBar 平滑向下退让，避免遮挡交互区
 * 2. 点击底栏右端独立圆形主按钮时，无论位于哪个 Tab，都会触发回首页顶并展开今日氛围/快速抽卡面板
 */

type VisibilityListener = (hidden: boolean) => void;
type QuickActionListener = () => void;

class DockCoordinationServiceImpl {
  private openSheetIds = new Set<string>();
  private visibilityListeners = new Set<VisibilityListener>();
  private quickActionListeners = new Set<QuickActionListener>();
  private pendingQuickAction = false;

  setSheetOpen(sheetId: string, open: boolean) {
    const prevHidden = this.openSheetIds.size > 0;
    if (open) {
      this.openSheetIds.add(sheetId);
    } else {
      this.openSheetIds.delete(sheetId);
    }
    const nextHidden = this.openSheetIds.size > 0;
    if (prevHidden !== nextHidden) {
      this.visibilityListeners.forEach((fn) => {
        try {
          fn(nextHidden);
        } catch {
          // ignore
        }
      });
    }
  }

  isDockHidden(): boolean {
    return this.openSheetIds.size > 0;
  }

  subscribeDockHidden(listener: VisibilityListener): () => void {
    this.visibilityListeners.add(listener);
    return () => {
      this.visibilityListeners.delete(listener);
    };
  }

  triggerHomeQuickAction() {
    if (this.quickActionListeners.size === 0) {
      this.pendingQuickAction = true;
      return;
    }
    this.pendingQuickAction = false;
    this.quickActionListeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // ignore
      }
    });
  }

  subscribeHomeQuickAction(listener: QuickActionListener): () => void {
    this.quickActionListeners.add(listener);
    if (this.pendingQuickAction) {
      this.pendingQuickAction = false;
      setTimeout(() => {
        try {
          listener();
        } catch {
          // ignore
        }
      }, 60);
    }
    return () => {
      this.quickActionListeners.delete(listener);
    };
  }
}

export const DockCoordinationService = new DockCoordinationServiceImpl();
