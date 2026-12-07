export type NoticeTone = 'success' | 'info' | 'achievement';

export interface NoticePayload {
  title: string;
  subtitle?: string;
  icon?: string;
  tone?: NoticeTone;
}

type NoticeListener = (payload: NoticePayload) => void;

const listeners = new Set<NoticeListener>();

export function showNotice(payload: NoticePayload): void {
  for (const listener of listeners) {
    try {
      listener(payload);
    } catch (err) {
      console.warn('[NoticeService] listener error:', err);
    }
  }
}

export function subscribeNotice(listener: NoticeListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
