import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Box,
  Camera,
  CheckCircle2,
  Layers,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sparkles,
  Sun,
  Upload,
  AlertCircle,
  Wand2,
  ArrowRight,
  Save,
  Check,
} from 'lucide-react';
import {
  mountFigureDioramaStage,
  DEFAULT_DIORAMA_BASE_URL,
  DEFAULT_FIGURE_STUDIO_PARAMS,
  type BackdropPreset,
  type ClayMaterialPreset,
  type DioramaPreset,
  type FigureDioramaHandle,
  type FigureModelStats,
  type FigureStudioParams,
} from '../../core/figureDioramaRenderer';
import { TcgHoloCard } from '../TcgHoloCard';
import type { ExtendedTcgCardHandle } from '../../core/tcgHoloRenderer';
import type { CardDefinition, CardTemplate, Scene3DTemplate } from '../../core/lifepackTypes';
import type { TcgCardAssets, TcgHoloParameters } from '../../core/types';
import { DEFAULT_TCG_PARAMETERS, DEFAULT_LIFE_SEAL_META } from '../../core/parameters';
import { doesCardRequire3d } from '../../core/cardPipelineRules';
import { generateSampleCardBundleAsync } from '../../utils/sampleAssets';
import { renderLifeSealUiLayer } from '../../utils/lifeSealUiRenderer';
import { api } from '../../services/api';

interface ModelDevStudioViewProps {
  cards: CardDefinition[];
  templates?: CardTemplate[];
  scene3dTemplates?: Scene3DTemplate[];
  activeCardId?: string | null;
  onSelectActiveCard?: (cardId: string) => void;
  onRefresh?: () => void;
  onApplyScene3dToCard?: (scene3dId: string) => Promise<void> | void;
  onProceedNext?: () => void;
}

type StageMode = 'figure' | 'card';

const RIM_COLOR_SWATCHES = [
  { label: '冰川青', hex: '#7ce8ff' },
  { label: '熏衣草', hex: '#c084fc' },
  { label: '鎏金暖', hex: '#fde047' },
  { label: '蜜桃霓', hex: '#f472b6' },
  { label: '薄荷绿', hex: '#4ade80' },
  { label: '纯白光', hex: '#ffffff' },
];

