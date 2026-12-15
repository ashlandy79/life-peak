import React, { useState } from 'react';
import {
  Box,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FolderSync,
  Layers,
  MinusCircle,
  Package,
  Palette,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  CardDefinition,
  CardTemplate,
  DigitalPackDefinition,
  Scene3DTemplate,
} from '../core/lifepackTypes';
import {
  computeCardPipelineSummary,
  resolveCardPack,
  resolveCardScene3d,
  resolveCardTemplate,
} from '../core/cardPipelineRules';
import { api } from '../services/api';

interface CardDetailChecklistDrawerProps {
  card: CardDefinition | null;
  templates: CardTemplate[];
  packs: DigitalPackDefinition[];
  scene3dTemplates: Scene3DTemplate[];
  onClose: () => void;
  onRefresh: () => Promise<void> | void;
  onOpenCardStudio: (cardId: string) => void;
  onOpenShowcase: (cardId: string) => void;
}

export const CardDetailChecklistDrawer: React.FC<CardDetailChecklistDrawerProps> = ({
  card,
  templates,
  packs,
  scene3dTemplates,
  onClose,
  onRefresh,
  onOpenCardStudio,
  onOpenShowcase,
}) => {
  const [savingPatch, setSavingPatch] = useState(false);
  const [syncingOne, setSyncingOne] = useState(false);
  const [syncHint, setSyncHint] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  if (!card) return null;

  const summary = computeCardPipelineSummary(card, templates, packs, scene3dTemplates);
  const boundCardTpl = resolveCardTemplate(card, templates);
  const boundPack = resolveCardPack(card, packs);
  const boundScene3d = resolveCardScene3d(card, scene3dTemplates, templates);
  const spec = card.productionSpec;
  const codeLower = card.cardCode.toLowerCase();

  const handleCopy = (key: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1500);
  };

  const handleQuickUpdate = async (patch: Partial<CardDefinition>) => {
    setSavingPatch(true);
    try {
      await api.updateCard(card.id, {
        ...patch,
        updatedAt: new Date().toISOString(),
      });
      await onRefresh();
    } catch (err: any) {
      alert(`更新卡片配置失败：${err?.message || err}`);
    } finally {
      setSavingPatch(false);
    }
  };

  const handleSyncSingleCard = async () => {
    setSyncingOne(true);
    setSyncHint('');
    try {
      const res = await api.syncDropAssets([card.cardCode]);
      const item = res.results?.[0];
      if (item && item.boundFields.length > 0) {
        setSyncHint(`已自动绑定：${item.boundFields.join('、')}`);
      } else if (item && item.missingRequired.length > 0) {
        setSyncHint(`未检测到新文件，待投放：${item.missingRequired.join(' / ')}`);
      } else {
        setSyncHint('所有必需素材均已就绪！');
      }
      await onRefresh();
    } catch (err: any) {
      setSyncHint(`扫描失败：${err?.message || err}`);
    } finally {
      setSyncingOne(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end">
      <div
        className="flex-1"
        onClick={onClose}
        aria-label="关闭详情抽屉"
      />
      <aside className="w-full max-w-2xl bg-neutral-950 border-l border-neutral-800 h-full flex flex-col shadow-2xl overflow-hidden">
        {/* 顶栏 */}
        <div className="px-6 py-4 border-b border-neutral-800 bg-neutral-900/90 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-500/40">
                {card.cardCode}
              </span>
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-500/35">
                {boundCardTpl?.rarityBadge || spec?.tierNameZh || '未定级'}
                {spec?.tierLevel ? ` · ${spec.tierLevel}` : ''}
              </span>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded border ${
                  summary.requires3d
                    ? 'bg-sky-950/80 text-sky-300 border-sky-500/40'
                    : 'bg-neutral-900 text-neutral-400 border-neutral-700'
                }`}
              >
                {summary.requires3d ? '需 3D 模型' : '该等级免 3D'}
              </span>
              {savingPatch && (
                <span className="text-[10px] text-cyan-400 flex items-center gap-1">
                  <RefreshCw className="w-3 h-3 animate-spin" />
                  保存中...
                </span>
              )}
            </div>
            <h3 className="text-lg font-black text-white mt-1 truncate">
              {card.title}
              {spec?.characterName && (
                <span className="text-xs font-semibold text-neutral-400 ml-2">
                  主角：{spec.characterName}
                  {spec.characterMbti ? ` (${spec.characterMbti})` : ''}
                </span>
              )}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 主体可滚动区 */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 custom-scrollbar">
          {/* 1. 核心素材与流程完备勾选清单 */}
          <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <div className="text-sm font-bold text-neutral-100 flex items-center gap-1.5">
                  <ClipboardCheck className="w-4 h-4 text-cyan-400" />
                  资产制作与素材勾选清单
                </div>
                <div className="text-[11px] text-neutral-400 mt-0.5">
                  必填进度：
                  <span className="font-mono font-bold text-cyan-300 ml-1">
                    {summary.completedChecks} / {summary.totalRequiredChecks}
                  </span>
                  <span className="ml-2 text-neutral-500">
                    固定投放目录：<code className="text-cyan-300">managment/public/cards/{codeLower}/</code>
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={syncingOne}
                onClick={() => void handleSyncSingleCard()}
                className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <FolderSync className={`w-3.5 h-3.5 ${syncingOne ? 'animate-spin' : ''}`} />
                {syncingOne ? '扫描中...' : '扫描此卡素材目录'}
              </button>
            </div>

            {syncHint && (
              <div className="text-xs px-3 py-2 rounded-lg bg-neutral-950 border border-cyan-500/30 text-cyan-200">
                {syncHint}
              </div>
            )}

            <div className="divide-y divide-neutral-800/80 rounded-xl border border-neutral-800 bg-neutral-950/70 overflow-hidden">
              {summary.checklist.map((item) => (
                <div
                  key={item.key}
                  className="px-3.5 py-2.5 flex items-start justify-between gap-3 hover:bg-neutral-900/50 transition-colors"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {item.skipped ? (
                      <MinusCircle className="w-4 h-4 text-neutral-500 shrink-0 mt-0.5" />
                    ) : item.done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-amber-400/80 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`text-xs font-semibold ${
                            item.skipped
                              ? 'text-neutral-500 line-through'
                              : item.done
                              ? 'text-neutral-100'
                              : 'text-amber-100'
                          }`}
                        >
                          {item.label}
                        </span>
                        {item.optional && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-neutral-800 text-neutral-400">
                            可选
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-neutral-400 mt-0.5 break-all">
                        {item.detail}
                      </div>
                      {!item.done && !item.skipped && item.expectedDropPath && (
                        <div className="mt-1 inline-flex items-center gap-1.5 text-[10px] font-mono bg-neutral-900 border border-neutral-800 text-cyan-300 px-2 py-0.5 rounded">
                          <span>投放路径：managment/{item.expectedDropPath}</span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(`path-${item.key}`, `managment/${item.expectedDropPath}`)
                            }
                            className="hover:text-white cursor-pointer"
                            title="复制投放路径"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                          {copiedKey === `path-${item.key}` && (
                            <span className="text-emerald-400">已复制</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${
                      item.skipped
                        ? 'bg-neutral-900 text-neutral-500'
                        : item.done
                        ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/30'
                        : item.optional
                        ? 'bg-neutral-900 text-neutral-400 border border-neutral-800'
                        : 'bg-amber-950/70 text-amber-300 border border-amber-500/35'
                    }`}
                  >
                    {item.skipped
                      ? '免 3D'
                      : item.done
                      ? '已勾选'
                      : item.optional
                      ? '未配置'
                      : '待投放'}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* 2. 三段模板绑定快捷配置（卡片模板 -> 卡包模板 -> 3D 模板） */}
          <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 space-y-3">
            <div className="text-xs font-bold text-neutral-200 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-purple-400" />
              卡片生成流程模板绑定（套用卡片模板 → 卡包模板 → 3D 模板）
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Step 1: 卡片模板 */}
              <div className="space-y-1">
                <label className="text-[10px] text-neutral-400 flex items-center gap-1">
                  <Palette className="w-3 h-3 text-cyan-400" />
                  01 卡片模板（决定等级）
                </label>
                <select
                  value={card.frameTemplateId || ''}
                  onChange={(e) => {
                    const tpl = templates.find((t) => t.id === e.target.value);
                    void handleQuickUpdate({
                      frameTemplateId: e.target.value || null,
                      packTemplateId:
                        card.packTemplateId || tpl?.defaultPackTemplateId || packs[0]?.id || null,
                      scene3dTemplateId:
                        tpl?.requires3dModel
                          ? card.scene3dTemplateId || tpl.defaultScene3dTemplateId || scene3dTemplates[0]?.id || null
                          : null,
                    });
                  }}
                  className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-neutral-100"
                >
                  <option value="">未选择</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      [{t.rarityBadge || t.rarityTier}] {t.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Step 2: 卡包模板 */}
              <div className="space-y-1">
                <label className="text-[10px] text-neutral-400 flex items-center gap-1">
                  <Package className="w-3 h-3 text-blue-400" />
                  02 卡包模板
                </label>
                <select
                  value={boundPack?.id || ''}
                  onChange={(e) => {
                    const nextPackId = e.target.value || null;
                    void handleQuickUpdate({ packTemplateId: nextPackId });
                  }}
                  className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-neutral-100"
                >
                  <option value="">未选择</option>
                  {packs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.packCode} · {p.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* Step 3: 3D 场景模板 */}
              <div className="space-y-1">
                <label className="text-[10px] text-neutral-400 flex items-center gap-1">
                  <Box className="w-3 h-3 text-sky-400" />
                  03 3D 台面模板
                </label>
                <select
                  disabled={!summary.requires3d}
                  value={boundScene3d?.id || ''}
                  onChange={(e) => {
                    const nextId = e.target.value || null;
                    const chosen = scene3dTemplates.find((s) => s.id === nextId);
                    void handleQuickUpdate({
                      scene3dTemplateId: nextId,
                      visual: {
                        ...card.visual,
                        dioramaBaseUrl: chosen?.dioramaBaseUrl || card.visual.dioramaBaseUrl || null,
                      },
                    });
                  }}
                  className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-neutral-100 disabled:opacity-45"
                >
                  {!summary.requires3d ? (
                    <option value="">当前等级免 3D</option>
                  ) : (
                    <>
                      <option value="">请选择 3D 模板</option>
                      {scene3dTemplates.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.templateCode} · {s.name}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-neutral-800/80 text-[11px]">
              <span className="text-neutral-400">
                单卡 3D 需求覆写（默认跟随卡片模板等级规则）：
              </span>
              <div className="flex items-center gap-1">
                {(
                  [
                    { val: null, label: '跟随等级' },
                    { val: true, label: '强制需 3D' },
                    { val: false, label: '强制免 3D' },
                  ] as { val: boolean | null; label: string }[]
                ).map((opt) => {
                  const active = (card.requires3dOverride ?? null) === opt.val;
                  return (
                    <button
                      key={String(opt.val)}
                      type="button"
                      onClick={() => void handleQuickUpdate({ requires3dOverride: opt.val })}
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold cursor-pointer ${
                        active
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                          : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 3. 文案与任务企划信息 */}
          <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 space-y-2.5 text-xs">
            <div className="font-bold text-emerald-300">文案与奇遇任务企划</div>
            <div className="text-neutral-100 font-semibold">{card.task?.title}</div>
            <p className="text-neutral-400 leading-relaxed">{card.description || card.task?.description}</p>
            {card.task?.completionCriteria && (
              <div className="text-[11px] text-neutral-300 bg-neutral-950/70 border border-neutral-800 rounded-lg px-3 py-2">
                <span className="text-neutral-500">完成标志：</span>
                {card.task.completionCriteria}
              </div>
            )}
          </section>

          {/* 4. 生图与 3D 建模制作规范（源自 CSV） */}
          {spec && (
            <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-purple-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  生图与 3D 建模制作规范（源自 CSV）
                </span>
                {spec.promptVersion && (
                  <span className="text-[10px] font-mono text-neutral-500">{spec.promptVersion}</span>
                )}
              </div>

              {(spec.compositionType || spec.cameraAngle) && (
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2 rounded-lg bg-neutral-950 border border-neutral-800">
                    <div className="text-neutral-500 text-[10px]">构图类型</div>
                    <div className="text-neutral-200 mt-0.5">{spec.compositionType || '-'}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-neutral-950 border border-neutral-800">
                    <div className="text-neutral-500 text-[10px]">机位景别</div>
                    <div className="text-neutral-200 mt-0.5">{spec.cameraAngle || '-'}</div>
                  </div>
                </div>
              )}

              {spec.imagePrompt && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-cyan-300 font-semibold">生图提示词 (imagePrompt)</span>
                    <button
                      type="button"
                      onClick={() => handleCopy('img-prompt', spec.imagePrompt || '')}
                      className="text-[10px] px-2 py-0.5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      {copiedKey === 'img-prompt' ? '已复制' : '复制'}
                    </button>
                  </div>
                  <div className="p-2.5 rounded-lg bg-neutral-950 border border-neutral-800 text-[11px] text-neutral-300 leading-relaxed max-h-32 overflow-y-auto custom-scrollbar">
                    {spec.imagePrompt}
                  </div>
                </div>
              )}

              {spec.negativePrompt && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-rose-300 font-semibold">负面词 (negativePrompt)</span>
                    <button
                      type="button"
                      onClick={() => handleCopy('neg-prompt', spec.negativePrompt || '')}
                      className="text-[10px] px-2 py-0.5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      {copiedKey === 'neg-prompt' ? '已复制' : '复制'}
                    </button>
                  </div>
                  <div className="p-2.5 rounded-lg bg-neutral-950 border border-neutral-800 text-[11px] text-neutral-400 leading-relaxed max-h-24 overflow-y-auto custom-scrollbar">
                    {spec.negativePrompt}
                  </div>
                </div>
              )}

              {spec.model3DSpec && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-sky-300 font-semibold">
                      3D 建模说明 ({spec.model3DPriority || '3D'})
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('model3d-spec', spec.model3DSpec || '')}
                      className="text-[10px] px-2 py-0.5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      {copiedKey === 'model3d-spec' ? '已复制' : '复制'}
                    </button>
                  </div>
                  <div className="p-2.5 rounded-lg bg-neutral-950 border border-neutral-800 text-[11px] text-neutral-300 leading-relaxed">
                    {spec.model3DSpec}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>

        {/* 底部快捷动作栏 */}
        <div className="px-6 py-3.5 border-t border-neutral-800 bg-neutral-900/90 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenShowcase(card.id);
            }}
            className="px-3.5 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 border border-neutral-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            完整展示验收
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenCardStudio(card.id);
            }}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-neutral-950 font-extrabold text-xs flex items-center gap-1.5 shadow-lg shadow-cyan-500/20 cursor-pointer"
          >
            <span>进入卡片工坊编辑</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>
    </div>
  );
};
