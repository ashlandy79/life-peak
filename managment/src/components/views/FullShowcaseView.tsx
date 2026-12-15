import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Camera,
  CheckCircle2,
  Layers,
  Minus,
  Package,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type {
  CardDefinition,
  CardTemplate,
  DigitalPackDefinition,
  Scene3DTemplate,
} from '../../core/lifepackTypes';
import { TcgHoloCard } from '../TcgHoloCard';
import type { ExtendedTcgCardHandle } from '../../core/tcgHoloRenderer';
import { DigitalPackOpeningStage } from '../DigitalPackOpeningStage';
import { FigureDioramaViewport } from '../FigureDioramaViewport';
import {
  type FigureDioramaHandle,
  type FigureModelStats,
} from '../../core/figureDioramaRenderer';
import {
  computeCardPipelineState,
  type PipelineStageKey,
} from '../WorkshopPipelineBar';
import {
  doesCardRequire3d,
  resolveCardPack,
  resolveCardScene3d,
  resolveCardTemplate,
  resolveFigureStudioParams,
} from '../../core/cardPipelineRules';
import { useResolvedCardPreview } from '../../hooks/useResolvedCardPreview';

type ShowcaseAct = 'pack' | 'card' | 'figure';

interface FullShowcaseViewProps {
  card: CardDefinition | null;
  templates: CardTemplate[];
  packs: DigitalPackDefinition[];
  scene3dTemplates?: Scene3DTemplate[];
  allCards: CardDefinition[];
  onNavigateStage: (stage: PipelineStageKey) => void;
}

