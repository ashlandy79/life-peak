import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Copy,
  Trash2,
  ExternalLink,
  Clock,
  Compass,
  Sparkles,
  Download,
  Upload,
  AlertCircle,
  LayoutGrid,
  Table as TableIcon,
  FolderSync,
  CheckCircle2,
  ClipboardList,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Box,
  Layers,
  Package,
  Play,
} from 'lucide-react';
import type {
  CardDefinition,
  CardTemplate,
  ContentCategory,
  ContentSeries,
  DigitalPackDefinition,
  Scene3DTemplate,
} from '../../core/lifepackTypes';
import {
  DEFAULT_LIFE_SEAL_META,
  DEFAULT_TCG_PARAMETERS,
} from '../../core/parameters';
import {
  computeCardPipelineSummary,
  resolveCardPack,
  resolveCardTemplate,
} from '../../core/cardPipelineRules';
import { CardDetailChecklistDrawer } from '../CardDetailChecklistDrawer';
import { api } from '../../services/api';
import { buildV1CatalogManifest } from '../../utils/v1Manifest';

interface CardLibraryViewProps {
  cards: CardDefinition[];
  seriesList: ContentSeries[];
  categories: ContentCategory[];
  templates?: CardTemplate[];
  packs?: DigitalPackDefinition[];
  scene3dTemplates?: Scene3DTemplate[];
  onOpenCardStudio: (cardId: string) => void;
  onOpenShowcase?: (cardId: string) => void;
  onNewCard: () => void;
  onCloneCard: (cardId: string) => void;
  onDeleteCard: (cardId: string) => void;
  onExportCard: (card: CardDefinition) => void;
  onAiCardCreated?: (cardId: string) => Promise<void> | void;
  onBatchImported?: () => Promise<void> | void;
}

