import type {
  AssetRecord,
  AssetType,
  CardDefinition,
  CardTemplate,
  ContentCategory,
  ContentSeries,
  DigitalPackDefinition,
  FrameTemplate,
  IpCharacter,
  Scene3DTemplate,
  TagLibraryItem,
} from '../core/lifepackTypes';

const API_BASE = '/api';
const DEFAULT_TIMEOUT_MS = 15000;
const UPLOAD_TIMEOUT_MS = 60000;

let adminToken: string =
  (typeof window !== 'undefined' && window.localStorage?.getItem('lifepack_admin_token')) ||
  (import.meta.env.VITE_ADMIN_API_TOKEN as string) ||
  '';

export function setAdminToken(token: string) {
  adminToken = token.trim();
  if (typeof window !== 'undefined' && window.localStorage) {
    if (adminToken) {
      window.localStorage.setItem('lifepack_admin_token', adminToken);
    } else {
      window.localStorage.removeItem('lifepack_admin_token');
    }
  }
}

export function getAdminToken(): string {
  return adminToken;
}

interface RequestOptions extends RequestInit {
  timeoutMs?: number;
}

async function request<T>(url: string, options?: RequestOptions): Promise<T> {
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options?.headers as Record<string, string>) || {}),
  };

  if (adminToken) {
    headers['x-lifepack-admin-token'] = adminToken;
  }

  try {
    const res = await fetch(`${API_BASE}${url}`, {
      ...options,
      headers,
      signal: options?.signal || controller.signal,
    });

    if (!res.ok) {
      let errMessage = `HTTP error ${res.status}`;
      try {
        const err = await res.json();
        if (err.error) {
          errMessage = err.error;
          if (Array.isArray(err.details) && err.details.length > 0) {
            errMessage += `: ${err.details.join('; ')}`;
          } else if (Array.isArray(err.references) && err.references.length > 0) {
            const summary = err.references
              .map((r: any) => `${r.sourceType}「${r.sourceName}」`)
              .join('、');
            errMessage += ` (被以下资源使用: ${summary})`;
          }
        }
      } catch {
        // fallback
      }
      throw new Error(errMessage);
    }

    return (await res.json()) as T;
  } catch (error: any) {
    if (error.name === 'AbortError') {
      throw new Error(`请求超时 (${Math.round(timeoutMs / 1000)}s)，请检查网络或服务状态`);
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

export const api = {
  // 元数据
  async getMeta(): Promise<{
    series: ContentSeries[];
    categories: ContentCategory[];
    characters: IpCharacter[];
  }> {
    return request('/meta');
  },

  // 卡片
  async getCards(params?: { search?: string; series?: string; status?: string }): Promise<CardDefinition[]> {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    if (params?.series) q.set('series', params.series);
    if (params?.status) q.set('status', params.status);
    const qs = q.toString() ? `?${q.toString()}` : '';
    return request(`/cards${qs}`);
  },

  async getCard(id: string): Promise<CardDefinition> {
    return request(`/cards/${id}`);
  },

  async createCard(card: CardDefinition): Promise<CardDefinition> {
    return request('/cards', {
      method: 'POST',
      body: JSON.stringify(card),
    });
  },

  async batchImportCards(
    cards: Record<string, any>[],
    mode: 'skip' | 'overwrite' = 'skip'
  ): Promise<{
    success: boolean;
    summary: {
      total: number;
      createdCount: number;
      updatedCount: number;
      skippedCount: number;
      failedCount: number;
    };
    created: string[];
    updated: string[];
    skipped: string[];
    failed: { cardCode: string; reason: string }[];
  }> {
    return request('/cards/batch-import', {
      method: 'POST',
      body: JSON.stringify({ cards, mode }),
      timeoutMs: UPLOAD_TIMEOUT_MS,
    });
  },

  async updateCard(id: string, card: Partial<CardDefinition>): Promise<CardDefinition> {
    return request(`/cards/${id}`, {
      method: 'PUT',
      body: JSON.stringify(card),
    });
  },

  async cloneCard(id: string): Promise<CardDefinition> {
    return request(`/cards/${id}/clone`, {
      method: 'POST',
    });
  },

  async deleteCard(id: string): Promise<{ success: boolean }> {
    return request(`/cards/${id}`, {
      method: 'DELETE',
    });
  },

  // 卡包
  async getPacks(): Promise<DigitalPackDefinition[]> {
    return request('/packs');
  },

  async getPack(id: string): Promise<DigitalPackDefinition> {
    return request(`/packs/${id}`);
  },

  async createPack(pack: DigitalPackDefinition): Promise<DigitalPackDefinition> {
    return request('/packs', {
      method: 'POST',
      body: JSON.stringify(pack),
    });
  },

  async updatePack(id: string, pack: Partial<DigitalPackDefinition>): Promise<DigitalPackDefinition> {
    return request(`/packs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(pack),
    });
  },

  async deletePack(id: string): Promise<{ success: boolean }> {
    return request(`/packs/${id}`, {
      method: 'DELETE',
    });
  },

  // 卡片模板与等级模组 (Card Templates)
  async getTemplates(): Promise<CardTemplate[]> {
    return request('/templates');
  },

  async getTemplate(id: string): Promise<CardTemplate> {
    return request(`/templates/${id}`);
  },

  async createTemplate(template: CardTemplate): Promise<CardTemplate> {
    return request('/templates', {
      method: 'POST',
      body: JSON.stringify(template),
    });
  },

  async updateTemplate(id: string, template: Partial<CardTemplate>): Promise<CardTemplate> {
    return request(`/templates/${id}`, {
      method: 'PUT',
      body: JSON.stringify(template),
    });
  },

  async deleteTemplate(id: string): Promise<{ success: boolean }> {
    return request(`/templates/${id}`, {
      method: 'DELETE',
    });
  },

  // 3D 场景与台面模板库 (Scene 3D Templates)
  async getScene3dTemplates(): Promise<Scene3DTemplate[]> {
    return request('/scene3d-templates');
  },

  async createScene3dTemplate(tpl: Scene3DTemplate): Promise<Scene3DTemplate> {
    return request('/scene3d-templates', {
      method: 'POST',
      body: JSON.stringify(tpl),
    });
  },

  async updateScene3dTemplate(
    id: string,
    tpl: Partial<Scene3DTemplate>
  ): Promise<Scene3DTemplate> {
    return request(`/scene3d-templates/${id}`, {
      method: 'PUT',
      body: JSON.stringify(tpl),
    });
  },

  async deleteScene3dTemplate(id: string): Promise<{ success: boolean }> {
    return request(`/scene3d-templates/${id}`, {
      method: 'DELETE',
    });
  },

  // 固定目录素材一键扫描绑定
  async syncDropAssets(cardCodes?: string[]): Promise<{
    success: boolean;
    scannedCount: number;
    updatedCardCount: number;
    dropRoot: string;
    results: {
      cardId: string;
      cardCode: string;
      title: string;
      folder: string;
      boundFields: string[];
      missingRequired: string[];
    }[];
  }> {
    return request('/cards/sync-drop-assets', {
      method: 'POST',
      body: JSON.stringify({ cardCodes }),
    });
  },

  // 批量套用卡片模板 / 卡包模板 / 3D 场景模板
  async batchApplyTemplates(payload: {
    cardIds: string[];
    frameTemplateId?: string;
    packTemplateId?: string | null;
    scene3dTemplateId?: string | null;
  }): Promise<{ success: boolean; updatedCount: number }> {
    return request('/cards/batch-apply-templates', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // 兼容别名
  async getFrames(): Promise<FrameTemplate[]> {
    return this.getTemplates();
  },

  async createFrame(frame: FrameTemplate): Promise<FrameTemplate> {
    return this.createTemplate(frame);
  },

  async updateFrame(id: string, frame: Partial<FrameTemplate>): Promise<FrameTemplate> {
    return this.updateTemplate(id, frame);
  },

  async deleteFrame(id: string): Promise<{ success: boolean }> {
    return this.deleteTemplate(id);
  },

  // 属性标签库 (Tag Library)
  async getTags(): Promise<TagLibraryItem[]> {
    return request('/tags');
  },

  async createTag(tag: TagLibraryItem): Promise<TagLibraryItem> {
    return request('/tags', {
      method: 'POST',
      body: JSON.stringify(tag),
    });
  },

  async deleteTag(id: string): Promise<{ success: boolean }> {
    return request(`/tags/${id}`, {
      method: 'DELETE',
    });
  },

  // 素材库
  async getAssets(type?: AssetType): Promise<AssetRecord[]> {
    const qs = type ? `?type=${type}` : '';
    return request(`/assets${qs}`);
  },

  async uploadAssetFile(file: File, assetType: AssetType = 'OTHER', name?: string): Promise<AssetRecord> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('assetType', assetType);
    if (name) formData.append('name', name);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);

    const headers: Record<string, string> = {};
    if (adminToken) {
      headers['x-lifepack-admin-token'] = adminToken;
    }

    try {
      const res = await fetch(`${API_BASE}/assets/upload`, {
        method: 'POST',
        headers,
        body: formData,
        signal: controller.signal,
      });

      if (!res.ok) {
        let errMessage = `上传失败: HTTP ${res.status}`;
        try {
          const err = await res.json();
          if (err.error) errMessage = err.error;
        } catch {
          // ignore
        }
        throw new Error(errMessage);
      }

      return res.json();
    } catch (error: any) {
      if (error.name === 'AbortError') {
        throw new Error(`文件上传超时 (${Math.round(UPLOAD_TIMEOUT_MS / 1000)}s)`);
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  },

  async uploadAssetDataUrl(dataUrl: string, name: string, assetType: AssetType = 'PREVIEW'): Promise<AssetRecord> {
    return request('/assets/dataurl', {
      method: 'POST',
      body: JSON.stringify({ dataUrl, name, assetType }),
    });
  },

  async uploadModelFile(
    file: File,
    options?: { cardCode?: string; kind?: 'model' | 'diorama' }
  ): Promise<{ url: string; fileName: string; size: number; kind: string }> {
    const formData = new FormData();
    formData.append('file', file);
    if (options?.cardCode) formData.append('cardCode', options.cardCode);
    if (options?.kind) formData.append('kind', options.kind);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 120000);
    const headers: Record<string, string> = {};
    if (adminToken) headers['x-lifepack-admin-token'] = adminToken;

    try {
      const res = await fetch(`${API_BASE}/assets/upload-model`, {
        method: 'POST',
        headers,
        body: formData,
        signal: controller.signal,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `3D 模型上传失败: HTTP ${res.status}`);
      }
      return res.json();
    } finally {
      clearTimeout(timeoutId);
    }
  },

  async deleteAsset(id: string): Promise<{ success: boolean }> {
    return request(`/assets/${id}`, {
      method: 'DELETE',
    });
  },

  // 备份与恢复
  async exportBackup(): Promise<any> {
    return request('/backup/export');
  },

  async importBackup(data: any): Promise<{ success: boolean; count: number }> {
    return request('/backup/import', {
      method: 'POST',
      body: JSON.stringify({ data }),
    });
  },

  // AI 热点制卡工坊
  async generateHotTopicCard(payload: {
    topic: string;
    moodHint?: string;
    weatherHint?: string;
    rarityHint?: string;
    apiBaseUrl?: string;
    apiKey?: string;
    model?: string;
  }): Promise<{
    source: string;
    warning?: string;
    draft: any;
  }> {
    return request('/ai/generate-hottopic-card', {
      method: 'POST',
      timeoutMs: 25000,
      body: JSON.stringify(payload),
    });
  },

  // ==========================================================================
  // 批量生卡工坊 (Batch Gemini Studio)
  // ==========================================================================
  async getBatchIpRefs(): Promise<{
    ipRefsDir: string;
    readyCount: number;
    totalCount: number;
    allReady: boolean;
    missingFiles: string[];
    apiKeyConfigured: boolean;
    defaultImageModel: string;
    defaultTextModel: string;
    defaultImageSize: string;
    defaultCandidates: number;
    defaultConcurrency: number;
    items: {
      ipId: string;
      zhName: string;
      enName: string;
      expectedFileName: string;
      anchorPrompt: string;
      ready: boolean;
      fileName: string | null;
      previewUrl: string | null;
    }[];
  }> {
    return request('/batch/ip-refs');
  },

  async listBatchJobs(): Promise<{
    jobs: {
      jobId: string;
      sourceName: string;
      createdAt: string;
      updatedAt: string;
      total: number;
      completed: number;
      failed: number;
      running: boolean;
    }[];
    importFiles: string[];
    importsDir: string;
  }> {
    return request('/batch/jobs');
  },

  async parseBatchCsvFile(file: File): Promise<any> {
    const formData = new FormData();
    formData.append('file', file);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);
    const headers: Record<string, string> = {};
    if (adminToken) headers['x-lifepack-admin-token'] = adminToken;
    try {
      const res = await fetch(`${API_BASE}/batch/parse-csv`, {
        method: 'POST',
        headers,
        body: formData,
        signal: controller.signal,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `CSV 解析失败: HTTP ${res.status}`);
      }
      return res.json();
    } finally {
      clearTimeout(timeoutId);
    }
  },

  async parseBatchImportFile(importFileName: string): Promise<any> {
    return request('/batch/parse-csv', {
      method: 'POST',
      body: JSON.stringify({ importFileName }),
    });
  },

  async updateBatchRows(jobId: string, rows: any[]): Promise<any> {
    return request(`/batch/rows/${encodeURIComponent(jobId)}`, {
      method: 'PUT',
      body: JSON.stringify({ rows }),
    });
  },

  async expandBatchPrompts(jobId: string, rowIds?: string[]): Promise<any> {
    return request('/batch/expand-prompts', {
      method: 'POST',
      timeoutMs: 120000,
      body: JSON.stringify({ jobId, rowIds }),
    });
  },

  async startBatchGenerate(payload: {
    jobId: string;
    rowIds?: string[];
    forceRegenerate?: boolean;
    candidatesPerCard?: number;
    imageSize?: '1K' | '2K' | '4K';
    concurrency?: number;
  }): Promise<{ status: string; jobId: string }> {
    return request('/batch/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getBatchStatus(jobId: string): Promise<any> {
    return request(`/batch/status/${encodeURIComponent(jobId)}`);
  },

  async selectBatchCandidate(
    jobId: string,
    cardCode: string,
    selectedCandidateUrl: string
  ): Promise<any> {
    return request('/batch/select-candidate', {
      method: 'POST',
      body: JSON.stringify({ jobId, cardCode, selectedCandidateUrl }),
    });
  },

  async splitBatchCardLayers(payload: {
    jobId: string;
    cardCode: string;
    selectedCandidateUrl?: string;
    imageSize?: '1K' | '2K' | '4K';
  }): Promise<{
    cardCode: string;
    previewUrl: string;
    backgroundImage: string;
    subjectImage: string;
    engine: string;
  }> {
    return request('/batch/split-layers', {
      method: 'POST',
      timeoutMs: 120000,
      body: JSON.stringify(payload),
    });
  },

  async commitBatchJob(payload: {
    jobId: string;
    selectedItems?: { cardCode: string; selectedCandidateUrl?: string }[];
    mode?: 'skip' | 'overwrite';
  }): Promise<{
    importedCount: number;
    skippedCount: number;
    cardIds: string[];
    skipped: string[];
  }> {
    return request('/batch/commit', {
      method: 'POST',
      timeoutMs: UPLOAD_TIMEOUT_MS,
      body: JSON.stringify(payload),
    });
  },
};