export const FullShowcaseView: React.FC<FullShowcaseViewProps> = ({
  card,
  templates,
  packs,
  scene3dTemplates = [],
  allCards,
  onNavigateStage,
}) => {
  const [act, setAct] = useState<ShowcaseAct>('card');
  const [isTransitioning, setIsTransitioning] = useState(false);

  // 2.5D 卡片资产与封印态（复用统一的 useResolvedCardPreview Hook）
  const [isSealed, setIsSealed] = useState<boolean>(false);
  const { assets: cardAssets, holoParams, backgroundUrl } = useResolvedCardPreview({
    card,
    templates,
    isSealed,
  });
  const cardHandleRef = useRef<ExtendedTcgCardHandle | null>(null);
  const shouldFadeInCardRef = useRef<boolean>(false);

  // 3D 盲盒舞台句柄与状态
  const figureHandleRef = useRef<FigureDioramaHandle | null>(null);
  const [modelStats, setModelStats] = useState<FigureModelStats | null>(null);
  const [zoomPercent, setZoomPercent] = useState<number>(60);

  const boundTemplate = resolveCardTemplate(card, templates) || templates[0] || null;
  const linkedPack = resolveCardPack(card, packs) || packs[0] || null;
  const requires3d = doesCardRequire3d(card, templates);
  const boundScene3d = resolveCardScene3d(card, scene3dTemplates, templates);
  const pipelineState = computeCardPipelineState(card, templates, packs, scene3dTemplates);

  // 切换到不需要 3D 的卡片时，自动切回 2.5D 闪卡幕
  useEffect(() => {
    if (!requires3d && act === 'figure') {
      setAct('card');
    }
  }, [requires3d, act]);

  const figureStudioParams = resolveFigureStudioParams(card, boundScene3d, backgroundUrl);
  const figureModelUrl = card?.visual?.model3dUrl || '/models/blueberry.glb';

  const handleCardReady = useCallback((handle: ExtendedTcgCardHandle) => {
    cardHandleRef.current = handle;
    if (shouldFadeInCardRef.current) {
      shouldFadeInCardRef.current = false;
      handle.setDissolveProgress(1);
      void handle.animatePixelDissolve(1, 0, 500);
    }
  }, []);

  // 像素溶解切换：Act 2 (2.5D 三层闪卡) ↔ Act 3 (3D 盲盒手办)
  const switchActWithDissolve = async (target: ShowcaseAct) => {
    if (isTransitioning || target === act) return;
    setIsTransitioning(true);
    try {
      if (act === 'card' && target === 'figure') {
        if (cardHandleRef.current) {
          await cardHandleRef.current.animatePixelDissolve(0, 1, 460);
        }
        cardHandleRef.current = null;
      } else if (act === 'figure' && target === 'card') {
        if (figureHandleRef.current) {
          await figureHandleRef.current.playDissolveOut(380);
        }
        shouldFadeInCardRef.current = true;
      }
      setAct(target);
    } finally {
      setIsTransitioning(false);
    }
  };

  if (!card) {
    return (
      <div className="flex-1 flex items-center justify-center p-10 text-neutral-400 text-sm">
        请先在顶部流程条选择一张卡片进行完整展示。
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col lg:flex-row bg-neutral-950 text-neutral-100 min-h-[calc(100vh-6.5rem)]">
      {/* ==================================================================== */}
      {/* 左侧主剧场：三幕式完整商业演示（① 3D撕包 → ② 2.5D三层闪卡 → ③ 3D盲盒手办） */}
      {/* ==================================================================== */}
      <section className="flex-1 relative flex flex-col items-center justify-center min-h-[600px] overflow-hidden bg-[radial-gradient(ellipse_at_center,_rgba(30,58,138,0.28)_0%,_rgba(7,10,20,1)_72%)]">
        {/* 顶部三幕/二幕切换胶囊（按等级动态判断是否展示 3D 手办幕） */}
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 p-1 rounded-2xl bg-neutral-950/80 border border-white/15 backdrop-blur-xl shadow-2xl">
          {(
            [
              { id: 'pack', label: '① 3D 撕包开封', icon: <Package className="w-3.5 h-3.5" /> },
              { id: 'card', label: '② 三层 2.5D 闪卡', icon: <Layers className="w-3.5 h-3.5" /> },
              ...(requires3d
                ? [{ id: 'figure' as ShowcaseAct, label: '③ 3D 盲盒手办', icon: <Box className="w-3.5 h-3.5" /> }]
                : []),
            ] as { id: ShowcaseAct; label: string; icon: React.ReactNode }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={isTransitioning}
              onClick={() => void switchActWithDissolve(item.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                act === item.id
                  ? 'bg-gradient-to-r from-cyan-400 to-blue-500 text-neutral-950 shadow-md shadow-cyan-500/25'
                  : 'text-neutral-300 hover:text-white hover:bg-white/10'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>

        {/* Act 1: 3D 撕包开封 */}
        {act === 'pack' && (
          <div className="w-full h-full flex-1 flex flex-col items-center justify-center pt-16 pb-20 px-4">
            <DigitalPackOpeningStage
              pack={linkedPack}
              linkedCards={[card, ...allCards.filter((c) => c.id !== card.id)]}
              onOpenCard={() => void switchActWithDissolve('card')}
            />
          </div>
        )}

        {/* Act 2: 三层 2.5D 全息闪卡 */}
        {act === 'card' && (
          <div className="w-full h-full flex-1 flex flex-col items-center justify-center pt-20 pb-24 px-4">
            {cardAssets ? (
              <div className="w-full max-w-[370px]">
                <TcgHoloCard
                  assets={cardAssets}
                  initialParameters={holoParams}
                  onCardReady={handleCardReady}
                  onUnseal={() => setIsSealed(false)}
                  onUnsealComplete={() => setIsSealed(false)}
                />
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-neutral-400">
                <RefreshCw className="w-4 h-4 animate-spin text-cyan-400" />
                正在装配三层 2.5D 闪卡...
              </div>
            )}
          </div>
        )}

        {/* Act 3: 带贴图 3D 盲盒手办展台（复用公共 FigureDioramaViewport，自动装载台面.glb） */}
        {act === 'figure' && requires3d && (
          <div className="w-full h-full flex-1 relative min-h-[600px]">
            <FigureDioramaViewport
              modelUrl={figureModelUrl}
              modelFileName={`${card.title}.glb`}
              params={figureStudioParams}
              className="w-full h-full min-h-[600px]"
              loadingLabel={`正在像素实体化 ${card.title} 3D 盲盒与台面...`}
              onHandleReady={(h) => {
                figureHandleRef.current = h;
              }}
              onStatsLoaded={(s) => setModelStats(s)}
              onZoomChange={(pct) => setZoomPercent(pct)}
            />
          </div>
        )}

        {/* 底部操作条（随当前幕动态切换） */}
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-2 px-3.5 py-2 rounded-2xl bg-neutral-950/80 border border-white/15 backdrop-blur-xl shadow-2xl max-w-[95%]">
          {act === 'pack' && (
            <button
              type="button"
              onClick={() => void switchActWithDissolve('card')}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-neutral-950 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <span>揭晓三层 2.5D 闪卡</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}

          {act === 'card' && (
            <>
              <button
                type="button"
                onClick={() => setIsSealed((v) => !v)}
                className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border cursor-pointer ${
                  isSealed
                    ? 'bg-indigo-950/80 border-indigo-400/50 text-indigo-200'
                    : 'bg-emerald-950/80 border-emerald-400/50 text-emerald-200'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                {isSealed ? '当前封印态（长按扇形解封 / 点此直切）' : '已解封（点此演示封印态）'}
              </button>

              <button
                type="button"
                onClick={() => cardHandleRef.current?.flipCard()}
                className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-neutral-100 cursor-pointer"
              >
                翻转卡背
              </button>

              {requires3d ? (
                <button
                  type="button"
                  disabled={isTransitioning}
                  onClick={() => void switchActWithDissolve('figure')}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-400 hover:from-cyan-300 hover:to-indigo-300 text-neutral-950 font-extrabold text-xs flex items-center gap-1.5 shadow-lg shadow-cyan-500/25 cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  {isTransitioning ? '像素溶解中...' : '像素溶解 · 召唤 3D 手办'}
                </button>
              ) : (
                <span className="px-3 py-2 rounded-xl bg-neutral-900 border border-neutral-800 text-[11px] text-neutral-400">
                  当前等级免 3D（双幕验收闭环）
                </span>
              )}
            </>
          )}

          {act === 'figure' && (
            <>
              <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-xl px-1.5 py-1">
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.max(40, zoomPercent - 15);
                    setZoomPercent(next);
                    figureHandleRef.current?.setZoomPercent(next);
                  }}
                  className="w-7 h-7 rounded-lg hover:bg-white/10 flex items-center justify-center cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-11 text-center font-mono text-xs font-bold tabular-nums">
                  {zoomPercent}%
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.min(180, zoomPercent + 15);
                    setZoomPercent(next);
                    figureHandleRef.current?.setZoomPercent(next);
                  }}
                  className="w-7 h-7 rounded-lg hover:bg-white/10 flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={isTransitioning}
                onClick={() => void switchActWithDissolve('card')}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-400 text-neutral-950 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                返回 2.5D 闪卡
              </button>

              <button
                type="button"
                onClick={() => {
                  figureHandleRef.current?.resetCamera();
                  setZoomPercent(60);
                }}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 cursor-pointer"
                title="复位视角"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const dataUrl = figureHandleRef.current?.captureSnapshot();
                  if (!dataUrl) return;
                  const a = document.createElement('a');
                  a.href = dataUrl;
                  a.download = `${card.cardCode}-3d-showcase.png`;
                  a.click();
                }}
                className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-amber-300" />
                截图
              </button>
            </>
          )}
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 右侧完整成品档案与各环节验收清单（点击任意环节可直接回溯修改） */}
      {/* ==================================================================== */}
      <aside className="w-full lg:w-96 border-t lg:border-t-0 lg:border-l border-neutral-800 bg-neutral-950/95 p-5 flex flex-col gap-4 overflow-y-auto">
        <div>
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-500/35">
              {card.cardCode}
            </span>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-500/35">
              {card.visual?.renderConfig?.lifeSealMeta?.rarityText || 'RARE · L3 · 稀有'}
            </span>
          </div>
          <h2 className="text-xl font-black text-white mt-2">{card.title}</h2>
          <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
            {card.description || card.subtitle}
          </p>
        </div>

        {/* 4 环节验收联动看板 */}
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-3.5 space-y-2.5">
          <div className="text-xs font-bold text-neutral-200 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            全流程资产联动状态（点击可回溯调整）
          </div>

          <button
            type="button"
            onClick={() => onNavigateStage('card-template')}
            className="w-full p-2.5 rounded-lg bg-neutral-950/80 hover:bg-neutral-900 border border-neutral-800 hover:border-cyan-500/40 flex items-center justify-between text-left transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Palette className="w-4 h-4 text-purple-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-neutral-100">01 卡片模板与等级光学</div>
                <div className="text-[10px] text-neutral-400 truncate">
                  {boundTemplate?.name || '未绑定'}
                </div>
              </div>
            </div>
            <CheckCircle2
              className={`w-4 h-4 shrink-0 ${
                pipelineState.templateReady ? 'text-emerald-400' : 'text-neutral-600'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => onNavigateStage('card-editor')}
            className="w-full p-2.5 rounded-lg bg-neutral-950/80 hover:bg-neutral-900 border border-neutral-800 hover:border-cyan-500/40 flex items-center justify-between text-left transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Layers className="w-4 h-4 text-cyan-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-neutral-100">
                  02 规范化 3 层卡面素材 ({card.visual?.canvasWidth || 1200}×{card.visual?.canvasHeight || 1600})
                </div>
                <div className="text-[10px] text-neutral-400 truncate">
                  背景 L0 · {pipelineState.hasMidground ? '中景悬浮 L1 · ' : ''}透明主体 L2
                </div>
              </div>
            </div>
            <CheckCircle2
              className={`w-4 h-4 shrink-0 ${
                pipelineState.cardLayersReady ? 'text-emerald-400' : 'text-neutral-600'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => onNavigateStage('pack-template')}
            className="w-full p-2.5 rounded-lg bg-neutral-950/80 hover:bg-neutral-900 border border-neutral-800 hover:border-cyan-500/40 flex items-center justify-between text-left transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Package className="w-4 h-4 text-blue-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-neutral-100">03 卡包模板归属</div>
                <div className="text-[10px] text-neutral-400 truncate">
                  {linkedPack ? `${linkedPack.packCode} · ${linkedPack.title}` : '未绑定卡包模板'}
                </div>
              </div>
            </div>
            <CheckCircle2
              className={`w-4 h-4 shrink-0 ${
                pipelineState.packLinked ? 'text-emerald-400' : 'text-neutral-600'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => onNavigateStage('scene3d-template')}
            className="w-full p-2.5 rounded-lg bg-neutral-950/80 hover:bg-neutral-900 border border-neutral-800 hover:border-cyan-500/40 flex items-center justify-between text-left transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Box className="w-4 h-4 text-sky-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-neutral-100">
                  04 3D 模板与微缩台面 {!requires3d && '（该等级免 3D）'}
                </div>
                <div className="text-[10px] text-neutral-400 truncate">
                  {!requires3d
                    ? '按卡片等级自动跳过 3D 阶段'
                    : `${boundScene3d?.name || '台面.glb'} · ${
                        card.visual?.model3dUrl || '待投放角色 .glb'
                      }${modelStats?.hasEmbeddedTextures ? ' · PBR贴图' : ''}`}
                </div>
              </div>
            </div>
            <CheckCircle2
              className={`w-4 h-4 shrink-0 ${
                pipelineState.model3dReady ? 'text-emerald-400' : 'text-neutral-600'
              }`}
            />
          </button>
        </div>

        {/* 三层切片缩略对比 */}
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-3.5 space-y-2.5">
          <div className="text-xs font-bold text-neutral-200">三层 2.5D 视差层级结构（1200×1600）</div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: 'L0 背景层', src: card.visual?.backgroundAssetId, checker: false },
              {
                label: 'L1 悬浮中景',
                src: card.visual?.midgroundAssetId || card.visual?.foregroundAccentAssetId,
                checker: true,
              },
              { label: 'L2 主体前景', src: card.visual?.subjectAssetId, checker: true },
            ].map((item) => (
              <div key={item.label} className="space-y-1">
                <div
                  className="aspect-[3/4] rounded-lg overflow-hidden border border-neutral-700 bg-neutral-950 flex items-center justify-center"
                  style={
                    item.checker
                      ? {
                          backgroundImage:
                            'linear-gradient(45deg, #1e293b 25%, transparent 25%), linear-gradient(-45deg, #1e293b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1e293b 75%), linear-gradient(-45deg, transparent 75%, #1e293b 75%)',
                          backgroundSize: '10px 10px',
                          backgroundPosition: '0 0, 0 5px, 5px -5px, -5px 0px',
                        }
                      : undefined
                  }
                >
                  {item.src ? (
                    <img src={item.src} alt={item.label} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-[10px] text-neutral-600">未配置</span>
                  )}
                </div>
                <div className="text-[10px] text-center text-neutral-400 font-medium">
                  {item.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* CSV 奇遇任务信息 */}
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-3.5 space-y-2">
          <div className="text-xs font-bold text-emerald-300">奇遇行动规则（源自 CSV）</div>
          <div className="text-xs font-semibold text-neutral-100">{card.task?.title}</div>
          <ul className="space-y-1 text-[11px] text-neutral-400 list-disc pl-4">
            {(card.task?.steps || []).map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ul>
          <div className="pt-2 border-t border-neutral-800/80 text-[11px] text-neutral-300">
            <span className="text-neutral-500">完成判定：</span>
            {card.task?.completionCriteria}
          </div>
        </div>
      </aside>
    </div>
  );
};
