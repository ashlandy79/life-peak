import React, { useState } from 'react';
import {
  Search,
  Filter,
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
  Tag,
} from 'lucide-react';
import type {
  CardDefinition,
  ContentCategory,
  ContentSeries,
  ProductionStatus,
} from '../../core/lifepackTypes';
import {
  DEFAULT_LIFE_SEAL_META,
  DEFAULT_TCG_PARAMETERS,
} from '../../core/parameters';
import { api } from '../../services/api';

interface CardLibraryViewProps {
  cards: CardDefinition[];
  seriesList: ContentSeries[];
  categories: ContentCategory[];
  onOpenCardStudio: (cardId: string) => void;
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
  onOpenCardStudio,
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

  // 批量导入 CSV/JSON + 图层匹配工坊状态
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchRows, setBatchRows] = useState<Record<string, any>[]>([]);
  const [batchMode, setBatchMode] = useState<'skip' | 'overwrite'>('skip');
  const [batchImporting, setBatchImporting] = useState(false);
  const [batchResultMsg, setBatchResultMsg] = useState('');
  const [batchLayerFiles, setBatchLayerFiles] = useState<Record<string, { bg?: File; subject?: File; structure?: File }>>({});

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

  const filteredCards = cards.filter((card) => {
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchText =
        card.cardCode.toLowerCase().includes(q) ||
        card.title.toLowerCase().includes(q) ||
        card.internalName.toLowerCase().includes(q) ||
        card.task.description.toLowerCase().includes(q);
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
    return true;
  });

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-6 max-w-7xl mx-auto w-full">
      {/* 头部标题与控制栏 */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-black text-neutral-100">卡片资产库</h2>
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-neutral-800 text-cyan-300 border border-neutral-700">
              共 {cards.length} 张卡片
            </span>
          </div>
          <p className="text-xs text-neutral-400 mt-1">
            浏览、检索、编辑或归档 LIFE PACK 官方奇遇卡片，点击任意卡片即可进入全息制作生成台。
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setBatchResultMsg('');
              setBatchModalOpen(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-cyan-300 border border-cyan-500/40 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <Upload className="w-4 h-4 text-cyan-400" />
            批量导入 (CSV/JSON)
          </button>

          <button
            type="button"
            onClick={() => setAiModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-purple-300 border border-purple-500/40 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-purple-400" />
            AI 热点制卡
          </button>

          <button
            onClick={onNewCard}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-neutral-950 font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-cyan-500/20 transition-all hover:scale-[1.02]"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            新建卡片
          </button>
        </div>
      </div>

      {/* 筛选与搜索条 */}
      <div className="p-4 rounded-xl bg-neutral-900 border border-neutral-800 flex flex-wrap items-center gap-3">
        {/* 关键词搜索 */}
        <div className="flex-1 min-w-[220px] relative">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-neutral-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索卡片编号 (LP-0001)、标题或任务文案..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-neutral-950 border border-neutral-700 text-xs text-neutral-200 outline-none focus:border-cyan-400 transition-colors"
          />
        </div>

        {/* 所属系列筛选 */}
        <select
          value={selectedSeries}
          onChange={(e) => setSelectedSeries(e.target.value)}
          className="bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-1.5 text-xs text-neutral-300 outline-none focus:border-cyan-400"
        >
          <option value="all">全部内容系列</option>
          {seriesList.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        {/* 主分类筛选 */}
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-1.5 text-xs text-neutral-300 outline-none focus:border-cyan-400"
        >
          <option value="all">全部分类</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        {/* 制作状态筛选 */}
        <select
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
          className="bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-1.5 text-xs text-neutral-300 outline-none focus:border-cyan-400"
        >
          <option value="all">全部制作状态</option>
          <option value="DRAFT">草稿 (DRAFT)</option>
          <option value="READY_FOR_REVIEW">待检查 (READY_FOR_REVIEW)</option>
          <option value="READY_FOR_EXPORT">可导出 (READY_FOR_EXPORT)</option>
          <option value="ARCHIVED">已归档 (ARCHIVED)</option>
        </select>
      </div>

      {/* 卡片网格展示 */}
      {filteredCards.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {filteredCards.map((card) => {
            const hasCompleteVisual =
              Boolean(card.visual.backgroundAssetId && card.visual.subjectAssetId);

            return (
              <div
                key={card.id}
                className="rounded-2xl bg-neutral-900 border border-neutral-800 hover:border-cyan-500/50 transition-all flex flex-col overflow-hidden group shadow-md hover:shadow-cyan-500/10"
              >
                {/* 顶部 3:4 预览区 */}
                <div
                  onClick={() => onOpenCardStudio(card.id)}
                  className="aspect-[3/4] w-full bg-neutral-950 relative overflow-hidden cursor-pointer flex items-center justify-center group-hover:brightness-105 transition-all"
                >
                  {card.visual.compositePreviewAssetId || card.visual.thumbnailAssetId ? (
                    <img
                      src={card.visual.compositePreviewAssetId || card.visual.thumbnailAssetId || ''}
                      alt={card.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-neutral-600 gap-2">
                      <Sparkles className="w-8 h-8 opacity-40" />
                      <span className="text-[10px] font-mono">1200 × 1600 (3:4)</span>
                      <span className="text-[11px] text-cyan-400/80 underline font-medium">
                        进入工坊配图
                      </span>
                    </div>
                  )}

                  {/* 悬浮角标 */}
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-black/80 backdrop-blur-md text-[10px] font-mono font-bold text-cyan-300 border border-cyan-500/30">
                      {card.cardCode}
                    </span>
                  </div>

                  <div className="absolute top-2.5 right-2.5">
                    <span
                      className={`text-[9px] font-bold px-2 py-0.5 rounded-full backdrop-blur-md border ${
                        card.status === 'READY_FOR_EXPORT'
                          ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40'
                          : card.status === 'READY_FOR_REVIEW'
                          ? 'bg-blue-950/80 text-blue-300 border-blue-500/40'
                          : 'bg-neutral-900/80 text-neutral-400 border-neutral-700'
                      }`}
                    >
                      {card.status === 'READY_FOR_EXPORT'
                        ? '可导出'
                        : card.status === 'READY_FOR_REVIEW'
                        ? '待评审'
                        : '草稿'}
                    </span>
                  </div>

                  {/* 覆盖 Hover 快速进入提示 */}
                  <div className="absolute inset-0 bg-cyan-950/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                    <span className="px-3.5 py-1.5 rounded-full bg-cyan-500 text-neutral-950 font-bold text-xs flex items-center gap-1 shadow-lg">
                      <ExternalLink className="w-3.5 h-3.5" />
                      进入全息工坊
                    </span>
                  </div>
                </div>

                {/* 卡片信息区 */}
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <h3
                      onClick={() => onOpenCardStudio(card.id)}
                      className="text-sm font-bold text-neutral-100 hover:text-cyan-300 cursor-pointer transition-colors line-clamp-1"
                    >
                      {card.title}
                    </h3>
                    <p className="text-xs text-neutral-400 line-clamp-2 mt-1 leading-relaxed">
                      {card.task.description || card.subtitle || '暂无任务文案'}
                    </p>
                  </div>

                  {/* 标签与时长 */}
                  <div className="space-y-2 pt-2 border-t border-neutral-800/80">
                    <div className="flex items-center justify-between text-[11px] text-neutral-400">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-cyan-400" />
                        {card.task.estimatedMinutes} 分钟
                      </span>
                      <span className="flex items-center gap-1">
                        <Compass className="w-3.5 h-3.5 text-purple-400" />
                        {card.task.difficulty === 'LIGHT'
                          ? '轻度任务'
                          : card.task.difficulty === 'NORMAL'
                          ? '常规任务'
                          : '大胆冒险'}
                      </span>
                    </div>

                    {card.tags && card.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {card.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-950 text-neutral-400 border border-neutral-800"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 底部操作工具栏 */}
                  <div className="pt-2 flex items-center justify-between border-t border-neutral-800">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onCloneCard(card.id)}
                        title="克隆副本"
                        className="p-1.5 rounded-lg text-neutral-400 hover:text-cyan-300 hover:bg-neutral-800 transition-colors"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onExportCard(card)}
                        title="导出单卡 ZIP 包"
                        className="p-1.5 rounded-lg text-neutral-400 hover:text-cyan-300 hover:bg-neutral-800 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`确定要删除卡片 [${card.cardCode}] ${card.title} 吗？`)) {
                            onDeleteCard(card.id);
                          }
                        }}
                        title="删除卡片"
                        className="p-1.5 rounded-lg text-neutral-400 hover:text-red-400 hover:bg-neutral-800 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenCardStudio(card.id)}
                      className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-cyan-300 flex items-center gap-1 transition-colors"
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
      ) : (
        <div className="p-12 text-center rounded-2xl bg-neutral-900 border border-neutral-800 space-y-3">
          <AlertCircle className="w-8 h-8 text-neutral-500 mx-auto" />
          <div className="text-sm font-semibold text-neutral-300">没有找到匹配的卡片资产</div>
          <div className="text-xs text-neutral-500 max-w-sm mx-auto">
            请尝试调整搜索关键词或重置筛选条件，或者点击上方“新建卡片”开启一张新的生活奇遇。
          </div>
          <button
            onClick={onNewCard}
            className="mt-2 px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-cyan-300 rounded-lg border border-neutral-700 transition-colors"
          >
            新建第一张卡片
          </button>
        </div>
      )}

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
                      if (lower.includes('subject') || lower.includes('character')) {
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
                              {r.category || 'food'} · {r.tier || 'rare'}
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-400 truncate mt-0.5">
                            {String(r.taskMainText || '').replace(/\\n/g, ' ')}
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
