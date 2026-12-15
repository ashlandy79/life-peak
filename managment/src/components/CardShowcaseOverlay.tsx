import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Box,
  Camera,
  CheckCircle2,
  Layers,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Unlock,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import type {
  CardDefinition,
  CardTemplate,
  DigitalPackDefinition,
  Scene3DTemplate,
} from '../core/lifepackTypes';
import type { ExtendedTcgCardHandle } from '../core/tcgHoloRenderer';
import {
  DEFAULT_INITIAL_ZOOM,
  prefetchGlb,
  type FigureDioramaHandle,
} from '../core/figureDioramaRenderer';
import {
  doesCardRequire3d,
  resolveCardPack,
  resolveCardScene3d,
  resolveCardTemplate,
  resolveFigureStudioParams,
} from '../core/cardPipelineRules';
import { useResolvedCardPreview } from '../hooks/useResolvedCardPreview';
import {
  DigitalPackOpeningStage,
  type PackStageActions,
} from './DigitalPackOpeningStage';
import { TcgHoloCard } from './TcgHoloCard';
import { FigureDioramaViewport } from './FigureDioramaViewport';
import {
  ParticleMorphCanvas,
  type ParticleMorphMode,
  type ParticleMorphStage,
} from './ParticleMorphCanvas';

/**
 * 连贯单舞台状态机：
 * pack             -> 撕开卡包（零 3D 资源抢占，保证 60fps 丝滑弹卡）
 * card-sealed      -> 卡片放大至 >= 卡包尺寸居中展示（封印态，显示「解封卡片」）
 * unsealing        -> 点击「解封卡片」：晨雾消散全息觉醒
 * card-unsealed    -> 保持在 2.5D 已解封闪卡态（按钮平滑变为「3D 化」，同时后台静默预热 GLB 二进制）
 * morphing-to-3d   -> 点击「3D 化」：卡片像素溶解并化作螺旋星尘粒子 -> 汇聚实体化为 60% 初始缩放 3D 模型
 * figure-3d        -> 3D 手办盲盒展台（底部按钮变为「合并成卡片」）
 * morphing-to-card -> 点击「合并成卡片」：3D 模型粒子化消散 -> 汇聚重建为大号 2.5D 闪卡
 * card-solo        -> 合并回卡片后的 2.5D 闪卡态（按钮重新变为「3D 化」，可反复丝滑互转）
 */
type ShowcasePhase =
  | 'pack'
  | 'card-sealed'
  | 'unsealing'
  | 'card-unsealed'
  | 'morphing-to-3d'
  | 'figure-3d'
  | 'morphing-to-card'
  | 'card-solo';

interface CardShowcaseOverlayProps {
  card: CardDefinition | null;
  templates: CardTemplate[];
  packs: DigitalPackDefinition[];
  scene3dTemplates: Scene3DTemplate[];
  onClose: () => void;
}

