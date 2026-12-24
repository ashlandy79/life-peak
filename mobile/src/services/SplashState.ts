type Listener = (visible: boolean) => void;

class SplashStateImpl {
  private hasShownThisSession = false;
  private visible = false;
  private listeners = new Set<Listener>();

  shouldShowOnColdStart(): boolean {
    if (this.hasShownThisSession) return false;
    this.hasShownThisSession = true;
    this.visible = true;
    return true;
  }

  openReplay(): void {
    this.visible = true;
    this.emit();
  }

  dismiss(): void {
    this.hasShownThisSession = true;
    this.visible = false;
    this.emit();
  }

  isVisible(): boolean {
    return this.visible;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const fn of this.listeners) {
      fn(this.visible);
    }
  }
}

export const SplashState = new SplashStateImpl();