function parseCsvText(csvText: string): Record<string, string>[] {
  const cleaned = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inQuotes) {
      if (ch === '"' && cleaned[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field.replace(/\r$/, ''));
      if (row.some((cell) => cell.trim() !== '')) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.replace(/\r$/, ''));
    if (row.some((cell) => cell.trim() !== '')) {
      rows.push(row);
    }
  }
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.trim());
  return rows.slice(1).map((cols) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = (cols[idx] ?? '').trim();
    });
    return obj;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`读取文件失败: ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export const CardLibraryView: React.FC<CardLibraryViewProps> = ({
  cards,
  seriesList,
  categories,
  templates = [],
  packs = [],
  scene3dTemplates = [],
  onOpenCardStudio,
  onOpenShowcase,
  onNewCard,
  onCloneCard,
  onDeleteCard,
  onExportCard,
  onAiCardCreated,
  onBatchImported,
}) => {
  const [search, setSearch] = useState('');
  const [selectedSeries, setSelectedSeries] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selected3dFilter, setSelected3dFilter] = useState<'all' | 'needs3d' | 'no3d'>('all');

  // 视图切换（默认分页表格，可切回网格）+ 分页与排序
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [sortBy, setSortBy] = useState<'cardCode' | 'title' | 'status' | 'updatedAt'>('cardCode');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  // 多选与批量套用模板
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkFrameTplId, setBulkFrameTplId] = useState<string>('');
  const [bulkPackTplId, setBulkPackTplId] = useState<string>('');
  const [bulkScene3dId, setBulkScene3dId] = useState<string>('');
  const [applyingBulk, setApplyingBulk] = useState<boolean>(false);

  // 详情勾选抽屉 & 本地素材目录一键同步
  const [detailCardId, setDetailCardId] = useState<string | null>(null);
  const [syncingDrop, setSyncingDrop] = useState<boolean>(false);
  const [syncBanner, setSyncBanner] = useState<string>('');

  // 批量导入 CSV/JSON + 图层匹配工坊状态
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchRows, setBatchRows] = useState<Record<string, any>[]>([]);
  const [batchMode, setBatchMode] = useState<'skip' | 'overwrite'>('skip');
  const [batchImporting, setBatchImporting] = useState(false);
  const [batchResultMsg, setBatchResultMsg] = useState('');
  const [batchLayerFiles, setBatchLayerFiles] = useState<
    Record<string, { bg?: File; midground?: File; subject?: File; structure?: File }>
  >({});

  const handleExportV1Manifest = () => {
    const targetList =
      selectedIds.length > 0
        ? cards.filter((c) => selectedIds.includes(c.id))
        : filteredCards;
    const manifest = buildV1CatalogManifest(targetList, 'lifepack-v1-featured');
    const blob = new Blob([JSON.stringify(manifest, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lifepack-v1-manifest-${targetList.length}cards.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  // AI 热点制卡工坊状态
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [aiWeatherHint, setAiWeatherHint] = useState('sunny');
  const [aiMoodHint, setAiMoodHint] = useState('curious');
  const [aiRarityHint, setAiRarityHint] = useState('RARE');
  const [aiEndpoint, setAiEndpoint] = useState('');
  const [aiApiKey, setAiApiKey] = useState('');
  const [aiModel, setAiModel] = useState('gpt-4o-mini');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiDraft, setAiDraft] = useState<any | null>(null);
  const [aiSourceNotice, setAiSourceNotice] = useState('');
  const [aiSaving, setAiSaving] = useState(false);

  const filteredCards = useMemo(() => {
    const list = cards.filter((card) => {
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchText =
          card.cardCode.toLowerCase().includes(q) ||
          card.title.toLowerCase().includes(q) ||
          card.internalName.toLowerCase().includes(q) ||
          card.task.description.toLowerCase().includes(q) ||
          (card.productionSpec?.characterName || '').toLowerCase().includes(q);
        if (!matchText) return false;
      }
      if (selectedSeries !== 'all' && card.seriesId !== selectedSeries) {
        return false;
      }
      if (selectedCategory !== 'all' && card.primaryCategoryId !== selectedCategory) {
        return false;
      }
      if (selectedStatus !== 'all' && card.status !== selectedStatus) {
        return false;
      }
      if (selected3dFilter !== 'all') {
        const summary = computeCardPipelineSummary(card, templates, packs, scene3dTemplates);
        if (selected3dFilter === 'needs3d' && !summary.requires3d) return false;
        if (selected3dFilter === 'no3d' && summary.requires3d) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1;
      if (sortBy === 'cardCode') return a.cardCode.localeCompare(b.cardCode) * mul;
      if (sortBy === 'title') return a.title.localeCompare(b.title, 'zh-CN') * mul;
      if (sortBy === 'status') return a.status.localeCompare(b.status) * mul;
      return (a.updatedAt || '').localeCompare(b.updatedAt || '') * mul;
    });
  }, [
    cards,
    search,
    selectedSeries,
    selectedCategory,
    selectedStatus,
    selected3dFilter,
    sortBy,
    sortDir,
    templates,
    packs,
    scene3dTemplates,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredCards.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedCards = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredCards.slice(start, start + pageSize);
  }, [filteredCards, safePage, pageSize]);

  useEffect(() => {
    setPage(1);
  }, [search, selectedSeries, selectedCategory, selectedStatus, selected3dFilter, pageSize]);

  const toggleSort = (col: 'cardCode' | 'title' | 'status' | 'updatedAt') => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  const allPageSelected =
    pagedCards.length > 0 && pagedCards.every((c) => selectedIds.includes(c.id));

  const toggleSelectPageAll = () => {
    if (allPageSelected) {
      const pageIdSet = new Set(pagedCards.map((c) => c.id));
      setSelectedIds((prev) => prev.filter((id) => !pageIdSet.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...pagedCards.map((c) => c.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSyncDropAssets = async () => {
    setSyncingDrop(true);
    setSyncBanner('');
    try {
      const res = await api.syncDropAssets();
      const newlyBound = res.results.filter((r) => r.boundFields.length > 0);
      if (newlyBound.length > 0) {
        setSyncBanner(
          `同步完成：已为 ${newlyBound.length} 张卡片自动绑定本地素材（${newlyBound
            .map((r) => `${r.cardCode}: ${r.boundFields.join('/')}`)
            .join('；')}）`
        );
      } else {
        setSyncBanner(
          `已扫描 ${res.scannedCount} 张卡片目录（managment/public/cards/<cardCode>/），暂未检测到新增素材文件。点击任意卡片行可查看详细投放路径与勾选状态。`
        );
      }
      if (onBatchImported) await onBatchImported();
    } catch (err: any) {
      setSyncBanner(`扫描同步失败：${err?.message || err}`);
    } finally {
      setSyncingDrop(false);
    }
  };

  const handleBulkApplyTemplates = async () => {
    if (selectedIds.length === 0) return;
    if (!bulkFrameTplId && !bulkPackTplId && !bulkScene3dId) {
      alert('请至少选择一项要批量套用的模板（卡片模板 / 卡包模板 / 3D 模板）');
      return;
    }
    setApplyingBulk(true);
    try {
      const res = await api.batchApplyTemplates({
        cardIds: selectedIds,
        ...(bulkFrameTplId ? { frameTemplateId: bulkFrameTplId } : {}),
        ...(bulkPackTplId ? { packTemplateId: bulkPackTplId } : {}),
        ...(bulkScene3dId ? { scene3dTemplateId: bulkScene3dId } : {}),
      });
      setSyncBanner(`已为 ${res.updatedCount} 张选中卡片批量套用模板配置。`);
      setSelectedIds([]);
      if (onBatchImported) await onBatchImported();
    } catch (err: any) {
      alert(`批量套用失败：${err?.message || err}`);
    } finally {
      setApplyingBulk(false);
    }
  };

  const detailCard = cards.find((c) => c.id === detailCardId) || null;

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-5 max-w-[1440px] mx-auto w-full">
      {/* 头部标题与控制栏 */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-black text-neutral-100">卡片资产库</h2>
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-neutral-800 text-cyan-300 border border-neutral-700">
              共 {cards.length} 张 · 筛选 {filteredCards.length} 张
            </span>
          </div>
          <p className="text-xs text-neutral-400 mt-1">
            分页表格统一管理卡片文案、模板套用、3D 需求判定与素材完备勾选；点击任意行可查看详情勾选清单与固定目录投放路径。
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* 表格 / 网格视图切换 */}
          <div className="flex items-center p-0.5 rounded-xl bg-neutral-900 border border-neutral-800">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-all cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-neutral-800 text-cyan-300 border border-cyan-500/30'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
              title="分页表格视图"
            >
              <TableIcon className="w-3.5 h-3.5" />
              表格
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-all cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-neutral-800 text-cyan-300 border border-cyan-500/30'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
              title="卡片缩略图网格视图"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              网格
            </button>
          </div>

          <button
            type="button"
            disabled={syncingDrop}
            onClick={() => void handleSyncDropAssets()}
            className="px-3 py-2 rounded-xl bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-300 border border-emerald-500/40 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
            title="自动扫描 managment/public/cards/<cardCode>/ 下的图片与 .glb 并一键绑定"
          >
            <FolderSync className={`w-4 h-4 ${syncingDrop ? 'animate-spin' : ''}`} />
            {syncingDrop ? '扫描同步中...' : '扫描本地素材目录'}
          </button>

          <button
            type="button"
            onClick={handleExportV1Manifest}
            className="px-3 py-2 rounded-xl bg-amber-950/60 hover:bg-amber-900/60 text-amber-300 border border-amber-500/40 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
            title="导出符合 LIFE PACK V1.0 §6.3 契约标准的 manifest.json"
          >
            <Download className="w-4 h-4 text-amber-400" />
            导出 V1 Manifest
          </button>

          <button
            type="button"
            onClick={() => {
              setBatchResultMsg('');
              setBatchModalOpen(true);
            }}
            className="px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-cyan-300 border border-cyan-500/40 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <Upload className="w-4 h-4 text-cyan-400" />
            批量导入 CSV/JSON
          </button>

          <button
            type="button"
            onClick={() => setAiModalOpen(true)}
            className="px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-purple-300 border border-purple-500/40 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-purple-400" />
            AI 热点制卡
          </button>

          <button
            onClick={onNewCard}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-neutral-950 font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-cyan-500/20 transition-all hover:scale-[1.02] cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            新建卡片
          </button>
        </div>
      </div>

      {syncBanner && (
        <div className="px-4 py-2.5 rounded-xl bg-cyan-950/40 border border-cyan-500/35 text-xs text-cyan-200 flex items-center justify-between gap-3">
          <span>{syncBanner}</span>
          <button
            type="button"
            onClick={() => setSyncBanner('')}
            className="text-[11px] text-neutral-400 hover:text-white shrink-0 cursor-pointer"
          >
            关闭
          </button>
        </div>
      )}

      {/* 筛选与搜索条 */}
      <div className="p-3.5 rounded-xl bg-neutral-900 border border-neutral-800 flex flex-wrap items-center gap-2.5">
        <div className="flex-1 min-w-[220px] relative">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-neutral-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索卡号 (LP-0105)、标题、角色名或任务文案..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-neutral-950 border border-neutral-700 text-xs text-neutral-200 outline-none focus:border-cyan-400 transition-colors"
          />
        </div>

        <select
          value={selectedSeries}
          onChange={(e) => setSelectedSeries(e.target.value)}
          className="bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-neutral-300 outline-none focus:border-cyan-400"
        >
          <option value="all">全部系列</option>
          {seriesList.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-neutral-300 outline-none focus:border-cyan-400"
        >
          <option value="all">全部分类</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={selected3dFilter}
          onChange={(e) => setSelected3dFilter(e.target.value as any)}
          className="bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-neutral-300 outline-none focus:border-cyan-400"
        >
          <option value="all">全部 3D 规则</option>
          <option value="needs3d">仅看需要 3D</option>
          <option value="no3d">仅看免 3D</option>
        </select>

        <select
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
          className="bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-neutral-300 outline-none focus:border-cyan-400"
        >
          <option value="all">全部状态</option>
          <option value="DRAFT">草稿 (DRAFT)</option>
          <option value="READY_FOR_REVIEW">待评审 (READY_FOR_REVIEW)</option>
          <option value="READY_FOR_EXPORT">可导出 (READY_FOR_EXPORT)</option>
          <option value="ARCHIVED">已归档 (ARCHIVED)</option>
        </select>
      </div>

      {/* 多选批量套用模板条 */}
      {selectedIds.length > 0 && (
        <div className="p-3 rounded-xl bg-cyan-950/35 border border-cyan-500/40 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="font-bold text-cyan-200 flex items-center gap-2">
            <span>已勾选 {selectedIds.length} 张卡片</span>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-[11px] font-normal text-neutral-400 hover:text-white underline cursor-pointer"
            >
              取消全选
            </button>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={bulkFrameTplId}
              onChange={(e) => setBulkFrameTplId(e.target.value)}
              className="bg-neutral-950 border border-neutral-700 rounded-lg px-2 py-1 text-xs text-neutral-200"
            >
              <option value="">卡片模板（不修改）</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  [{t.rarityBadge || t.rarityTier}] {t.name}
                </option>
              ))}
            </select>
            <select
              value={bulkPackTplId}
              onChange={(e) => setBulkPackTplId(e.target.value)}
              className="bg-neutral-950 border border-neutral-700 rounded-lg px-2 py-1 text-xs text-neutral-200"
            >
              <option value="">卡包模板（不修改）</option>
              {packs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.packCode} · {p.title}
                </option>
              ))}
            </select>
            <select
              value={bulkScene3dId}
              onChange={(e) => setBulkScene3dId(e.target.value)}
              className="bg-neutral-950 border border-neutral-700 rounded-lg px-2 py-1 text-xs text-neutral-200"
            >
              <option value="">3D 模板（不修改）</option>
              {scene3dTemplates.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.templateCode} · {s.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={applyingBulk}
              onClick={() => void handleBulkApplyTemplates()}
              className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-neutral-950 font-extrabold text-xs cursor-pointer disabled:opacity-50"
            >
              {applyingBulk ? '套用中...' : '一键批量套用'}
            </button>
          </div>
        </div>
      )}

      {/* 卡片资产主体展示区（分页表格 / 网格切换） */}
      {filteredCards.length > 0 ? (
        <>
          {viewMode === 'table' ? (
            <div className="rounded-2xl border border-neutral-800 bg-neutral-900/80 overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-neutral-800 bg-neutral-950/90 text-[11px] text-neutral-400 font-semibold">
                      <th className="py-3 pl-4 pr-2 w-10">
                        <input
                          type="checkbox"
                          checked={allPageSelected}
                          onChange={toggleSelectPageAll}
                          className="accent-cyan-400 cursor-pointer"
                          title="勾选当前页"
                        />
                      </th>
                      <th className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('cardCode')}
                          className="flex items-center gap-1 hover:text-cyan-300 cursor-pointer"
                        >
                          卡片与编号
                          <ArrowUpDown className="w-3 h-3 opacity-60" />
                        </button>
                      </th>
                      <th className="py-3 px-3">角色 / 分类</th>
                      <th className="py-3 px-3">01 卡片模板 & 等级</th>
                      <th className="py-3 px-3">02 卡包模板</th>
                      <th className="py-3 px-3">03 3D 模板状态</th>
                      <th className="py-3 px-3">素材完备勾选</th>
                      <th className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('status')}
                          className="flex items-center gap-1 hover:text-cyan-300 cursor-pointer"
                        >
                          状态
                          <ArrowUpDown className="w-3 h-3 opacity-60" />
                        </button>
                      </th>
                      <th className="py-3 pl-3 pr-4 text-right">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-800/80">
                    {pagedCards.map((card) => {
                      const summary = computeCardPipelineSummary(
                        card,
                        templates,
                        packs,
                        scene3dTemplates
                      );
                      const cardTpl = resolveCardTemplate(card, templates);
                      const packTpl = resolveCardPack(card, packs);
                      const catObj = categories.find((c) => c.id === card.primaryCategoryId);
                      const checked = selectedIds.includes(card.id);
                      const thumb =
                        card.visual.compositePreviewAssetId ||
                        card.visual.thumbnailAssetId ||
                        card.visual.backgroundAssetId;

                      return (
                        <tr
                          key={card.id}
                          onClick={() => setDetailCardId(card.id)}
                          className={`group transition-colors cursor-pointer ${
                            checked
                              ? 'bg-cyan-950/25 hover:bg-cyan-950/35'
                              : 'hover:bg-neutral-800/45'
                          }`}
                        >
                          <td
                            className="py-3 pl-4 pr-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSelectOne(card.id)}
                              className="accent-cyan-400 cursor-pointer"
                            />
                          </td>

                          {/* 缩略图 + 编号 + 标题 */}
                          <td className="py-3 px-3 min-w-[230px]">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-13 rounded-lg bg-neutral-950 border border-neutral-800 overflow-hidden shrink-0 flex items-center justify-center">
                                {thumb ? (
                                  <img
                                    src={thumb}
                                    alt={card.title}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <Layers className="w-4 h-4 text-neutral-600" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono text-[11px] font-bold text-cyan-300">
                                    {card.cardCode}
                                  </span>
                                  <span className="font-bold text-neutral-100 group-hover:text-cyan-200 truncate max-w-[160px]">
                                    {card.title}
                                  </span>
                                </div>
                                <div className="text-[11px] text-neutral-400 truncate max-w-[220px] mt-0.5">
                                  {card.task?.title || card.subtitle || '暂无任务文案'}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* 角色 / 分类 */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="text-neutral-200 font-medium">
                              {card.productionSpec?.characterName
                                ? `${card.productionSpec.characterName}${
                                    card.productionSpec.characterMbti
                                      ? ` · ${card.productionSpec.characterMbti}`
                                      : ''
                                  }`
                                : '通用角色'}
                            </div>
                            <div className="text-[10px] text-neutral-500 mt-0.5">
                              {catObj?.name || '未分类'}
                              {card.productionSpec?.secondaryCharacterNames?.length
                                ? ` · 双人(+${card.productionSpec.secondaryCharacterNames.join('/')})`
                                : ''}
                            </div>
                          </td>

                          {/* 01 卡片模板 */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            {cardTpl ? (
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="text-[10px] px-1.5 py-0.5 rounded font-bold text-neutral-950"
                                  style={{
                                    backgroundColor:
                                      cardTpl.outerBorder?.color ||
                                      cardTpl.borderCustomColor ||
                                      '#67e8f9',
                                  }}
                                >
                                  {cardTpl.rarityBadge || cardTpl.rarityTier}
                                </span>
                                <span className="text-neutral-200 truncate max-w-[120px]">
                                  {cardTpl.name}
                                </span>
                              </div>
                            ) : (
                              <span className="text-neutral-500">未绑定</span>
                            )}
                          </td>

                          {/* 02 卡包模板 */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            {packTpl ? (
                              <span className="inline-flex items-center gap-1 text-blue-300 bg-blue-950/50 border border-blue-500/30 px-2 py-0.5 rounded-md text-[11px]">
                                <Package className="w-3 h-3" />
                                {packTpl.packCode}
                              </span>
                            ) : (
                              <span className="text-neutral-500">未绑定</span>
                            )}
                          </td>

                          {/* 03 3D 模板状态 */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            {!summary.requires3d ? (
                              <span className="text-[10px] px-2 py-0.5 rounded-md bg-neutral-950 border border-neutral-800 text-neutral-500">
                                免 3D（按等级）
                              </span>
                            ) : summary.model3dAssetReady ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-950/70 border border-emerald-500/35 text-emerald-300">
                                <Box className="w-3 h-3" />
                                需3D · 已配齐
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-950/60 border border-amber-500/35 text-amber-300">
                                <Box className="w-3 h-3" />
                                需3D · 待投GLB
                              </span>
                            )}
                          </td>

                          {/* 素材完备勾选 */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <div className="w-16 h-1.5 rounded-full bg-neutral-800 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    summary.completedChecks === summary.totalRequiredChecks
                                      ? 'bg-emerald-400'
                                      : 'bg-cyan-400'
                                  }`}
                                  style={{
                                    width: `${
                                      summary.totalRequiredChecks > 0
                                        ? Math.round(
                                            (summary.completedChecks /
                                              summary.totalRequiredChecks) *
                                              100
                                          )
                                        : 0
                                    }%`,
                                  }}
                                />
                              </div>
                              <span className="font-mono text-[11px] text-neutral-300">
                                {summary.completedChecks}/{summary.totalRequiredChecks}
                              </span>
                              {summary.allReady && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                              )}
                            </div>
                          </td>

                          {/* 状态 */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                card.status === 'READY_FOR_EXPORT'
                                  ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40'
                                  : card.status === 'READY_FOR_REVIEW'
                                  ? 'bg-blue-950/80 text-blue-300 border-blue-500/40'
                                  : 'bg-neutral-950 text-neutral-400 border-neutral-700'
                              }`}
                            >
                              {card.status === 'READY_FOR_EXPORT'
                                ? '可导出'
                                : card.status === 'READY_FOR_REVIEW'
                                ? '待评审'
                                : card.status === 'ARCHIVED'
                                ? '已归档'
                                : '草稿'}
                            </span>
                          </td>

                          {/* 操作列 */}
                          <td
                            className="py-3 pl-3 pr-4 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center gap-1">
                              {onOpenShowcase && (
                                <button
                                  type="button"
                                  onClick={() => onOpenShowcase(card.id)}
                                  className="px-2 py-1 rounded-lg bg-gradient-to-r from-indigo-500/25 to-cyan-500/25 hover:from-indigo-500/40 hover:to-cyan-500/40 border border-cyan-400/40 text-cyan-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                  title="连贯体验：撕卡包 → 卡片弹出 → 解封 → 3D 化"
                                >
                                  <Play className="w-3 h-3 fill-current" />
                                  展示
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setDetailCardId(card.id)}
                                className="px-2 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                title="查看详情与素材勾选清单"
                              >
                                <ClipboardList className="w-3 h-3" />
                                详情/勾选
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenCardStudio(card.id)}
                                className="px-2 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                title="进入卡面制作台"
                              >
                                制作
                                <ExternalLink className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onCloneCard(card.id)}
                                title="克隆副本"
                                className="p-1.5 rounded-lg text-neutral-400 hover:text-cyan-300 hover:bg-neutral-800 cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onExportCard(card)}
                                title="导出 JSON"
                                className="p-1.5 rounded-lg text-neutral-400 hover:text-cyan-300 hover:bg-neutral-800 cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteCard(card.id)}
                                title="删除卡片"
                                className="p-1.5 rounded-lg text-neutral-400 hover:text-red-400 hover:bg-neutral-800 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
              {pagedCards.map((card) => {
                const summary = computeCardPipelineSummary(
                  card,
                  templates,
                  packs,
                  scene3dTemplates
                );
                return (
                  <div
                    key={card.id}
                    className="rounded-2xl bg-neutral-900 border border-neutral-800 hover:border-cyan-500/50 transition-all flex flex-col overflow-hidden group shadow-md hover:shadow-cyan-500/10"
                  >
                    <div
                      onClick={() => setDetailCardId(card.id)}
                      className="aspect-[3/4] w-full bg-neutral-950 relative overflow-hidden cursor-pointer flex items-center justify-center group-hover:brightness-105 transition-all"
                    >
                      {card.visual.compositePreviewAssetId || card.visual.thumbnailAssetId ? (
                        <img
                          src={
                            card.visual.compositePreviewAssetId ||
                            card.visual.thumbnailAssetId ||
                            ''
                          }
                          alt={card.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center text-neutral-600 gap-2 px-4 text-center">
                          <Sparkles className="w-8 h-8 opacity-40" />
                          <span className="text-[10px] font-mono">
                            待投放素材 ({summary.completedChecks}/{summary.totalRequiredChecks})
                          </span>
                          <span className="text-[11px] text-cyan-400/80 underline font-medium">
                            点击查看勾选与投放路径
                          </span>
                        </div>
                      )}

                      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-black/80 backdrop-blur-md text-[10px] font-mono font-bold text-cyan-300 border border-cyan-500/30">
                          {card.cardCode}
                        </span>
                      </div>

                      <div className="absolute top-2.5 right-2.5">
                        <span
                          className={`text-[9px] font-bold px-2 py-0.5 rounded-full backdrop-blur-md border ${
                            summary.requires3d
                              ? 'bg-sky-950/85 text-sky-300 border-sky-500/40'
                              : 'bg-neutral-900/85 text-neutral-400 border-neutral-700'
                          }`}
                        >
                          {summary.requires3d ? '需3D' : '免3D'}
                        </span>
                      </div>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div>
                        <h3
                          onClick={() => setDetailCardId(card.id)}
                          className="text-sm font-bold text-neutral-100 hover:text-cyan-300 cursor-pointer transition-colors line-clamp-1"
                        >
                          {card.title}
                        </h3>
                        <p className="text-xs text-neutral-400 line-clamp-2 mt-1 leading-relaxed">
                          {card.task.description || card.subtitle || '暂无任务文案'}
                        </p>
                      </div>

                      <div className="space-y-2 pt-2 border-t border-neutral-800/80">
                        <div className="flex items-center justify-between text-[11px] text-neutral-400">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-cyan-400" />
                            {card.task.estimatedMinutes} 分钟
                          </span>
                          <span className="flex items-center gap-1">
                            <Compass className="w-3.5 h-3.5 text-purple-400" />
                            完备 {summary.completedChecks}/{summary.totalRequiredChecks}
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 flex items-center justify-between border-t border-neutral-800">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailCardId(card.id)}
                            className="px-2 py-1 rounded-lg bg-cyan-500/15 text-cyan-300 text-[11px] font-bold cursor-pointer"
                          >
                            详情勾选
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteCard(card.id)}
                            title="删除卡片"
                            className="p-1.5 rounded-lg text-neutral-400 hover:text-red-400 hover:bg-neutral-800 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onOpenCardStudio(card.id)}
                          className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-cyan-300 flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          工坊制作
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 分页控制栏 */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-neutral-900 border border-neutral-800 text-xs text-neutral-400">
            <div className="flex items-center gap-2">
              <span>
                显示第{' '}
                <strong className="text-neutral-200 font-mono">
                  {(safePage - 1) * pageSize + 1}
                </strong>{' '}
                -{' '}
                <strong className="text-neutral-200 font-mono">
                  {Math.min(safePage * pageSize, filteredCards.length)}
                </strong>{' '}
                条，共 <strong className="text-cyan-300 font-mono">{filteredCards.length}</strong> 条
              </span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="bg-neutral-950 border border-neutral-700 rounded-lg px-2 py-1 text-xs text-neutral-200 ml-2"
              >
                <option value={10}>10 条 / 页</option>
                <option value={20}>20 条 / 页</option>
                <option value={50}>50 条 / 页</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded-lg bg-neutral-950 border border-neutral-800 hover:border-neutral-600 disabled:opacity-40 text-neutral-200 flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                上一页
              </button>
              <span className="px-2.5 py-1 font-mono text-neutral-200">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-2.5 py-1 rounded-lg bg-neutral-950 border border-neutral-800 hover:border-neutral-600 disabled:opacity-40 text-neutral-200 flex items-center gap-1 cursor-pointer"
              >
                下一页
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="p-12 text-center rounded-2xl bg-neutral-900 border border-neutral-800 space-y-3">
          <AlertCircle className="w-8 h-8 text-neutral-500 mx-auto" />
          <div className="text-sm font-semibold text-neutral-300">没有找到匹配的卡片资产</div>
          <div className="text-xs text-neutral-500 max-w-sm mx-auto">
            请尝试调整搜索关键词或重置筛选条件，或者点击上方“新建卡片”开启一张新的生活奇遇。
          </div>
          <button
            onClick={onNewCard}
            className="mt-2 px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-cyan-300 rounded-lg border border-neutral-700 transition-colors cursor-pointer"
          >
            新建第一张卡片
          </button>
        </div>
      )}

      {/* 卡片详情与素材勾选抽屉 */}
      <CardDetailChecklistDrawer
        card={detailCard}
        templates={templates}
        packs={packs}
        scene3dTemplates={scene3dTemplates}
        onClose={() => setDetailCardId(null)}
        onRefresh={async () => {
          if (onBatchImported) await onBatchImported();
        }}
        onOpenCardStudio={onOpenCardStudio}
        onOpenShowcase={(cid) => {
          if (onOpenShowcase) {
            onOpenShowcase(cid);
          } else {
            onOpenCardStudio(cid);
          }
        }}
      />

      {/* ✨ Phase 4: AI 热点制卡工坊弹窗 */}
      {aiModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-neutral-900 border border-purple-500/30 rounded-2xl p-6 space-y-4 shadow-2xl text-neutral-100">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-purple-400" />
                <h3 className="text-base font-bold">AI 热点制卡工坊 (Hot-Topic Pipeline)</h3>
              </div>
              <button
                type="button"
                onClick={() => setAiModalOpen(false)}
                className="text-xs text-neutral-400 hover:text-neutral-200 px-2 py-1 rounded bg-neutral-800"
              >
                关闭
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-neutral-300 font-semibold mb-1">
                  网络热点 / 生活主题关键词
                </label>
                <input
                  type="text"
                  value={aiTopic}
                  onChange={(e) => setAiTopic(e.target.value)}
                  placeholder="例如：秋天的第一杯桂花乌龙、雨夜旧书店、路边三花猫..."
                  className="w-full px-3 py-2 rounded-xl bg-neutral-950 border border-neutral-700 text-xs text-neutral-100 outline-none focus:border-purple-400"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-neutral-400 mb-1">适配天气</label>
                  <select
                    value={aiWeatherHint}
                    onChange={(e) => setAiWeatherHint(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-950 border border-neutral-700 text-xs text-neutral-200"
                  >
                    <option value="sunny">晴天微光</option>
                    <option value="rainy">雨天窗畔</option>
                    <option value="cloudy">多云柔和</option>
                    <option value="windy">微风天气</option>
                    <option value="any">全天候</option>
                  </select>
                </div>
                <div>
                  <label className="block text-neutral-400 mb-1">适配心情</label>
                  <select
                    value={aiMoodHint}
                    onChange={(e) => setAiMoodHint(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-950 border border-neutral-700 text-xs text-neutral-200"
                  >
                    <option value="curious">好奇探索</option>
                    <option value="happy">元气雀跃</option>
                    <option value="calm">平静放空</option>
                    <option value="tired">轻微疲惫</option>
                    <option value="anxious">需要安抚</option>
                  </select>
                </div>
                <div>
                  <label className="block text-neutral-400 mb-1">目标稀有度</label>
                  <select
                    value={aiRarityHint}
                    onChange={(e) => setAiRarityHint(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-950 border border-neutral-700 text-xs text-neutral-200"
                  >
                    <option value="NORMAL">NORMAL (普通)</option>
                    <option value="RARE">RARE (稀有)</option>
                    <option value="SUPER_RARE">SUPER_RARE (史诗)</option>
                    <option value="SECRET">SECRET (隐藏)</option>
                  </select>
                </div>
              </div>

              <details className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800">
                <summary className="cursor-pointer text-neutral-400 font-medium">
                  可选：配置第三方 OpenAI 兼容模型 API（留空则使用内置结构化合成器）
                </summary>
                <div className="grid grid-cols-3 gap-2 mt-2.5">
                  <input
                    type="text"
                    value={aiEndpoint}
                    onChange={(e) => setAiEndpoint(e.target.value)}
                    placeholder="Base URL (如 https://api.openai.com/v1)"
                    className="px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 text-[11px]"
                  />
                  <input
                    type="password"
                    value={aiApiKey}
                    onChange={(e) => setAiApiKey(e.target.value)}
                    placeholder="API Key (sk-...)"
                    className="px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 text-[11px]"
                  />
                  <input
                    type="text"
                    value={aiModel}
                    onChange={(e) => setAiModel(e.target.value)}
                    placeholder="模型名 (gpt-4o-mini)"
                    className="px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 text-[11px]"
                  />
                </div>
              </details>

              <button
                type="button"
                disabled={aiGenerating || !aiTopic.trim()}
                onClick={async () => {
                  setAiGenerating(true);
                  setAiSourceNotice('');
                  try {
                    const res = await api.generateHotTopicCard({
                      topic: aiTopic,
                      weatherHint: aiWeatherHint,
                      moodHint: aiMoodHint,
                      rarityHint: aiRarityHint,
                      apiBaseUrl: aiEndpoint || undefined,
                      apiKey: aiApiKey || undefined,
                      model: aiModel || undefined,
                    });
                    setAiDraft(res.draft);
                    setAiSourceNotice(
                      res.warning
                        ? res.warning
                        : res.source === 'llm'
                        ? '已通过外部大模型生成结构化草稿'
                        : '已通过本地热点结构化引擎生成草稿'
                    );
                  } catch (err: any) {
                    alert(err.message || '生成失败');
                  } finally {
                    setAiGenerating(false);
                  }
                }}
                className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs transition-colors disabled:opacity-50 cursor-pointer"
              >
                {aiGenerating ? '正在合成热点卡片企划...' : '生成热点卡片文案、属性与生图 Prompt'}
              </button>

              {aiDraft && (
                <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-purple-300">{aiDraft.title}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-neutral-800 text-cyan-300">
                      {aiDraft.rarity} · {aiDraft.estimatedMinutes || 15}m
                    </span>
                  </div>
                  {aiSourceNotice && (
                    <div className="text-[10px] text-emerald-400">{aiSourceNotice}</div>
                  )}
                  <div className="text-neutral-300">
                    <span className="text-neutral-500">行动挑战：</span>
                    {aiDraft.taskTitle}
                  </div>
                  <div className="text-neutral-400 leading-relaxed">{aiDraft.taskDescription}</div>
                  <div className="text-amber-300/90 italic">“{aiDraft.commentary}”</div>
                  <div className="p-2.5 rounded-lg bg-neutral-900 border border-neutral-800 text-[11px] text-neutral-300 font-mono">
                    <div className="text-[10px] text-cyan-400 mb-1">AI 生图 Prompt（可直接粘入生图工具）：</div>
                    {aiDraft.contextMatch?.imagePrompt}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      disabled={aiSaving}
                      onClick={async () => {
                        setAiSaving(true);
                        try {
                          let nextNum = cards.length + 1;
                          let code = `LP-${String(nextNum).padStart(4, '0')}`;
                          while (cards.some((c) => c.cardCode === code)) {
                            nextNum++;
                            code = `LP-${String(nextNum).padStart(4, '0')}`;
                          }
                          const created = await api.createCard({
                            schemaVersion: '1.0.0',
                            id: `card-${Date.now()}`,
                            cardCode: code,
                            internalName: `热点:${aiDraft.title}`,
                            title: aiDraft.title,
                            subtitle: aiDraft.subtitle || '',
                            description: aiDraft.description || '',
                            locale: 'zh-CN',
                            seriesId: seriesList[0]?.id || null,
                            primaryCategoryId: categories[0]?.id || null,
                            tags: Array.isArray(aiDraft.tags) ? aiDraft.tags : ['热点联动'],
                            characterIds: [],
                            frameTemplateId: null,
                            status: 'DRAFT',
                            version: 1,
                            contextMatch: aiDraft.contextMatch,
                            task: {
                              title: aiDraft.taskTitle || aiDraft.title,
                              description: aiDraft.taskDescription || aiDraft.description || '',
                              steps: ['走进对应生活场景', '完成卡片中的微小行动', '写下一句此刻感受'],
                              completionCriteria: '真实完成一次打卡记录',
                              estimatedMinutes: Number(aiDraft.estimatedMinutes) || 15,
                              difficulty: 'LIGHT',
                              locationType: 'OUTDOOR',
                              budgetLevel: 'FREE',
                              socialIntensity: 'NONE',
                              completionTitle: '今日奇遇已完成',
                              completionMessage: aiDraft.commentary || '你又收集到了一个发光的日常瞬间。',
                              recordRequired: false,
                              allowCollectWithoutRecord: true,
                              requiresPurchase: false,
                              requiresStrangerInteraction: false,
                            },
                            visual: {
                              canvasWidth: 1200,
                              canvasHeight: 1600,
                              aspectRatio: '3:4',
                              sourceImageAssetId: null,
                              backgroundAssetId: null,
                              subjectAssetId: null,
                              foregroundOccluderAssetId: null,
                              foregroundAccentAssetId: null,
                              frameAssetSnapshotId: null,
                              stylePresetId: null,
                              compositePreviewAssetId: null,
                              thumbnailAssetId: null,
                              cardBackTemplateId: null,
                              renderConfig: {
                                tcgParameters: { ...DEFAULT_TCG_PARAMETERS },
                                lifeSealMeta: {
                                  ...DEFAULT_LIFE_SEAL_META,
                                  tier:
                                    aiDraft.rarity === 'NORMAL'
                                      ? 'common'
                                      : aiDraft.rarity === 'SUPER_RARE'
                                      ? 'advanced'
                                      : 'rare',
                                  cardNumber: `#${String(nextNum).padStart(3, '0')}`,
                                  taskMainText: aiDraft.taskTitle || aiDraft.title,
                                  taskSubText: aiDraft.commentary || '',
                                },
                                rimColor: 'silver',
                              },
                            },
                            notes: `AI 热点草稿（主题：${aiTopic}）`,
                            createdAt: new Date().toISOString(),
                            updatedAt: new Date().toISOString(),
                          });
                          setAiModalOpen(false);
                          setAiDraft(null);
                          setAiTopic('');
                          if (onAiCardCreated) {
                            await onAiCardCreated(created.id);
                          }
                        } catch (err: any) {
                          alert(err.message || '保存草稿失败');
                        } finally {
                          setAiSaving(false);
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-500 hover:from-cyan-400 hover:to-purple-400 text-neutral-950 font-bold text-xs cursor-pointer disabled:opacity-50"
                    >
                      {aiSaving ? '写入中...' : '保存为草稿并进入制卡台'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* 批量导入模态框 (CSV / JSON + 自动按卡号匹配背景/主体图层) */}
      {batchModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-2xl bg-neutral-900 border border-neutral-700 shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
              <div>
                <h3 className="text-base font-black text-neutral-100 flex items-center gap-2">
                  <Upload className="w-4 h-4 text-cyan-400" />
                  批量导入卡片 (CSV / JSON)
                </h3>
                <p className="text-[11px] text-neutral-400 mt-1">
                  支持直接导入 <code className="text-cyan-300">docs/card_collection_template.csv</code> 或拆层脚本输出的 JSON，同时可选拖拽匹配图层（如 <code className="text-cyan-300">LP-0101_background.png</code> / <code className="text-cyan-300">LP-0101_subject.png</code>）。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBatchModalOpen(false)}
                className="text-xs px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 cursor-pointer"
              >
                关闭
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Step 1: 上传 CSV/JSON */}
              <label className="p-4 rounded-xl bg-neutral-950 border border-dashed border-cyan-500/40 hover:border-cyan-400 cursor-pointer flex flex-col gap-1.5 transition-colors">
                <span className="text-xs font-bold text-cyan-300">1. 选择标准表格 (.csv / .json)</span>
                <span className="text-[11px] text-neutral-400">
                  {batchRows.length > 0 ? `已解析 ${batchRows.length} 张卡片待导入` : '点击选择填好的 CSV 模板或批量 JSON 文件'}
                </span>
                <input
                  type="file"
                  accept=".csv,.json"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const text = await file.text();
                      if (file.name.toLowerCase().endsWith('.json')) {
                        const parsed = JSON.parse(text);
                        const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed.cards) ? parsed.cards : [];
                        setBatchRows(arr);
                      } else {
                        setBatchRows(parseCsvText(text));
                      }
                      setBatchResultMsg('');
                    } catch (err: any) {
                      setBatchResultMsg(`解析失败: ${err?.message || '文件格式不正确'}`);
                    }
                  }}
                />
              </label>

              {/* Step 2: 可选批量匹配拆层图片 */}
              <label className="p-4 rounded-xl bg-neutral-950 border border-dashed border-purple-500/40 hover:border-purple-400 cursor-pointer flex flex-col gap-1.5 transition-colors">
                <span className="text-xs font-bold text-purple-300">2. 可选：多选匹配拆层 PNG 图</span>
                <span className="text-[11px] text-neutral-400">
                  已匹配 {Object.keys(batchLayerFiles).length} 张卡的图层（按卡号 + bg/subject/structure 自动归类）
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    if (files.length === 0) return;
                    const nextMap = { ...batchLayerFiles };
                    for (const f of files) {
                      const codeMatch = f.name.match(/(LP-\d+)/i);
                      if (!codeMatch) continue;
                      const code = codeMatch[1].toUpperCase();
                      const lower = f.name.toLowerCase();
                      if (!nextMap[code]) nextMap[code] = {};
                      if (lower.includes('midground')) {
                        nextMap[code].midground = f;
                      } else if (lower.includes('subject') || lower.includes('character')) {
                        nextMap[code].subject = f;
                      } else if (lower.includes('structure') || lower.includes('contour')) {
                        nextMap[code].structure = f;
                      } else if (lower.includes('bg') || lower.includes('background')) {
                        nextMap[code].bg = f;
                      }
                    }
                    setBatchLayerFiles(nextMap);
                  }}
                />
              </label>
            </div>

            {/* 预览列表 */}
            {batchRows.length > 0 && (
              <div className="rounded-xl border border-neutral-800 bg-neutral-950 overflow-hidden">
                <div className="px-3 py-2 bg-neutral-900/90 border-b border-neutral-800 flex items-center justify-between text-[11px] text-neutral-400">
                  <span>导入预览（前 {Math.min(batchRows.length, 20)} 条 / 共 {batchRows.length} 条）</span>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="radio"
                        checked={batchMode === 'skip'}
                        onChange={() => setBatchMode('skip')}
                        className="accent-cyan-400"
                      />
                      跳过已存在卡号
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="radio"
                        checked={batchMode === 'overwrite'}
                        onChange={() => setBatchMode('overwrite')}
                        className="accent-amber-400"
                      />
                      覆盖更新同卡号
                    </label>
                  </div>
                </div>
                <div className="max-h-56 overflow-y-auto divide-y divide-neutral-800/70 text-xs">
                  {batchRows.slice(0, 20).map((r, i) => {
                    const code = String(r.cardCode || '').toUpperCase();
                    const matched = batchLayerFiles[code];
                    return (
                      <div key={i} className="px-3 py-2 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-cyan-300 font-bold">{code || '(缺编号)'}</span>
                            <span className="text-neutral-100 font-semibold truncate">{r.title || '(缺标题)'}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-300">
                              {r.primaryCategory || r.category || 'food'} · {r.tier || 'rare'}
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-400 truncate mt-0.5">
                            {String(r.taskText || r.taskMainText || r.rawCsvTaskText || '').replace(/\\n/g, ' ')}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 text-[10px]">
                          {(matched?.bg || r.backgroundDataUrl) && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">BG✓</span>
                          )}
                          {(matched?.subject || r.subjectDataUrl) && (
                            <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300">SUB✓</span>
                          )}
                          {(matched?.structure || r.structureDataUrl) && (
                            <span className="px-1.5 py-0.5 rounded bg-pink-500/20 text-pink-300">STR✓</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {batchResultMsg && (
              <div className="p-3 rounded-xl bg-neutral-950 border border-cyan-500/30 text-xs text-cyan-200 whitespace-pre-line">
                {batchResultMsg}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-800">
              <button
                type="button"
                onClick={() => {
                  setBatchRows([]);
                  setBatchLayerFiles({});
                  setBatchResultMsg('');
                }}
                className="px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs cursor-pointer"
              >
                清空
              </button>
              <button
                type="button"
                disabled={batchRows.length === 0 || batchImporting}
                onClick={async () => {
                  setBatchImporting(true);
                  setBatchResultMsg('');
                  try {
                    const enriched = await Promise.all(
                      batchRows.map(async (row) => {
                        const code = String(row.cardCode || '').toUpperCase();
                        const files = batchLayerFiles[code];
                        const copy = { ...row };
                        if (files?.bg) copy.backgroundDataUrl = await readFileAsDataUrl(files.bg);
                        if (files?.midground) copy.midgroundDataUrl = await readFileAsDataUrl(files.midground);
                        if (files?.subject) copy.subjectDataUrl = await readFileAsDataUrl(files.subject);
                        if (files?.structure) copy.structureDataUrl = await readFileAsDataUrl(files.structure);
                        return copy;
                      })
                    );
                    const result = await api.batchImportCards(enriched, batchMode);
                    setBatchResultMsg(
                      `导入完成！新增 ${result.summary.createdCount} 张，覆盖更新 ${result.summary.updatedCount} 张，跳过 ${result.summary.skippedCount} 张，失败 ${result.summary.failedCount} 张。`
                    );
                    if (onBatchImported) {
                      await onBatchImported();
                    }
                  } catch (err: any) {
                    setBatchResultMsg(`导入失败: ${err?.message || '网络或服务端异常'}`);
                  } finally {
                    setBatchImporting(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-neutral-950 font-bold text-xs cursor-pointer disabled:opacity-40"
              >
                {batchImporting ? '正在写入资产库...' : `一键导入 ${batchRows.length} 张卡片`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