export const CardShowcaseOverlay: React.FC<CardShowcaseOverlayProps> = ({
  card,
  templates,
  packs,
  scene3dTemplates,
  onClose,
}) => {
  const [phase, setPhase] = useState<ShowcasePhase>('pack');
  const [cardSealed, setCardSealed] = useState<boolean>(true);
  const [isTransitioning, setIsTransitioning] = useState<boolean>(false);
  const [energyPulse, setEnergyPulse] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [zoomPercent, setZoomPercent] = useState<number>(DEFAULT_INITIAL_ZOOM);
  const [replayNonce, setReplayNonce] = useState<number>(0);

  // 粒子化变形控制
  const [particleMode, setParticleMode] = useState<ParticleMorphMode>(null);
  const [particleStage, setParticleStage] = useState<ParticleMorphStage>('scatter');

  // 3D 舞台挂载与可见状态（仅在点击「3D 化」后挂载，绝不阻塞撕包动画）
  const [mount3dLayer, setMount3dLayer] = useState<boolean>(false);
  const [reveal3dCanvas, setReveal3dCanvas] = useState<boolean>(false);
  const [is3dReady, setIs3dReady] = useState<boolean>(false);
  const [morphSource, setMorphSource] = useState<'pack-card' | 'solo-card'>('pack-card');

  const packActionsRef = useRef<PackStageActions | null>(null);
  const cardHandleRef = useRef<ExtendedTcgCardHandle | null>(null);
  const soloCardHandleRef = useRef<ExtendedTcgCardHandle | null>(null);
  const figureHandleRef = useRef<FigureDioramaHandle | null>(null);
  const ready3dResolversRef = useRef<(() => void)[]>([]);
  const is3dReadyRef = useRef<boolean>(false);
  is3dReadyRef.current = is3dReady;

  const boundTemplate = useMemo(
    () => resolveCardTemplate(card, templates),
    [card, templates]
  );
  const boundPack = useMemo(
    () => resolveCardPack(card, packs) || packs[0] || null,
    [card, packs]
  );
  const requires3d = useMemo(
    () => doesCardRequire3d(card, templates),
    [card, templates]
  );
  const boundScene3d = useMemo(
    () => resolveCardScene3d(card, scene3dTemplates, templates),
    [card, scene3dTemplates, templates]
  );

  // 是否具备可 3D 化的资产
  const has3dModel = Boolean(requires3d && card?.visual?.model3dUrl);
  const figureModelUrl = card?.visual?.model3dUrl || '/models/blueberry.glb';

  const { assets: soloCardAssets, holoParams: soloHoloParams, backgroundUrl } =
    useResolvedCardPreview({
      card,
      templates,
      isSealed: false,
    });

  const figureStudioParams = useMemo(
    () => resolveFigureStudioParams(card, boundScene3d, backgroundUrl),
    [card, boundScene3d, backgroundUrl]
  );

  const accentColor =
    boundTemplate?.outerBorder?.color ||
    boundTemplate?.borderCustomColor ||
    '#7dd3fc';

  // 打开剧场时完全重置状态（此时不拉取 56MB GLB，确保撕包开卡零掉帧）
  useEffect(() => {
    if (!card) return;
    setPhase('pack');
    setCardSealed(true);
    setIsTransitioning(false);
    setEnergyPulse(false);
    setZoomPercent(DEFAULT_INITIAL_ZOOM);
    setParticleMode(null);
    setParticleStage('scatter');
    setMount3dLayer(false);
    setReveal3dCanvas(false);
    setIs3dReady(false);
    is3dReadyRef.current = false;
    ready3dResolversRef.current = [];
    cardHandleRef.current = null;
    soloCardHandleRef.current = null;
    figureHandleRef.current = null;
  }, [card?.id]);

  // 仅在解封完成、静止展示 2.5D 卡片时静默后台预下载 GLB 二进制（不初始化 Three.js，不阻塞渲染）
  useEffect(() => {
    if (phase !== 'card-unsealed' || !has3dModel) return;
    const timer = setTimeout(() => {
      prefetchGlb(figureModelUrl);
      if (
        figureStudioParams.dioramaPreset === 'custom_glb' &&
        figureStudioParams.dioramaBaseUrl
      ) {
        prefetchGlb(figureStudioParams.dioramaBaseUrl);
      }
    }, 360);
    return () => clearTimeout(timer);
  }, [
    phase,
    has3dModel,
    figureModelUrl,
    figureStudioParams.dioramaPreset,
    figureStudioParams.dioramaBaseUrl,
  ]);

  useEffect(() => {
    if (!card) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [card, onClose]);

  const waitFor3dReady = useCallback(() => {
    if (is3dReadyRef.current && figureHandleRef.current) {
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 10000);
      ready3dResolversRef.current.push(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  }, []);

  const handle3dReadyForMorph = useCallback((handle: FigureDioramaHandle) => {
    figureHandleRef.current = handle;
    is3dReadyRef.current = true;
    setIs3dReady(true);
    const pending = ready3dResolversRef.current.splice(0);
    pending.forEach((fn) => fn());
  }, []);

  const handlePackStageActions = useCallback((actions: PackStageActions) => {
    packActionsRef.current = actions;
  }, []);

  // 卡片从卡包弹起就位后仅切换至封印态，绝不挂载 Three.js，彻底消除撕包卡顿
  const handleCardPresented = useCallback(() => {
    setPhase((prev) => (prev === 'pack' ? 'card-sealed' : prev));
  }, []);

  // 点击「解封卡片」：仅播放晨雾消散觉醒，完成后停留在 2.5D 已解封卡片态（按钮变为「3D 化」）
  const handleTriggerUnseal = useCallback(() => {
    if (phase !== 'card-sealed' || isTransitioning) return;
    setPhase('unsealing');
    setEnergyPulse(true);

    const afterUnseal = () => {
      setCardSealed(false);
      setPhase('card-unsealed');
      setTimeout(() => setEnergyPulse(false), 450);
    };

    const handle = cardHandleRef.current;
    if (handle) {
      handle.triggerUnsealTransition(afterUnseal);
    } else {
      afterUnseal();
    }
  }, [phase, isTransitioning]);

  const handleNativeUnsealStart = useCallback(() => {
    setPhase('unsealing');
    setEnergyPulse(true);
  }, []);

  const handleNativeUnsealComplete = useCallback(() => {
    setCardSealed(false);
    setPhase('card-unsealed');
    setTimeout(() => setEnergyPulse(false), 450);
  }, []);

  // 点击「3D 化」：卡片崩解为星尘光粒 -> 螺旋凝聚 -> 自然实体化为 60% 初始缩放的 3D 模型
  const runParticleMorphTo3d = useCallback(
    async (source: 'pack-card' | 'solo-card') => {
      if (!has3dModel || isTransitioning) return;
      setIsTransitioning(true);
      setMorphSource(source);
      setReveal3dCanvas(false);
      setEnergyPulse(true);
      setParticleMode('to-3d');
      setParticleStage('scatter');
      setPhase('morphing-to-3d');

      const activeCardHandle =
        source === 'pack-card' ? cardHandleRef.current : soloCardHandleRef.current;

      // 1) 启动卡片像素溶解 + 粒子脱离（520ms）
      const cardDissolvePromise = Promise.all([
        activeCardHandle
          ? activeCardHandle.animatePixelDissolve(0, 1, 520)
          : Promise.resolve(),
        new Promise((r) => setTimeout(r, 520)),
      ]);

      // 2) 稍延 90ms 后挂载 3D 舞台（让粒子化起手帧完全流畅，再无缝利用粒子旋涡掩护 GLB 解析）
      await new Promise((r) => setTimeout(r, 90));
      setMount3dLayer(true);

      // 3) 等待卡片溶解完成且 3D 舞台就绪
      await Promise.all([cardDissolvePromise, waitFor3dReady()]);

      // 4) 复位到 60% 初始构图，粒子开始向 3D 模型轮廓急速汇聚，同时 3D 展台与角色自下而上实体化
      figureHandleRef.current?.resetCamera();
      setZoomPercent(DEFAULT_INITIAL_ZOOM);
      setParticleStage('converge');
      setReveal3dCanvas(true);

      const entrancePromise = figureHandleRef.current
        ? figureHandleRef.current.playMaterializeEntrance()
        : Promise.resolve();

      await Promise.all([
        entrancePromise,
        new Promise((r) => setTimeout(r, 680)),
      ]);

      // 5) 稳态 3D：卸载 2.5D 卡层与粒子层，保持 60fps 流畅旋转
      cardHandleRef.current = null;
      soloCardHandleRef.current = null;
      setParticleMode(null);
      setPhase('figure-3d');
      setIsTransitioning(false);
      setTimeout(() => setEnergyPulse(false), 260);
    },
    [has3dModel, isTransitioning, waitFor3dReady]
  );

  // 点击「合并成卡片」：3D 模型粒子化消散 -> 星尘向 3:4 卡框回拢 -> 重建为大号 2.5D 闪卡
  const handleMergeBackToCard = useCallback(async () => {
    if (isTransitioning || phase !== 'figure-3d') return;
    setIsTransitioning(true);
    setEnergyPulse(true);
    setParticleMode('to-card');
    setParticleStage('scatter');
    setPhase('morphing-to-card');

    const dissolve3dPromise = figureHandleRef.current
      ? figureHandleRef.current.playDissolveOut(420)
      : Promise.resolve();

    // 220ms 后切换为汇聚阶段，粒子回拢至卡片框同时 2.5D 卡片同步从 1->0 像素显现
    const convergeTimer = setTimeout(() => {
      setParticleStage('converge');
      setReveal3dCanvas(false);
    }, 220);

    await Promise.all([
      dissolve3dPromise,
      new Promise((r) => setTimeout(r, 680)),
    ]);
    clearTimeout(convergeTimer);

    setParticleMode(null);
    setReveal3dCanvas(false);
    setPhase('card-solo');
    setIsTransitioning(false);
    setTimeout(() => setEnergyPulse(false), 260);
  }, [isTransitioning, phase]);

  const handleSoloCardReady = useCallback((handle: ExtendedTcgCardHandle) => {
    soloCardHandleRef.current = handle;
    handle.setDissolveProgress(1);
    setTimeout(() => {
      void handle.animatePixelDissolve(1, 0, 480);
    }, 180);
  }, []);

  const handleReplayFromPack = useCallback(() => {
    if (isTransitioning) return;
    setCardSealed(true);
    setZoomPercent(DEFAULT_INITIAL_ZOOM);
    setParticleMode(null);
    setParticleStage('scatter');
    setMount3dLayer(false);
    setReveal3dCanvas(false);
    setIs3dReady(false);
    is3dReadyRef.current = false;
    cardHandleRef.current = null;
    soloCardHandleRef.current = null;
    figureHandleRef.current = null;
    setReplayNonce((n) => n + 1);
    setPhase('pack');
  }, [isTransitioning]);

  if (!card) return null;

  const showPackCardLayer =
    phase === 'pack' ||
    phase === 'card-sealed' ||
    phase === 'unsealing' ||
    phase === 'card-unsealed' ||
    (phase === 'morphing-to-3d' && morphSource === 'pack-card');

  const showSoloCardLayer =
    phase === 'card-solo' ||
    phase === 'morphing-to-card' ||
    (phase === 'morphing-to-3d' && morphSource === 'solo-card');

  const stageStepLabel =
    phase === 'pack'
      ? '01 · 撕开卡包'
      : phase === 'card-sealed' || phase === 'unsealing'
      ? '02 · 解封觉醒'
      : phase === 'morphing-to-3d'
      ? '03 · 粒子化 3D 成型中'
      : phase === 'figure-3d'
      ? '03 · 3D 手办盲盒'
      : phase === 'morphing-to-card'
      ? '02 · 粒子汇聚成卡中'
      : has3dModel
      ? '02 · 已解封闪卡（可 3D 化）'
      : '02 · 已解封珍藏';

  return (
    <div className="fixed inset-0 z-50 bg-[#060913] text-neutral-100 flex flex-col overflow-hidden select-none animate-fadeIn">
      {/* 统一深蓝液态氛围底（全程同一空间，杜绝跳软件般的割裂感） */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-700"
        style={{
          background:
            'radial-gradient(ellipse at 50% 46%, rgba(30,64,175,0.28) 0%, rgba(10,16,34,0.94) 58%, #060913 100%)',
        }}
      />

      {/* 变形能量光环 */}
      <div
        className={`pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-700 z-20 ${
          energyPulse
            ? 'w-[540px] h-[540px] opacity-60 scale-100'
            : 'w-[180px] h-[180px] opacity-0 scale-75'
        }`}
        style={{
          background:
            'radial-gradient(circle, rgba(125,211,252,0.42) 0%, rgba(99,102,241,0.18) 45%, rgba(6,9,19,0) 72%)',
          filter: 'blur(26px)',
        }}
      />

      {/* 极简悬浮顶栏 */}
      <header className="relative z-30 h-14 px-4 sm:px-6 flex items-center justify-between border-b border-white/8 bg-neutral-950/50 backdrop-blur-xl">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-xs font-semibold text-neutral-200 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>返回</span>
          </button>

          <div className="h-4 w-px bg-white/12 hidden sm:block" />

          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-300 border border-cyan-400/30 shrink-0">
              {card.cardCode}
            </span>
            <span className="text-sm font-black text-white truncate">{card.title}</span>
            {boundTemplate && (
              <span
                className="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded text-neutral-950 shrink-0"
                style={{
                  backgroundColor: accentColor,
                }}
              >
                {boundTemplate.rarityBadge || boundTemplate.rarityTier}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-mono text-cyan-200/90 bg-white/6 border border-white/10 px-3 py-1 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
            {stageStepLabel}
          </span>

          <button
            type="button"
            onClick={handleReplayFromPack}
            disabled={isTransitioning}
            className="px-2.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-xs font-semibold text-neutral-200 flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40"
            title="从撕卡包重新体验全过程"
          >
            <RotateCcw className="w-3.5 h-3.5 text-cyan-300" />
            <span className="hidden sm:inline">重播撕包</span>
          </button>

          {showPackCardLayer && (
            <button
              type="button"
              onClick={() => {
                const muted = packActionsRef.current?.toggleMute();
                if (typeof muted === 'boolean') setIsMuted(muted);
              }}
              className="p-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-neutral-200 transition-colors cursor-pointer"
              title={isMuted ? '开启音效' : '静音'}
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-neutral-300 hover:text-white transition-colors cursor-pointer"
            title="关闭展示 (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* 单舞台重叠剧场容器 */}
      <main className="relative flex-1 overflow-hidden">
        {/* 3D 手办盲盒展台层（点击「3D 化」后才挂载，绝不拖慢撕包与 2.5D 卡片） */}
        {mount3dLayer && has3dModel && (
          <div
            className={`absolute inset-0 transition-all duration-500 ease-out ${
              phase === 'figure-3d'
                ? 'opacity-100 scale-100 z-10 pointer-events-auto'
                : phase === 'morphing-to-3d' && reveal3dCanvas
                ? 'opacity-100 scale-100 z-10 pointer-events-none'
                : phase === 'morphing-to-card' && reveal3dCanvas
                ? 'opacity-80 scale-95 z-10 pointer-events-none'
                : 'opacity-0 scale-95 z-0 pointer-events-none'
            }`}
          >
            {/* 顶部盲盒标尺标题 */}
            <div
              className={`absolute top-5 left-0 right-0 z-20 flex flex-col items-center pointer-events-none transition-all duration-500 ${
                phase === 'figure-3d'
                  ? 'opacity-100 translate-y-0'
                  : 'opacity-0 -translate-y-2'
              }`}
            >
              <div className="text-[10px] tracking-[0.28em] uppercase text-cyan-200/75 font-mono">
                FIGURE BOX · 手办盲盒 · {card.cardCode}
              </div>
              <div className="text-xl sm:text-2xl font-extrabold tracking-tight text-white mt-0.5 drop-shadow">
                {card.title}
              </div>
            </div>

            <FigureDioramaViewport
              modelUrl={figureModelUrl}
              modelFileName={`${card.title}.glb`}
              params={figureStudioParams}
              className="w-full h-full"
              autoPlayEntrance={false}
              hideLoadingOverlay
              onHandleReady={(h) => {
                if (h) figureHandleRef.current = h;
              }}
              onReadyForMorph={handle3dReadyForMorph}
              onZoomChange={setZoomPercent}
            />
          </div>
        )}

        {/* 卡包撕开 + 封印/解封卡片层 */}
        {showPackCardLayer && (
          <div
            className={`absolute inset-0 flex items-center justify-center transition-all duration-500 ease-out ${
              phase === 'morphing-to-3d'
                ? 'opacity-0 scale-105 z-20 pointer-events-none'
                : 'opacity-100 scale-100 z-20 pointer-events-auto'
            }`}
          >
            <DigitalPackOpeningStage
              key={`${card.id}-${replayNonce}`}
              pack={boundPack}
              linkedCards={[card]}
              templates={templates}
              seamlessShowcase
              cardSealed={cardSealed}
              onCardReady={(h) => {
                cardHandleRef.current = h;
              }}
              onCardPresented={handleCardPresented}
              onCardUnseal={handleNativeUnsealStart}
              onCardUnsealComplete={handleNativeUnsealComplete}
              onPackReset={() => {
                setCardSealed(true);
                setPhase('pack');
              }}
              onStageActionsReady={handlePackStageActions}
              className="!bg-transparent !w-full !h-full"
            />
          </div>
        )}

        {/* 合并回卡片的大号 2.5D 闪卡层（与撕包弹出的卡片尺寸完全对齐） */}
        {showSoloCardLayer && (
          <div
            className={`absolute inset-0 flex items-center justify-center px-4 pb-16 transition-all duration-500 ease-out ${
              phase === 'morphing-to-3d'
                ? 'opacity-0 scale-105 z-20 pointer-events-none'
                : phase === 'morphing-to-card'
                ? 'opacity-100 scale-100 z-20 pointer-events-none'
                : 'opacity-100 scale-100 z-20 pointer-events-auto'
            }`}
          >
            {soloCardAssets ? (
              <div className="w-[min(86vw,390px)]">
                <TcgHoloCard
                  assets={soloCardAssets}
                  initialParameters={soloHoloParams}
                  onCardReady={handleSoloCardReady}
                />
              </div>
            ) : null}
          </div>
        )}

        {/* 粒子化过渡特效层（卡片 <-> 3D 模型丝滑星尘变形） */}
        <ParticleMorphCanvas
          mode={particleMode}
          stage={particleStage}
          accentColor={accentColor}
          className="z-[25]"
        />

        {/* 底部统一变形交互胶囊 */}
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 max-w-[94%]">
          <div className="flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-2xl bg-neutral-950/80 border border-white/15 backdrop-blur-xl shadow-2xl transition-all duration-300">
            {/* 阶段 1: 撕开卡包 */}
            {phase === 'pack' && (
              <>
                <span className="text-xs text-neutral-300 px-2">
                  向右划开卡包顶部封条，或点击右侧一键撕包
                </span>
                <button
                  type="button"
                  onClick={() => packActionsRef.current?.triggerDemo()}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 text-neutral-950 font-extrabold text-xs flex items-center gap-1.5 shadow-lg shadow-cyan-500/25 transition-all hover:scale-[1.03] active:scale-[0.98] cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>一键撕开卡包</span>
                </button>
              </>
            )}

            {/* 阶段 2: 封印态卡片 -> 点击「解封卡片」（先不 3D 化） */}
            {(phase === 'card-sealed' || phase === 'unsealing') && (
              <>
                {phase === 'card-sealed' && (
                  <button
                    type="button"
                    onClick={() => cardHandleRef.current?.flipCard()}
                    className="px-3 py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/12 text-xs font-semibold text-neutral-200 transition-colors cursor-pointer"
                  >
                    翻转卡背
                  </button>
                )}

                <button
                  type="button"
                  disabled={phase !== 'card-sealed'}
                  onClick={handleTriggerUnseal}
                  className="min-w-[152px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-400 hover:from-indigo-400 hover:to-cyan-300 disabled:opacity-85 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/35 transition-all duration-300 hover:scale-[1.03] active:scale-[0.97] cursor-pointer"
                >
                  {phase === 'card-sealed' ? (
                    <>
                      <Unlock className="w-4 h-4" />
                      <span>解封卡片</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 animate-spin" />
                      <span>正在解封觉醒...</span>
                    </>
                  )}
                </button>
              </>
            )}

            {/* 阶段 2.5: 已解封 2.5D 卡片态（按钮平滑变为「3D 化」） & 粒子化变形中 */}
            {(phase === 'card-unsealed' ||
              phase === 'card-solo' ||
              phase === 'morphing-to-3d') && (
              <>
                {phase !== 'morphing-to-3d' && (
                  <button
                    type="button"
                    onClick={() =>
                      (phase === 'card-solo'
                        ? soloCardHandleRef.current
                        : cardHandleRef.current
                      )?.flipCard()
                    }
                    className="px-3 py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/12 text-xs font-semibold text-neutral-200 transition-colors cursor-pointer"
                  >
                    翻转卡背
                  </button>
                )}

                {has3dModel ? (
                  <button
                    type="button"
                    disabled={isTransitioning || phase === 'morphing-to-3d'}
                    onClick={() =>
                      void runParticleMorphTo3d(
                        phase === 'card-solo' ? 'solo-card' : 'pack-card'
                      )
                    }
                    className="min-w-[162px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-400 hover:from-cyan-300 hover:to-indigo-300 text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/35 transition-all hover:scale-[1.04] active:scale-[0.97] cursor-pointer disabled:opacity-80"
                  >
                    <Wand2
                      className={`w-4 h-4 ${
                        phase === 'morphing-to-3d' ? 'animate-pulse' : ''
                      }`}
                    />
                    <span>
                      {phase === 'morphing-to-3d' ? '粒子化 3D 成型中...' : '3D 化'}
                    </span>
                  </button>
                ) : (
                  <div className="min-w-[152px] px-5 py-2.5 rounded-xl bg-emerald-500/18 border border-emerald-400/40 text-emerald-200 font-extrabold text-xs flex items-center justify-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>已解封 · 珍藏入册</span>
                  </div>
                )}
              </>
            )}

            {/* 阶段 3: 3D 界面 -> 再次点击「合并成卡片」 */}
            {(phase === 'figure-3d' || phase === 'morphing-to-card') && (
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
                    title="缩小"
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
                    title="放大"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={isTransitioning || phase === 'morphing-to-card'}
                  onClick={() => void handleMergeBackToCard()}
                  className="min-w-[156px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-400 hover:from-cyan-300 hover:to-indigo-300 text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-cyan-500/25 transition-all hover:scale-[1.03] active:scale-[0.97] cursor-pointer disabled:opacity-65"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>
                    {phase === 'morphing-to-card' ? '粒子汇聚成卡中...' : '合并成卡片'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    figureHandleRef.current?.resetCamera();
                    setZoomPercent(DEFAULT_INITIAL_ZOOM);
                  }}
                  className="p-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/12 cursor-pointer"
                  title="复位视角 (60%)"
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
                  className="px-3 py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/12 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  title="保存 3D 展示截图"
                >
                  <Camera className="w-3.5 h-3.5 text-amber-300" />
                  <span>拍照</span>
                </button>
              </>
            )}
          </div>

          {(phase === 'card-unsealed' || phase === 'card-solo') &&
            requires3d &&
            !has3dModel && (
              <div className="text-[11px] text-amber-300/85 bg-amber-950/50 border border-amber-500/30 px-3 py-1 rounded-full backdrop-blur-md flex items-center gap-1.5">
                <Box className="w-3 h-3" />
                <span>
                  该卡为高阶 3D 等级，投放{' '}
                  <code className="font-mono">
                    public/cards/{card.cardCode.toLowerCase()}/model.glb
                  </code>{' '}
                  后即可解锁粒子化 3D 体验
                </span>
              </div>
            )}
        </div>
      </main>
    </div>
  );
};