export const ModelDevStudioView: React.FC<ModelDevStudioViewProps> = ({
  cards,
  templates = [],
  scene3dTemplates = [],
  activeCardId,
  onSelectActiveCard,
  onRefresh,
  onApplyScene3dToCard,
  onProceedNext,
}) => {
  const [stageMode, setStageMode] = useState<StageMode>('figure');
  const [isTransitioning, setIsTransitioning] = useState(false);

  // 3D 场景模板与参数状态
  const [selectedScene3dId, setSelectedScene3dId] = useState<string>(
    scene3dTemplates[0]?.id || 'scene3d-desk'
  );
  const [savingScene3d, setSavingScene3d] = useState(false);
  const [savedScene3dOk, setSavedScene3dOk] = useState(false);
  const [modelUrl, setModelUrl] = useState<string>('/models/blueberry.glb');
  const [modelFileName, setModelFileName] = useState<string>('蓝莓.glb');
  const [customBaseName, setCustomBaseName] = useState<string>('台面.glb (冬夜书桌)');
  const [modelLoading, setModelLoading] = useState<boolean>(true);
  const [modelError, setModelError] = useState<string>('');
  const [modelStats, setModelStats] = useState<FigureModelStats | null>(null);
  const [zoomPercent, setZoomPercent] = useState<number>(60);
  const [params, setParams] = useState<FigureStudioParams>({ ...DEFAULT_FIGURE_STUDIO_PARAMS });
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // 关联 2.5D 卡面状态（默认联动工坊当前激活卡片，如 LP-0288）
  const [selectedCardId, setSelectedCardId] = useState<string>(
    activeCardId || cards[0]?.id || 'sample'
  );
  const activeCardObj = cards.find((c) => c.id === selectedCardId) || null;
  const activeCardNeeds3d = activeCardObj ? doesCardRequire3d(activeCardObj, templates) : true;
  const selectedScene3d =
    scene3dTemplates.find((s) => s.id === selectedScene3dId) || scene3dTemplates[0] || null;

  const handleSelectScene3dTemplate = (tpl: Scene3DTemplate) => {
    setSelectedScene3dId(tpl.id);
    setCustomBaseName(
      tpl.dioramaBaseUrl
        ? tpl.dioramaBaseUrl.includes('diorama-desk')
          ? '台面.glb (冬夜书桌)'
          : tpl.dioramaBaseUrl.split('/').pop() || tpl.name
        : ''
    );
    setParams((prev) => ({
      ...prev,
      ...tpl.lighting,
      dioramaPreset: tpl.dioramaPreset,
      dioramaBaseUrl: tpl.dioramaBaseUrl || prev.dioramaBaseUrl,
      backdropPreset: tpl.backdropPreset,
    }));
  };

  const handleSaveCurrentScene3d = async () => {
    if (!selectedScene3d) return;
    setSavingScene3d(true);
    setSavedScene3dOk(false);
    try {
      await api.updateScene3dTemplate(selectedScene3d.id, {
        dioramaPreset: params.dioramaPreset,
        dioramaBaseUrl:
          params.dioramaPreset === 'custom_glb'
            ? params.dioramaBaseUrl || DEFAULT_DIORAMA_BASE_URL
            : null,
        backdropPreset: params.backdropPreset,
        lighting: {
          keyIntensity: params.keyIntensity,
          rimIntensity: params.rimIntensity,
          rimColor: params.rimColor,
          fillIntensity: params.fillIntensity,
          envIntensity: params.envIntensity,
          matteRoughness: params.matteRoughness,
          autoGround: params.autoGround,
          yOffset: params.yOffset,
          autoRotate: params.autoRotate,
          idleFloat: params.idleFloat,
        },
      });
      onRefresh?.();
      setSavedScene3dOk(true);
      setTimeout(() => setSavedScene3dOk(false), 2000);
    } catch (err: any) {
      alert(`保存 3D 场景模板失败：${err?.message || err}`);
    } finally {
      setSavingScene3d(false);
    }
  };
  const [cardAssets, setCardAssets] = useState<TcgCardAssets | null>(null);
  const [cardHoloParams, setCardHoloParams] = useState<TcgHoloParameters>({
    ...DEFAULT_TCG_PARAMETERS,
    isSealed: false,
    rimColor: 'pearl-blue',
  });

  const dioramaHostRef = useRef<HTMLDivElement | null>(null);
  const dioramaHandleRef = useRef<FigureDioramaHandle | null>(null);
  const cardHandleRef = useRef<ExtendedTcgCardHandle | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const baseObjectUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const baseFileInputRef = useRef<HTMLInputElement | null>(null);
  const shouldFadeInCardRef = useRef<boolean>(false);

  useEffect(() => {
    if (activeCardId && cards.some((c) => c.id === activeCardId)) {
      setSelectedCardId(activeCardId);
    }
  }, [activeCardId, cards]);

  // 加载配对的 2.5D 卡面资产（默认生成高质感示例卡，也可从资产库选择任意真实卡片）
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [sample, assetList] = await Promise.all([
          generateSampleCardBundleAsync(),
          api.getAssets().catch(() => []),
        ]);
        if (cancelled) return;

        const chosenCard =
          selectedCardId !== 'sample'
            ? cards.find((c) => c.id === selectedCardId)
            : cards.find((c) => c.visual?.subjectAssetId) || null;

        const resolveUrl = (idOrUrl: string | null | undefined, fallback: string) => {
          if (!idOrUrl) return fallback;
          if (idOrUrl.startsWith('data:') || idOrUrl.startsWith('/') || idOrUrl.startsWith('http')) {
            return idOrUrl;
          }
          return assetList.find((a) => a.id === idOrUrl)?.url || fallback;
        };

        if (chosenCard) {
          const bg = resolveUrl(chosenCard.visual?.backgroundAssetId, sample.backgroundUrl);
          const mid = resolveUrl(
            chosenCard.visual?.midgroundAssetId || chosenCard.visual?.foregroundAccentAssetId,
            ''
          );
          const sub = resolveUrl(chosenCard.visual?.subjectAssetId, sample.subjectUrl);
          const struct = resolveUrl(
            chosenCard.visual?.foregroundOccluderAssetId,
            chosenCard.visual?.subjectAssetId ? '' : sample.structureUrl
          );
          const meta = chosenCard.visual?.renderConfig?.lifeSealMeta || {
            ...DEFAULT_LIFE_SEAL_META,
            sealTitle: chosenCard.title || '蓝莓盲盒手办',
            cardNumber: chosenCard.cardCode || '#LP-3D',
            taskMainText: chosenCard.task?.title || DEFAULT_LIFE_SEAL_META.taskMainText,
            taskSubText: chosenCard.subtitle || DEFAULT_LIFE_SEAL_META.taskSubText,
          };
          const rimColor = chosenCard.visual?.renderConfig?.rimColor || 'pearl-blue';
          const cw = chosenCard.visual?.canvasWidth || 1200;
          const ch = chosenCard.visual?.canvasHeight || 1600;
          const uiUrl = await renderLifeSealUiLayer(
            {
              ...meta,
              sectorState: 'redeemed',
            },
            rimColor,
            [cw, ch]
          );
          if (cancelled) return;

          setCardAssets({
            width: cw,
            height: ch,
            background: bg,
            midground: mid || undefined,
            character: sub,
            ui: uiUrl || sample.uiUrl,
            structure: struct || sample.structureUrl,
            back: sample.backUrl,
          });
          setCardHoloParams({
            ...(chosenCard.visual?.renderConfig?.tcgParameters || DEFAULT_TCG_PARAMETERS),
            isSealed: false,
          });
          // 同步原卡氛围背景图与 3D 台面模板到 3D 展台
          const cardScene3d = scene3dTemplates.find((s) => s.id === chosenCard.scene3dTemplateId);
          if (cardScene3d) {
            setSelectedScene3dId(cardScene3d.id);
          }
          const resolvedBaseUrl =
            chosenCard.visual?.dioramaBaseUrl ||
            cardScene3d?.dioramaBaseUrl ||
            DEFAULT_DIORAMA_BASE_URL;
          setCustomBaseName(
            resolvedBaseUrl.includes('diorama-desk')
              ? '台面.glb (冬夜书桌)'
              : resolvedBaseUrl.split('/').pop() || '自定义台面.glb'
          );
          setParams((prev) => ({
            ...prev,
            ...(cardScene3d?.lighting || {}),
            dioramaPreset: chosenCard.visual?.dioramaBaseUrl
              ? 'custom_glb'
              : cardScene3d?.dioramaPreset || 'custom_glb',
            dioramaBaseUrl: resolvedBaseUrl,
            backdropImageUrl: bg,
          }));
          if (chosenCard.visual?.model3dUrl && !objectUrlRef.current) {
            setModelUrl(chosenCard.visual.model3dUrl);
            setModelFileName(`${chosenCard.title}.glb`);
          }
        } else {
          const uiUrl = await renderLifeSealUiLayer(
            {
              ...DEFAULT_LIFE_SEAL_META,
              sealTitle: '蓝莓手办 · VOL.01',
              taskMainText: '点击下方按钮以像素溶解\n切换 3D 盲盒微缩展台。',
              taskSubText: '支持 360° 旋转、自动落底与三点影棚布光。',
              cardNumber: 'LP-3D01',
              sectorState: 'redeemed',
            },
            'pearl-blue',
            [1080, 1440]
          );
          if (cancelled) return;
          setCardAssets({
            width: 1080,
            height: 1440,
            background: sample.backgroundUrl,
            character: sample.subjectUrl,
            ui: uiUrl || sample.uiUrl,
            structure: sample.structureUrl,
            back: sample.backUrl,
          });
        }
      } catch (err) {
        console.warn('[ModelDevStudioView] 准备配对 2.5D 卡面失败:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedCardId, cards]);

  // 挂载/卸载 Three.js 3D 盲盒舞台（与 TcgHoloCard 严格互斥，确保单屏永远只有 1 个 WebGL 上下文）
  useEffect(() => {
    if (stageMode !== 'figure' || !dioramaHostRef.current) return;

    let cancelled = false;
    setModelLoading(true);
    setModelError('');

    const handle = mountFigureDioramaStage(dioramaHostRef.current, params, {
      onZoomChange: (pct) => {
        if (!cancelled) setZoomPercent(pct);
      },
      onError: (err) => {
        if (!cancelled) setModelError(err.message);
      },
    });
    dioramaHandleRef.current = handle;

    handle
      .loadModel(modelUrl, modelFileName, true)
      .then((stats) => {
        if (!cancelled) {
          setModelStats(stats);
          setModelLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setModelError(`加载 3D 模型失败：${err?.message || String(err)}`);
          setModelLoading(false);
        }
      });

    return () => {
      cancelled = true;
      handle.dispose();
      dioramaHandleRef.current = null;
    };
  }, [stageMode, modelUrl]);

  // 实时同步影棚参数到 Three.js 实例
  useEffect(() => {
    dioramaHandleRef.current?.updateParams(params);
  }, [params]);

  // 清理用户上传的临时 ObjectURL
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      if (baseObjectUrlRef.current) {
        URL.revokeObjectURL(baseObjectUrlRef.current);
      }
    };
  }, []);

  // 上传 AI 生成的自定义微缩地台 .glb（自动贴底并将角色落到地台上）
  const handleDioramaBaseFile = useCallback(async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.glb') && !file.name.toLowerCase().endsWith('.gltf')) {
      setModelError('自定义微缩地台仅支持 .glb / .gltf 格式');
      return;
    }
    if (baseObjectUrlRef.current) {
      URL.revokeObjectURL(baseObjectUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    baseObjectUrlRef.current = url;
    setCustomBaseName(file.name);
    setModelError('');
    try {
      await dioramaHandleRef.current?.loadDioramaBase(url);
      setParams((prev) => ({ ...prev, dioramaPreset: 'custom_glb' }));
    } catch (err: any) {
      setModelError(`加载自定义地台失败：${err?.message || String(err)}`);
    }
  }, []);

  const updateParam = <K extends keyof FigureStudioParams>(
    key: K,
    value: FigureStudioParams[K]
  ) => {
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  // 上传/拖放本地 .glb 文件实时预览
  const handleGlbFile = useCallback((file: File) => {
    if (!file.name.toLowerCase().endsWith('.glb') && !file.name.toLowerCase().endsWith('.gltf')) {
      setModelError('请上传标准 .glb 或 .gltf 格式的 3D 模型文件');
      return;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    const nextUrl = URL.createObjectURL(file);
    objectUrlRef.current = nextUrl;
    setModelError('');
    setModelFileName(file.name);
    setModelUrl(nextUrl);
    if (stageMode !== 'figure') {
      setStageMode('figure');
    }
  }, [stageMode]);

  // 核心交互：2.5D 卡面 ↔ 3D 盲盒手办 像素溶解无缝接力切换
  const handleToggleStageMode = useCallback(async () => {
    if (isTransitioning) return;
    setIsTransitioning(true);

    try {
      if (stageMode === 'figure') {
        // 1. 3D 手办执行像素溶解消散 -> 卸载 Three.js WebGL -> 挂载 2.5D 卡面并反向像素汇聚出现
        if (dioramaHandleRef.current) {
          await dioramaHandleRef.current.playDissolveOut(400);
        }
        shouldFadeInCardRef.current = true;
        setStageMode('card');
      } else {
        // 2. 2.5D 卡面执行 WebGL 像素块溶解 -> 卸载卡片 WebGL -> 原地挂载 3D 地台 + 手办像素实体化
        if (cardHandleRef.current) {
          await cardHandleRef.current.animatePixelDissolve(0, 1, 460);
        }
        cardHandleRef.current = null;
        setStageMode('figure');
      }
    } finally {
      setIsTransitioning(false);
    }
  }, [isTransitioning, stageMode]);

  const handleCardReady = useCallback((handle: ExtendedTcgCardHandle) => {
    cardHandleRef.current = handle;
    if (shouldFadeInCardRef.current) {
      shouldFadeInCardRef.current = false;
      handle.setDissolveProgress(1);
      void handle.animatePixelDissolve(1, 0, 520);
    }
  }, []);

  const handleStepZoom = (delta: number) => {
    const next = Math.max(40, Math.min(180, zoomPercent + delta));
    setZoomPercent(next);
    dioramaHandleRef.current?.setZoomPercent(next);
  };

  const handleSnapshot = () => {
    if (stageMode !== 'figure' || !dioramaHandleRef.current) return;
    const dataUrl = dioramaHandleRef.current.captureSnapshot();
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `lifepack-3d-${modelFileName.replace(/\.glb$/i, '')}-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const displayModelTitle = modelFileName.replace(/\.(glb|gltf)$/i, '');

  return (
    <div className="flex-1 flex flex-col lg:flex-row bg-neutral-950 text-neutral-100 min-h-[calc(100vh-3.5rem)]">
      {/* ==================================================================== */}
      {/* 左侧栏：模型资产管理 + 体检报告 + 关联 2.5D 卡面选择 */}
      {/* ==================================================================== */}
      <aside className="w-full lg:w-76 xl:w-80 border-b lg:border-b-0 lg:border-r border-neutral-800 bg-neutral-950/90 p-4 flex flex-col gap-4 overflow-y-auto">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-cyan-300 tracking-wider uppercase">
            <Box className="w-4 h-4" />
            3D 场景与台面模板 · 3D STUDIO
          </div>
          <p className="text-[11px] text-neutral-400 mt-1 leading-relaxed">
            统一管理可复用的 3D 微缩台面（已内置实模 台面.glb）、三点影棚布光预设，以及高阶稀有卡的 3D 手办落底校验。
          </p>
        </div>

        {/* 等级 3D 判定提示 */}
        {activeCardObj && !activeCardNeeds3d && (
          <div className="rounded-xl border border-amber-500/35 bg-amber-950/30 p-3 text-[11px] text-amber-200 space-y-1.5">
            <div className="font-bold flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
              当前卡片（{activeCardObj.cardCode}）等级默认免 3D
            </div>
            <p className="text-[10.5px] text-amber-200/80 leading-relaxed">
              依据卡片模板等级规则，此卡无需 3D 展示，可直接进入完整展示验收；如需特例配置 3D，可选择下方 3D 模板并应用。
            </p>
          </div>
        )}

        {/* 可复用 3D 场景模板列表 */}
        {scene3dTemplates.length > 0 && (
          <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-200">
                可复用 3D 台面模板 ({scene3dTemplates.length})
              </span>
              <button
                type="button"
                disabled={savingScene3d || !selectedScene3d}
                onClick={() => void handleSaveCurrentScene3d()}
                className={`text-[10px] px-2 py-1 rounded-md font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                  savedScene3dOk
                    ? 'bg-emerald-500 text-neutral-950'
                    : 'bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/40'
                }`}
              >
                {savedScene3dOk ? <Check className="w-3 h-3" /> : <Save className="w-3 h-3" />}
                {savedScene3dOk ? '已存模板' : '保存参数'}
              </button>
            </div>
            <div className="space-y-1.5">
              {scene3dTemplates.map((tpl) => {
                const active = selectedScene3d?.id === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectScene3dTemplate(tpl)}
                    className={`w-full text-left p-2.5 rounded-lg border transition-all cursor-pointer ${
                      active
                        ? 'bg-cyan-500/15 border-cyan-400/60 text-cyan-100'
                        : 'bg-neutral-950/70 border-neutral-800 text-neutral-400 hover:border-neutral-700 hover:text-neutral-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-bold truncate">{tpl.name}</span>
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-neutral-900 text-cyan-300 shrink-0">
                        {tpl.templateCode}
                      </span>
                    </div>
                    {tpl.description && (
                      <div className="text-[10px] text-neutral-500 mt-0.5 line-clamp-1">
                        {tpl.description}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 模型文件上传 / 拖拽替换区 */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingFile(true);
          }}
          onDragLeave={() => setIsDraggingFile(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingFile(false);
            const file = e.dataTransfer.files?.[0];
            if (file) handleGlbFile(file);
          }}
          className={`rounded-xl border border-dashed p-3.5 transition-all ${
            isDraggingFile
              ? 'border-cyan-400 bg-cyan-950/30'
              : 'border-neutral-700/80 bg-neutral-900/60 hover:border-neutral-600'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold text-neutral-200 truncate">
              当前模型：{modelFileName}
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-500/30 font-mono">
              GLB
            </span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".glb,.gltf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleGlbFile(f);
              e.target.value = '';
            }}
          />

          <div className="flex items-center gap-2">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 py-2 px-3 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-100 text-xs font-semibold flex items-center justify-center gap-1.5 border border-neutral-700 transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-cyan-400" />
              上传 / 替换 .glb
            </button>
            {modelUrl !== '/models/blueberry.glb' && (
              <button
                onClick={() => {
                  setModelFileName('蓝莓.glb');
                  setModelUrl('/models/blueberry.glb');
                }}
                className="py-2 px-2.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-neutral-200 text-xs border border-neutral-800 cursor-pointer"
                title="切回内置蓝莓.glb"
              >
                默认
              </button>
            )}
          </div>
          <p className="text-[10px] text-neutral-500 mt-2">
            支持直接拖入混元 3D 导出的 .glb（带纹理或白模均可自动识别）
          </p>
        </div>

        {/* 模型体检与落底校准数据 */}
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              自动落底与网格体检
            </span>
            {modelLoading && (
              <RefreshCw className="w-3.5 h-3.5 text-cyan-400 animate-spin" />
            )}
          </div>

          {modelStats ? (
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-lg bg-neutral-950/80 border border-neutral-800/80 p-2">
                <div className="text-neutral-500 text-[10px]">三角面数</div>
                <div className="font-mono font-bold text-neutral-100 mt-0.5">
                  {modelStats.triangleCount.toLocaleString()}
                </div>
              </div>
              <div className="rounded-lg bg-neutral-950/80 border border-neutral-800/80 p-2">
                <div className="text-neutral-500 text-[10px]">顶点总数</div>
                <div className="font-mono font-bold text-neutral-100 mt-0.5">
                  {modelStats.vertexCount.toLocaleString()}
                </div>
              </div>
              <div className="rounded-lg bg-neutral-950/80 border border-neutral-800/80 p-2">
                <div className="text-neutral-500 text-[10px]">归一化缩放</div>
                <div className="font-mono font-bold text-cyan-300 mt-0.5">
                  ×{modelStats.normalizedScale}
                </div>
              </div>
              <div className="rounded-lg bg-neutral-950/80 border border-neutral-800/80 p-2">
                <div className="text-neutral-500 text-[10px]">落底贴合 Y</div>
                <div className="font-mono font-bold text-emerald-300 mt-0.5">
                  {modelStats.groundShiftY.toFixed(2)}u
                </div>
              </div>
            </div>
          ) : (
            <div className="text-[11px] text-neutral-500">正在解析几何包围盒...</div>
          )}

          {modelStats && (
            <div className="space-y-1.5 pt-1 border-t border-neutral-800/80 text-[11px]">
              <div className="flex items-center justify-between text-neutral-400">
                <span>平滑法线状态</span>
                <span className="text-emerald-400 font-medium">
                  {modelStats.computedNormals ? '已自动补全平滑法线' : '原生法线完整'}
                </span>
              </div>
              <div className="flex items-center justify-between text-neutral-400">
                <span>PBR 贴图状态</span>
                <span
                  className={
                    modelStats.hasEmbeddedTextures
                      ? 'text-emerald-400 font-medium'
                      : 'text-amber-300 font-medium'
                  }
                >
                  {modelStats.hasEmbeddedTextures ? '含原贴图材质' : '素模（已套潮玩搪胶）'}
                </span>
              </div>
              {!modelStats.hasEmbeddedTextures && (
                <div className="rounded-lg bg-amber-950/35 border border-amber-500/25 p-2 text-[10.5px] text-amber-200/90 leading-relaxed flex gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    当前 <b>{modelStats.fileName}</b> 为无贴图白模，已自动启用高定哑光搪胶材质并在右侧可切换配色；在混元完成「纹理绘制」后拖入新 .glb 即可自动显示完整彩绘贴图。
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 关联 2.5D 卡片选择器 */}
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-3.5 space-y-2">
          <label className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-cyan-400" />
            像素溶解配对 2.5D 卡面
          </label>
          <select
            value={selectedCardId}
            onChange={(e) => {
              setSelectedCardId(e.target.value);
              if (e.target.value !== 'sample') {
                onSelectActiveCard?.(e.target.value);
              }
            }}
            className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-2.5 py-2 text-xs text-neutral-200 focus:outline-none focus:border-cyan-500"
          >
            <option value="sample">内置示例 · 蓝莓手办 VOL.01</option>
            {cards.map((c) => (
              <option key={c.id} value={c.id}>
                {c.cardCode} · {c.title}
              </option>
            ))}
          </select>
          <p className="text-[10px] text-neutral-500">
            自动联动三层 2.5D 卡面与原卡背景氛围，保持严格单 WebGL 上下文接力。
          </p>
        </div>

        {(onApplyScene3dToCard || onProceedNext) && (
          <button
            type="button"
            onClick={() => {
              if (onApplyScene3dToCard && selectedScene3d) {
                void onApplyScene3dToCard(selectedScene3d.id);
              } else {
                onProceedNext?.();
              }
            }}
            className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-cyan-500/20 transition-all cursor-pointer"
          >
            <span>
              {activeCardObj && onApplyScene3dToCard
                ? `套用此 3D 模板至 ${activeCardObj.cardCode} · 进入完整展示`
                : '完成 3D 模板配置 · 进入完整展示'}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </aside>

      {/* ==================================================================== */}
      {/* 中央主舞台：3D 手办盲盒展台 ↔ 2.5D 全息闪卡（像素溶解无缝切换） */}
      {/* ==================================================================== */}
      <section className="flex-1 relative flex flex-col items-center justify-center min-h-[580px] overflow-hidden bg-[#080d1a]">
        {/* 顶部盲盒展柜标题浮层（致敬 盒子.mp4 顶部标尺） */}
        <div className="absolute top-5 left-0 right-0 z-20 flex flex-col items-center pointer-events-none select-none px-4 text-center">
          <div className="text-[10px] tracking-[0.28em] uppercase text-cyan-200/75 font-mono">
            FIGURE BOX · 手办盲盒 · VOL.01
          </div>
          <div className="text-xl sm:text-2xl font-extrabold tracking-tight text-white mt-0.5 drop-shadow">
            {displayModelTitle}
          </div>
          <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-cyan-200/90 bg-neutral-950/55 border border-cyan-400/25 px-2.5 py-0.5 rounded-full backdrop-blur-md">
            <Sparkles className="w-3 h-3 text-cyan-300" />
            {stageMode === 'figure'
              ? '3D 手办盲盒模式 · 左键拖拽 360° 旋转 / 滚轮缩放'
              : '2.5D 全息闪卡模式 · 晃动鼠标体验彩虹光效与视差'}
          </div>
        </div>

        {/* 舞台视图容器 */}
        {stageMode === 'figure' ? (
          <div className="w-full h-full flex-1 relative min-h-[580px]">
            <div ref={dioramaHostRef} className="w-full h-full min-h-[580px] cursor-grab active:cursor-grabbing" />

            {modelLoading && (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-neutral-950/55 backdrop-blur-sm">
                <div className="flex flex-col items-center gap-2.5 text-cyan-200">
                  <RefreshCw className="w-7 h-7 animate-spin text-cyan-400" />
                  <span className="text-xs tracking-wider font-mono">
                    正在加载 {modelFileName} 并执行自动落底校准...
                  </span>
                </div>
              </div>
            )}

            {modelError && (
              <div className="absolute inset-x-0 top-24 z-30 flex justify-center px-4">
                <div className="bg-red-950/85 border border-red-600/50 text-red-200 text-xs px-4 py-2.5 rounded-xl max-w-md shadow-xl">
                  {modelError}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="w-full h-full flex-1 flex items-center justify-center py-20 px-6 relative bg-[radial-gradient(ellipse_at_center,_rgba(29,76,156,0.35)_0%,_rgba(8,13,26,1)_72%)]">
            {cardAssets ? (
              <div className="w-full max-w-[360px]">
                <TcgHoloCard
                  assets={cardAssets}
                  initialParameters={cardHoloParams}
                  onCardReady={handleCardReady}
                />
              </div>
            ) : (
              <div className="text-xs text-neutral-400 flex items-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-cyan-400" />
                正在准备 2.5D 全息卡面...
              </div>
            )}
          </div>
        )}

        {/* 底部悬浮控制胶囊条（致敬 盒子.mp4 底部交互栏） */}
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-2xl bg-neutral-950/75 border border-white/15 backdrop-blur-xl shadow-2xl max-w-[95%]">
          {stageMode === 'figure' && (
            <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-xl px-1.5 py-1">
              <button
                onClick={() => handleStepZoom(-15)}
                className="w-7 h-7 rounded-lg hover:bg-white/10 flex items-center justify-center text-neutral-200 transition-colors cursor-pointer"
                title="缩小"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-12 text-center font-mono text-xs font-bold text-neutral-100 tabular-nums">
                {zoomPercent}%
              </span>
              <button
                onClick={() => handleStepZoom(15)}
                className="w-7 h-7 rounded-lg hover:bg-white/10 flex items-center justify-center text-neutral-200 transition-colors cursor-pointer"
                title="放大"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* 核心按钮：像素溶解切换 2.5D 卡面 ↔ 3D 手办 */}
          <button
            onClick={() => void handleToggleStageMode()}
            disabled={isTransitioning || (stageMode === 'figure' && modelLoading)}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-400 hover:from-cyan-300 hover:to-indigo-300 disabled:opacity-50 text-neutral-950 font-extrabold text-xs flex items-center gap-1.5 shadow-lg shadow-cyan-500/25 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5" />
            {isTransitioning
              ? '像素溶解过渡中...'
              : stageMode === 'figure'
              ? '切换 2.5D 卡片'
              : '召唤 3D 手办'}
          </button>

          {stageMode === 'figure' && (
            <>
              <button
                onClick={() => void dioramaHandleRef.current?.playMaterializeEntrance()}
                className="px-3 py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/12 text-neutral-100 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="重播像素实体化入场动画"
              >
                <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                重播入场
              </button>

              <button
                onClick={() => {
                  dioramaHandleRef.current?.resetCamera();
                  setZoomPercent(60);
                }}
                className="p-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/12 text-neutral-200 transition-colors cursor-pointer"
                title="复位视角"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={handleSnapshot}
                className="px-3 py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/12 text-neutral-100 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="保存当前 3D 展示截图"
              >
                <Camera className="w-3.5 h-3.5 text-amber-300" />
                拍照
              </button>
            </>
          )}
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 右侧栏：盲盒微缩地台 / 流动背景 / 三点影棚布光 / 材质实时调试 */}
      {/* ==================================================================== */}
      <aside className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-neutral-800 bg-neutral-950/90 p-4 flex flex-col gap-4 overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-100">
            <Sliders className="w-4 h-4 text-cyan-400" />
            影棚实时调光与地台
          </div>
          <button
            onClick={() => setParams({ ...DEFAULT_FIGURE_STUDIO_PARAMS })}
            className="text-[11px] text-neutral-400 hover:text-cyan-300 transition-colors cursor-pointer"
          >
            重置默认
          </button>
        </div>

        {/* 1. 盲盒微缩地台预设 + 自定义 AI 微缩地台导入 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-semibold text-neutral-300">盲盒微缩地台</div>
            <input
              ref={baseFileInputRef}
              type="file"
              accept=".glb,.gltf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleDioramaBaseFile(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => baseFileInputRef.current?.click()}
              className="text-[10px] px-2 py-0.5 rounded bg-cyan-950/90 hover:bg-cyan-900 text-cyan-300 border border-cyan-500/40 font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Upload className="w-3 h-3" />
              导入 AI 地台 .glb
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'custom_glb', label: '实模台面 (台面.glb)' },
                { id: 'blueberry_terrace', label: '蓝莓圆台' },
                { id: 'acrylic_holo', label: '亚克力星珠台' },
                { id: 'voxel_ruins', label: '体素石阶台' },
              ] as { id: DioramaPreset; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  if (item.id === 'custom_glb') {
                    setParams((prev) => ({
                      ...prev,
                      dioramaPreset: 'custom_glb',
                      dioramaBaseUrl: prev.dioramaBaseUrl || DEFAULT_DIORAMA_BASE_URL,
                    }));
                    setCustomBaseName((prev) => prev || '台面.glb (冬夜书桌)');
                  } else {
                    updateParam('dioramaPreset', item.id);
                  }
                }}
                className={`py-2 px-2 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                  params.dioramaPreset === item.id
                    ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                    : 'bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          {params.dioramaPreset === 'custom_glb' && customBaseName && (
            <div className="text-[10px] text-emerald-300 bg-emerald-950/40 border border-emerald-500/30 rounded-lg px-2.5 py-1.5 truncate">
              当前实模地台：{customBaseName}（已启用中心射线自动落底）
            </div>
          )}
        </div>

        {/* 2. 背景氛围（支持原卡氛围背景无缝融合） */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold text-neutral-300">背景氛围 Shader</div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'card_atmosphere', label: '原卡冬夜氛围' },
                { id: 'vortex_blue', label: '深蓝漩涡' },
                { id: 'nebula_violet', label: '暗夜紫雾' },
                { id: 'studio_clean', label: '极简影棚' },
              ] as { id: BackdropPreset; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => updateParam('backdropPreset', item.id)}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                  params.backdropPreset === item.id
                    ? 'bg-indigo-500/20 border-indigo-400/60 text-indigo-200'
                    : 'bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* 3. 三点影棚布光 */}
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-3 space-y-3">
          <div className="text-[11px] font-semibold text-neutral-200 flex items-center gap-1.5">
            <Sun className="w-3.5 h-3.5 text-amber-300" />
            三点影棚布光（Key / Rim / Fill）
          </div>

          <label className="block space-y-1">
            <div className="flex justify-between text-[11px] text-neutral-400">
              <span>主柔光 Key Light</span>
              <span className="font-mono text-neutral-200">{params.keyIntensity.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.4}
              max={4.5}
              step={0.05}
              value={params.keyIntensity}
              onChange={(e) => updateParam('keyIntensity', parseFloat(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex justify-between text-[11px] text-neutral-400">
              <span>冷色轮廓逆光 Rim Light</span>
              <span className="font-mono text-cyan-300">{params.rimIntensity.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={9}
              step={0.2}
              value={params.rimIntensity}
              onChange={(e) => updateParam('rimIntensity', parseFloat(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </label>

          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-neutral-400 mr-1">逆光色</span>
            {RIM_COLOR_SWATCHES.map((sw) => (
              <button
                key={sw.hex}
                onClick={() => updateParam('rimColor', sw.hex)}
                title={sw.label}
                className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                  params.rimColor.toLowerCase() === sw.hex.toLowerCase()
                    ? 'scale-115 border-white ring-2 ring-cyan-400/50'
                    : 'border-white/25 hover:scale-105'
                }`}
                style={{ backgroundColor: sw.hex }}
              />
            ))}
          </div>

          <label className="block space-y-1">
            <div className="flex justify-between text-[11px] text-neutral-400">
              <span>柔光补光 Fill Light</span>
              <span className="font-mono text-neutral-200">{params.fillIntensity.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={2.0}
              step={0.05}
              value={params.fillIntensity}
              onChange={(e) => updateParam('fillIntensity', parseFloat(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex justify-between text-[11px] text-neutral-400">
              <span>柔光棚环境反射 PMREM</span>
              <span className="font-mono text-neutral-200">{params.envIntensity.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={2.0}
              step={0.05}
              value={params.envIntensity}
              onChange={(e) => updateParam('envIntensity', parseFloat(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </label>
        </div>

        {/* 4. 材质与自动落底控制 */}
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-3 space-y-3">
          <div className="text-[11px] font-semibold text-neutral-200">
            潮玩材质 & 落底微调
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'auto', label: '智能自动' },
                { id: 'blueberry_vinyl', label: '雾蓝莓搪胶' },
                { id: 'porcelain_white', label: '暖白瓷素模' },
                { id: 'peach_clay', label: '柔桃粉软胶' },
                { id: 'wireframe', label: '拓扑线框' },
              ] as { id: ClayMaterialPreset; label: string }[]
            ).map((m) => (
              <button
                key={m.id}
                onClick={() => updateParam('clayPreset', m.id)}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-medium border transition-all cursor-pointer ${
                  params.clayPreset === m.id
                    ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                    : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <label className="block space-y-1">
            <div className="flex justify-between text-[11px] text-neutral-400">
              <span>哑光搪胶粗糙度 Roughness</span>
              <span className="font-mono text-neutral-200">{params.matteRoughness.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.2}
              max={0.95}
              step={0.02}
              value={params.matteRoughness}
              onChange={(e) => updateParam('matteRoughness', parseFloat(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex justify-between text-[11px] text-neutral-400">
              <span>垂直落底偏移 Y Offset</span>
              <span className="font-mono text-neutral-200">{params.yOffset.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={-0.3}
              max={0.4}
              step={0.01}
              value={params.yOffset}
              onChange={(e) => updateParam('yOffset', parseFloat(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </label>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <label className="flex items-center justify-between text-[11px] text-neutral-300 bg-neutral-950/70 border border-neutral-800 rounded-lg px-2.5 py-1.5 cursor-pointer">
              <span>自动落底</span>
              <input
                type="checkbox"
                checked={params.autoGround}
                onChange={(e) => updateParam('autoGround', e.target.checked)}
                className="accent-cyan-400"
              />
            </label>
            <label className="flex items-center justify-between text-[11px] text-neutral-300 bg-neutral-950/70 border border-neutral-800 rounded-lg px-2.5 py-1.5 cursor-pointer">
              <span>自动缓转</span>
              <input
                type="checkbox"
                checked={params.autoRotate}
                onChange={(e) => updateParam('autoRotate', e.target.checked)}
                className="accent-cyan-400"
              />
            </label>
            <label className="col-span-2 flex items-center justify-between text-[11px] text-neutral-300 bg-neutral-950/70 border border-neutral-800 rounded-lg px-2.5 py-1.5 cursor-pointer">
              <span>轻柔悬浮呼吸感</span>
              <input
                type="checkbox"
                checked={params.idleFloat}
                onChange={(e) => updateParam('idleFloat', e.target.checked)}
                className="accent-cyan-400"
              />
            </label>
          </div>
        </div>
      </aside>
    </div>
  );
};
