import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Save,
  Check,
  Eye,
  Maximize2,
  Minimize2,
  Sparkles,
  Layers,
  FileText,
  RefreshCw,
  Crosshair,
  Shield,
  Download,
  AlertCircle,
  Palette,
  Image as ImageIcon,
  Trash2,
  Box,
  Package,
  Upload,
  Play,
} from 'lucide-react';
import { TcgHoloCard } from '../TcgHoloCard';
import { FigureDioramaViewport } from '../FigureDioramaViewport';
import type { ExtendedTcgCardHandle } from '../../core/tcgHoloRenderer';
import { CardAttributesPanel } from '../CardAttributesPanel';
import { ExportModal } from '../ExportModal';
import { StaticCompositeModal } from '../StaticCompositeModal';
import { api } from '../../services/api';
import { generateSampleCardBundleAsync } from '../../utils/sampleAssets';
import { renderLifeSealUiLayer } from '../../utils/lifeSealUiRenderer';
import { createEmptyTransparentDataUrl } from '../../utils/imageUtils';
import {
  doesCardRequire3d,
  resolveCardScene3d,
  resolveFigureStudioParams,
} from '../../core/cardPipelineRules';
import {
  DEFAULT_LIFE_SEAL_META,
  DEFAULT_TCG_PARAMETERS,
} from '../../core/parameters';
import type {
  CardRarityTier,
  LifeSealCardMeta,
  TcgCardAssets,
  TcgHoloParameters,
} from '../../core/types';
import type {
  CardDefinition,
  CardTemplate,
  ContentCategory,
  ContentSeries,
  DigitalPackDefinition,
  ProductionStatus,
  Scene3DTemplate,
  TagLibraryItem,
} from '../../core/lifepackTypes';

type StudioTab = 'attributes' | 'task' | 'layers' | 'model';

interface CardStudioViewProps {
  cardId?: string | null;
  packs?: DigitalPackDefinition[];
  scene3dTemplates?: Scene3DTemplate[];
  suspendPreview?: boolean;
  onBack: () => void;
  onSaved?: (savedCard: CardDefinition) => void;
  onOpenShowcase?: (savedCard: CardDefinition) => void;
}

export const CardStudioView: React.FC<CardStudioViewProps> = ({
  cardId,
  packs = [],
  scene3dTemplates = [],
  suspendPreview = false,
  onBack,
  onSaved,
  onOpenShowcase,
}) => {
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [immersive, setImmersive] = useState<boolean>(false);

  // 基础元数据与模板字典
  const [seriesList, setSeriesList] = useState<ContentSeries[]>([]);
  const [categories, setCategories] = useState<ContentCategory[]>([]);
  const [templates, setTemplates] = useState<CardTemplate[]>([]);
  const [tagLibrary, setTagLibrary] = useState<TagLibraryItem[]>([]);

  // 当前卡片主档案定义
  const [cardDef, setCardDef] = useState<CardDefinition | null>(null);

  // 空透明占位图
  const [emptyOverlayUrl] = useState(() => createEmptyTransparentDataUrl(64, 64));

  // 1. 核心三层图层状态 (背景 L0 + 中景悬浮 L1 人物下一层级 + 透明主体 L2)
  // isPlaceholder 标记用于防止把示例图误写入 db.json
  const [layers, setLayers] = useState<{
    background: { file: File | null; dataUrl: string; size: [number, number]; isPlaceholder?: boolean };
    midground: { file: File | null; dataUrl: string; size: [number, number]; hasAlpha?: boolean };
    subject: { file: File | null; dataUrl: string; size: [number, number]; hasAlpha?: boolean; isPlaceholder?: boolean };
    back: { file: File | null; dataUrl: string; size: [number, number] };
    structure: { dataUrl: string };
  }>({
    background: { file: null, dataUrl: '', size: [1200, 1600], isPlaceholder: true },
    midground: { file: null, dataUrl: '', size: [1200, 1600], hasAlpha: true },
    subject: { file: null, dataUrl: '', size: [1200, 1600], hasAlpha: true, isPlaceholder: true },
    back: { file: null, dataUrl: '/back.png', size: [1200, 1600] },
    structure: { dataUrl: '' },
  });

  // 左侧主舞台模式（2.5D 闪卡 / 3D 模型预览，严格单 WebGL 上下文互斥）
  const [previewStageMode, setPreviewStageMode] = useState<'card' | 'model3d'>('card');
  const [uploadingModelKind, setUploadingModelKind] = useState<'model' | 'diorama' | null>(null);

  // 2. 卡片排版与文案属性
  const [lifeSealMeta, setLifeSealMeta] = useState<LifeSealCardMeta>(DEFAULT_LIFE_SEAL_META);
  const [composedUiUrl, setComposedUiUrl] = useState<string>('');

  // 3. WebGL 光学状态 (完全继承自选中的卡片模板)
  const [tcgParameters, setTcgParameters] = useState<TcgHoloParameters>(DEFAULT_TCG_PARAMETERS);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [tcgCardHandle, setTcgCardHandle] = useState<ExtendedTcgCardHandle | null>(null);

  // 4. Tab 与弹窗状态
  const [activeTab, setActiveTab] = useState<StudioTab>('attributes');
  const [isExportOpen, setIsExportOpen] = useState<boolean>(false);
  const [isStaticCompositeOpen, setIsStaticCompositeOpen] = useState<boolean>(false);

  // 载入字典数据与卡片
  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      try {
        setLoading(true);
        const [metaData, tplList, tagsData] = await Promise.all([
          api.getMeta(),
          api.getTemplates(),
          api.getTags(),
        ]);

        if (cancelled) return;
        setSeriesList(metaData.series);
        setCategories(metaData.categories);
        setTemplates(tplList);
        setTagLibrary(tagsData);

        if (cardId) {
          // 编辑现有卡片
          const existing = await api.getCard(cardId);
          if (cancelled) return;
          setCardDef(existing);

          // 恢复其绑定的模板模组与光学参数
          const boundTpl = tplList.find((t) => t.id === existing.frameTemplateId) || tplList[0];
          if (boundTpl) {
            const savedSealed = existing.visual?.renderConfig?.tcgParameters?.isSealed;
            const metaSealed = existing.visual?.renderConfig?.lifeSealMeta?.sectorState === 'sealed';
            const initialParams: TcgHoloParameters = {
              ...(boundTpl.renderParameters || DEFAULT_TCG_PARAMETERS),
              rimColor: boundTpl.rimColor,
              structureLightMode: boundTpl.structureLightMode,
              opticalMask: boundTpl.opticalMask,
              isSealed: savedSealed !== undefined ? savedSealed : metaSealed,
            };
            setTcgParameters(initialParams);
          }

          if (existing.visual?.renderConfig?.lifeSealMeta) {
            setLifeSealMeta(existing.visual.renderConfig.lifeSealMeta);
          }

          const [sample, assetList] = await Promise.all([
            generateSampleCardBundleAsync(),
            api.getAssets().catch(() => []),
          ]);
          if (cancelled) return;

          const resolveAssetUrl = (assetIdOrUrl: string | null | undefined, fallback: string) => {
            if (!assetIdOrUrl) return fallback;
            if (assetIdOrUrl.startsWith('data:') || assetIdOrUrl.startsWith('/') || assetIdOrUrl.startsWith('http')) {
              return assetIdOrUrl;
            }
            const found = assetList.find((a) => a.id === assetIdOrUrl);
            return found?.url || fallback;
          };

          const resolvedBg = resolveAssetUrl(existing.visual?.backgroundAssetId, sample.backgroundUrl);
          const resolvedMid = resolveAssetUrl(
            existing.visual?.midgroundAssetId || existing.visual?.foregroundAccentAssetId,
            ''
          );
          const resolvedSub = resolveAssetUrl(existing.visual?.subjectAssetId, sample.subjectUrl);
          const resolvedStruct = resolveAssetUrl(
            existing.visual?.foregroundOccluderAssetId,
            existing.visual?.subjectAssetId ? '' : sample.structureUrl
          );

          const hasRealBg = Boolean(existing.visual?.backgroundAssetId);
          const hasRealSub = Boolean(existing.visual?.subjectAssetId);
          const cw = existing.visual?.canvasWidth || 1200;
          const ch = existing.visual?.canvasHeight || 1600;
          setLayers({
            background: { file: null, dataUrl: resolvedBg, size: [cw, ch], isPlaceholder: !hasRealBg },
            midground: { file: null, dataUrl: resolvedMid, size: [cw, ch], hasAlpha: true },
            subject: { file: null, dataUrl: resolvedSub, size: [cw, ch], hasAlpha: true, isPlaceholder: !hasRealSub },
            back: { file: null, dataUrl: sample.backUrl, size: sample.size },
            structure: { dataUrl: resolvedStruct },
          });
          setComposedUiUrl(sample.uiUrl);
        } else {
          // 新建卡片：默认绑定第一个模组 (通常为稀有或普通)
          const defaultTpl = tplList[0];
          const sample = await generateSampleCardBundleAsync();
          if (cancelled) return;
          setLayers({
            background: { file: null, dataUrl: sample.backgroundUrl, size: sample.size, isPlaceholder: true },
            midground: { file: null, dataUrl: '', size: sample.size, hasAlpha: true },
            subject: { file: null, dataUrl: sample.subjectUrl, size: sample.size, hasAlpha: true, isPlaceholder: true },
            back: { file: null, dataUrl: sample.backUrl, size: sample.size },
            structure: { dataUrl: sample.structureUrl },
          });

          const initialParams: TcgHoloParameters = defaultTpl
            ? {
                ...(defaultTpl.renderParameters || DEFAULT_TCG_PARAMETERS),
                rimColor: defaultTpl.rimColor,
                structureLightMode: defaultTpl.structureLightMode,
                opticalMask: defaultTpl.opticalMask,
              }
            : DEFAULT_TCG_PARAMETERS;

          setTcgParameters(initialParams);
          setLifeSealMeta(DEFAULT_LIFE_SEAL_META);
          setComposedUiUrl(sample.uiUrl);

          const newCode = `LP-${String(Math.floor(Math.random() * 9000) + 1000)}`;
          const initialCard: CardDefinition = {
            schemaVersion: '1.0.0',
            id: `card-${Date.now()}`,
            cardCode: newCode,
            internalName: '新制作卡片',
            title: '未命名奇遇卡',
            subtitle: 'NEW ADVENTURE',
            description: '卡片制作台初始草稿',
            locale: 'zh-CN',
            seriesId: metaData.series[0]?.id || null,
            primaryCategoryId: metaData.categories[0]?.id || null,
            tags: ['新奇尝试', '探索'],
            characterIds: [metaData.characters[0]?.id || 'char-default'],
            frameTemplateId: defaultTpl?.id || null,
            status: 'DRAFT',
            version: 1,
            task: {
              title: '开启一段意料之外的生活探索。',
              description: '放下既定安排，向未知迈出一小步。',
              steps: ['走出舒适区', '记录一个特殊瞬间'],
              completionCriteria: '完成上述动作即算兑现。',
              estimatedMinutes: 20,
              difficulty: 'LIGHT',
              locationType: 'OUTDOOR',
              budgetLevel: 'FREE',
              socialIntensity: 'LIGHT',
              completionTitle: '奇遇封印已成功解除！',
              completionMessage: '愿这段记忆成为你生活中的独特闪光。',
              blessingTexts: ['探索未知，步履不停。'],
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
              frameAssetSnapshotId: defaultTpl?.id || null,
              stylePresetId: 'style-holo-collectible',
              compositePreviewAssetId: null,
              thumbnailAssetId: null,
              cardBackTemplateId: null,
              renderConfig: {
                tcgParameters: initialParams,
                lifeSealMeta: DEFAULT_LIFE_SEAL_META,
                rimColor: initialParams.rimColor,
              },
            },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          setCardDef(initialCard);
        }
      } catch (err: any) {
        console.error('加载卡片失败:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadData();
    return () => {
      cancelled = true;
    };
  }, [cardId]);

  // 当属性或流光颜色变化时，动态重绘 UI 图层
  const cardSize: [number, number] =
    layers.background.size || layers.subject.size || [1080, 1440];

  useEffect(() => {
    let cancelled = false;
    const boundTpl = templates.find((t) => t.id === cardDef?.frameTemplateId);
    renderLifeSealUiLayer(
      lifeSealMeta,
      tcgParameters.rimColor,
      cardSize,
      undefined,
      {
        outerBorder: boundTpl?.outerBorder,
        innerBorder: boundTpl?.innerBorder,
      }
    ).then((url) => {
      if (!cancelled) {
        setComposedUiUrl(url);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    lifeSealMeta,
    tcgParameters.rimColor,
    cardDef?.frameTemplateId,
    templates,
    cardSize[0],
    cardSize[1],
  ]);

  // 快捷键 Esc
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && immersive) {
        setImmersive(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [immersive]);

  // 核心优化 1：切换卡片模组 / 等级体系，联动全套光效、边框与默认卡包/3D模板
  const handleSelectTemplate = (templateId: string) => {
    if (!cardDef) return;
    const found = templates.find((t) => t.id === templateId);
    const autoNeeds3d = found
      ? typeof found.requires3dModel === 'boolean'
        ? found.requires3dModel
        : found.rarityTier === 'rare' || found.rarityTier === 'epic' || found.rarityTier === 'legendary'
      : false;

    setCardDef({
      ...cardDef,
      frameTemplateId: templateId || null,
      packTemplateId: cardDef.packTemplateId || found?.defaultPackTemplateId || packs[0]?.id || null,
      scene3dTemplateId: autoNeeds3d
        ? cardDef.scene3dTemplateId || found?.defaultScene3dTemplateId || scene3dTemplates[0]?.id || null
        : null,
    });

    if (found) {
      const nextParams: TcgHoloParameters = {
        ...(found.renderParameters || DEFAULT_TCG_PARAMETERS),
        rimColor: found.rimColor,
        structureLightMode: found.structureLightMode,
        opticalMask: found.opticalMask,
      };
      setTcgParameters(nextParams);
      tcgCardHandle?.setParameters(nextParams);

      setLifeSealMeta((prev) => ({
        ...prev,
        tier: (found.rarityTier as CardRarityTier) || 'common',
        rarityText: found.rarityBadge || found.name,
      }));
    }
  };

  const handleLifeSealMetaChange = (nextMeta: LifeSealCardMeta) => {
    setLifeSealMeta(nextMeta);
    if (nextMeta.sectorState === 'sealed' && !tcgParameters.isSealed) {
      const nextParams: Partial<TcgHoloParameters> = {
        isSealed: true,
        frostedBlur: 0.65,
      };
      setTcgParameters((prev) => ({ ...prev, ...nextParams }));
      tcgCardHandle?.setParameters(nextParams);
    } else if (nextMeta.sectorState === 'redeemed' && tcgParameters.isSealed) {
      const nextParams: Partial<TcgHoloParameters> = {
        isSealed: false,
        frostedBlur: 0.0,
        depth: tcgParameters.depth === 0 ? 0.85 : tcgParameters.depth,
      };
      setTcgParameters((prev) => ({ ...prev, ...nextParams }));
      tcgCardHandle?.setParameters(nextParams);
    }

    if (cardDef) {
      setCardDef((prev) =>
        prev
          ? {
              ...prev,
              title: nextMeta.taskHeader || prev.title,
              subtitle: nextMeta.taskMainText || prev.subtitle,
            }
          : null
      );
    }
  };

  // 保存卡片定义
  const handleSaveCard = async (proceedAfterSave = false) => {
    if (!cardDef) return;

    try {
      setSaving(true);
      setSaveSuccess(false);

      // 上传新选择的真实图片文件，严禁把示例占位图误写入 db.json
      let savedBgUrl = layers.background.isPlaceholder
        ? cardDef.visual?.backgroundAssetId || null
        : layers.background.dataUrl || cardDef.visual?.backgroundAssetId || null;
      if (layers.background.file) {
        const up = await api.uploadAssetFile(
          layers.background.file,
          'BACKGROUND',
          `${cardDef.cardCode}_background.png`
        );
        savedBgUrl = up.url;
      }

      let savedMidUrl = layers.midground.dataUrl || null;
      if (layers.midground.file) {
        const up = await api.uploadAssetFile(
          layers.midground.file,
          'FOREGROUND_ACCENT',
          `${cardDef.cardCode}_midground.png`
        );
        savedMidUrl = up.url;
      }

      let savedSubUrl = layers.subject.isPlaceholder
        ? cardDef.visual?.subjectAssetId || null
        : layers.subject.dataUrl || cardDef.visual?.subjectAssetId || null;
      if (layers.subject.file) {
        const up = await api.uploadAssetFile(
          layers.subject.file,
          'SUBJECT',
          `${cardDef.cardCode}_subject.png`
        );
        savedSubUrl = up.url;
      }

      // 仅当存在真实主图与背景图时才截取缩略图并落盘（避免将示例占位图存成封面）
      let savedThumbUrl = cardDef.visual?.thumbnailAssetId || null;
      if (!layers.background.isPlaceholder && !layers.subject.isPlaceholder && tcgCardHandle) {
        try {
          const blob = await tcgCardHandle.exportPng();
          const dataUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result as string);
            reader.readAsDataURL(blob);
          });
          const uploadedThumb = await api.uploadAssetDataUrl(
            dataUrl,
            `${cardDef.cardCode}_preview.png`,
            'PREVIEW'
          );
          savedThumbUrl = uploadedThumb.url;
        } catch (e) {
          console.warn('截取缩略图失败:', e);
        }
      }

      const updatedPayload: CardDefinition = {
        ...cardDef,
        title: lifeSealMeta.taskHeader || cardDef.title,
        subtitle: lifeSealMeta.taskMainText || cardDef.subtitle,
        task: {
          ...cardDef.task,
          title: lifeSealMeta.taskMainText || cardDef.task.title,
          description: lifeSealMeta.taskSubText || cardDef.task.description,
        },
        visual: {
          ...cardDef.visual,
          canvasWidth: cardSize[0],
          canvasHeight: cardSize[1],
          backgroundAssetId: savedBgUrl,
          midgroundAssetId: savedMidUrl,
          foregroundAccentAssetId: savedMidUrl,
          subjectAssetId: savedSubUrl,
          renderConfig: {
            tcgParameters,
            lifeSealMeta,
            rimColor: tcgParameters.rimColor,
          },
          thumbnailAssetId: savedThumbUrl,
        },
        updatedAt: new Date().toISOString(),
      };

      let result: CardDefinition;
      if (cardId) {
        result = await api.updateCard(cardId, updatedPayload);
      } else {
        result = await api.createCard(updatedPayload);
      }

      // 同步所选卡包模板的 linkedCardIds 关联
      if (result.packTemplateId) {
        const targetPack = packs.find((p) => p.id === result.packTemplateId);
        if (targetPack && !targetPack.linkedCardIds.includes(result.id)) {
          await api.updatePack(targetPack.id, {
            ...targetPack,
            linkedCardIds: [result.id, ...targetPack.linkedCardIds],
            updatedAt: new Date().toISOString(),
          }).catch(() => {});
        }
      }

      setCardDef(result);
      setLayers((prev) => ({
        ...prev,
        background: { ...prev.background, file: null, ...(savedBgUrl ? { dataUrl: savedBgUrl, isPlaceholder: false } : {}) },
        midground: { ...prev.midground, file: null, ...(savedMidUrl ? { dataUrl: savedMidUrl } : {}) },
        subject: { ...prev.subject, file: null, ...(savedSubUrl ? { dataUrl: savedSubUrl, isPlaceholder: false } : {}) },
      }));
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
      onSaved?.(result);
      if (proceedAfterSave) {
        onOpenShowcase?.(result);
      }
    } catch (err: any) {
      alert(`保存失败: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  // 单独处理主体上传与背景上传
  const handleSubjectUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      const img = new Image();
      img.onload = () => {
        setLayers((prev) => ({
          ...prev,
          subject: { file, dataUrl, size: [img.width, img.height], hasAlpha: true, isPlaceholder: false },
        }));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleMidgroundUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      const img = new Image();
      img.onload = () => {
        setLayers((prev) => ({
          ...prev,
          midground: { file, dataUrl, size: [img.width, img.height], hasAlpha: true },
        }));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleBackgroundUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      const img = new Image();
      img.onload = () => {
        setLayers((prev) => ({
          ...prev,
          background: { file, dataUrl, size: [img.width, img.height], isPlaceholder: false },
        }));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const currentBoundTemplate = templates.find((t) => t.id === cardDef?.frameTemplateId);
  const cardNeeds3d = doesCardRequire3d(cardDef, templates);
  const currentScene3d = resolveCardScene3d(cardDef, scene3dTemplates, templates);
  const preview3dParams = resolveFigureStudioParams(
    cardDef,
    currentScene3d,
    layers.background.isPlaceholder ? null : layers.background.dataUrl
  );

  const handleModelFileUpload = async (
    kind: 'model' | 'diorama',
    file: File
  ) => {
    if (!cardDef) return;
    setUploadingModelKind(kind);
    try {
      const uploaded = await api.uploadModelFile(file, {
        cardCode: cardDef.cardCode,
        kind,
      });
      setCardDef((prev) =>
        prev
          ? {
              ...prev,
              visual: {
                ...prev.visual,
                ...(kind === 'model'
                  ? { model3dUrl: uploaded.url }
                  : { dioramaBaseUrl: uploaded.url }),
              },
            }
          : null
      );
    } catch (err: any) {
      alert(`上传 3D 模型失败：${err?.message || err}`);
    } finally {
      setUploadingModelKind(null);
    }
  };

  // 组装传给 3D 渲染器的三层图层（背景 L0 -> 中景悬浮 L1 -> 透明主体 L2）
  const tcgAssets: TcgCardAssets = {
    background: layers.background.dataUrl,
    midground: layers.midground.dataUrl || undefined,
    character: layers.subject.dataUrl,
    ui: composedUiUrl || emptyOverlayUrl,
    structure: layers.structure.dataUrl || emptyOverlayUrl,
    back: layers.back.dataUrl || '/back.png',
    width: cardSize[0],
    height: cardSize[1],
  };

  const isReady = Boolean(layers.background.dataUrl && layers.subject.dataUrl);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center py-40 text-neutral-400 text-xs gap-2">
        <RefreshCw className="w-5 h-5 animate-spin text-cyan-400" />
        正在装载卡片制作台...
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-neutral-950 text-neutral-100 min-h-[calc(100vh-56px)]">
      {/* 顶部制作台控制栏 (Sub-header) */}
      <div className="h-13 bg-neutral-900/90 border-b border-neutral-800 px-4 flex items-center justify-between gap-3 sticky top-14 z-30 backdrop-blur-md">
        {/* 左侧：返回、卡片标识与等级模组下拉选择 */}
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-1.5 rounded-lg bg-neutral-800/80 hover:bg-neutral-700 text-neutral-300 hover:text-white transition-colors flex items-center gap-1 text-xs"
            title="返回卡片资产库"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">返回卡片库</span>
          </button>

          <div className="h-5 w-px bg-neutral-800" />

          {/* 编号与标题 */}
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-cyan-950/80 text-cyan-300 border border-cyan-500/30">
              {cardDef?.cardCode || 'LP-NEW'}
            </span>
            <input
              type="text"
              value={cardDef?.title || ''}
              onChange={(e) => {
                const val = e.target.value;
                setCardDef((prev) => (prev ? { ...prev, title: val } : null));
                setLifeSealMeta((prev) => ({ ...prev, taskHeader: val }));
              }}
              placeholder="卡片名称"
              className="bg-neutral-950/60 border border-neutral-700/80 rounded-md px-2.5 py-1 text-xs font-semibold text-neutral-100 focus:outline-none focus:border-cyan-500 max-w-[140px] sm:max-w-[200px]"
            />
          </div>

          {/* 核心需求 1：卡片等级模组下拉选择 (Select) */}
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-[11px] text-neutral-400 hidden md:inline">等级模组:</span>
            <select
              value={cardDef?.frameTemplateId || ''}
              onChange={(e) => handleSelectTemplate(e.target.value)}
              className="bg-neutral-950 border border-cyan-500/40 rounded-md px-2.5 py-1 text-xs font-semibold text-cyan-300 focus:outline-none focus:border-cyan-500"
            >
              <option value="">未绑定模组</option>
              {templates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name} [{tpl.rarityBadge || tpl.rarityTier}]
                </option>
              ))}
            </select>
          </div>

          {/* 状态选择 */}
          {cardDef && (
            <select
              value={cardDef.status}
              onChange={(e) =>
                setCardDef((prev) =>
                  prev ? { ...prev, status: e.target.value as ProductionStatus } : null
                )
              }
              className="hidden lg:inline-block bg-neutral-950 border border-neutral-700 rounded-md px-2 py-1 text-[11px] text-neutral-300 focus:outline-none focus:border-cyan-500"
            >
              <option value="DRAFT">草稿阶段 (DRAFT)</option>
              <option value="READY_FOR_REVIEW">待审核 (REVIEW)</option>
              <option value="READY_FOR_EXPORT">待入包 (READY)</option>
              <option value="ARCHIVED">已归档 (ARCHIVED)</option>
            </select>
          )}
        </div>

        {/* 右侧：操作与保存工具 */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsStaticCompositeOpen(true)}
            className="px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs flex items-center gap-1.5 transition-colors"
            title="生成纯平 2D 原画静态合图"
          >
            <Eye className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">静态合图</span>
          </button>

          <button
            onClick={() => setIsExportOpen(true)}
            className="px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs flex items-center gap-1.5 transition-colors"
            title="导出切片与 WebGL 渲染包"
          >
            <Download className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">导出包</span>
          </button>

          <button
            onClick={() => setImmersive(!immersive)}
            className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-neutral-200 transition-colors"
            title={immersive ? '退出沉浸模式' : '进入沉浸全屏模式'}
          >
            {immersive ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            onClick={() => void handleSaveCard(false)}
            disabled={saving}
            className={`px-4 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 shadow-md transition-all cursor-pointer ${
              saveSuccess
                ? 'bg-emerald-500 text-neutral-950 shadow-emerald-500/20'
                : 'bg-cyan-500 hover:bg-cyan-400 text-neutral-950 shadow-cyan-500/20'
            }`}
          >
            {saving ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>保存中...</span>
              </>
            ) : saveSuccess ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>已保存</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                <span>保存卡片</span>
              </>
            )}
          </button>

          {onOpenShowcase && (
            <button
              onClick={() => void handleSaveCard(true)}
              disabled={saving}
              className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-indigo-500 via-blue-500 to-cyan-400 hover:from-indigo-400 hover:to-cyan-300 text-neutral-950 font-extrabold text-xs flex items-center gap-1.5 shadow-md shadow-cyan-500/20 transition-all cursor-pointer"
              title="保存并开启连贯的撕卡包→弹窗→解封→3D化完整体验"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>完整展示</span>
            </button>
          )}
        </div>
      </div>

      {/* 主工作区 */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* 左侧：3:4 WebGL 模组全息闪卡展示视口 */}
        <section className="flex-1 min-h-[540px] lg:min-h-0 flex flex-col items-center justify-center p-4 sm:p-8 relative bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-slate-900/75 via-neutral-950 to-neutral-950 overflow-hidden">
          {/* 氛围光 */}
          <div
            className="absolute w-[500px] h-[500px] blur-[140px] rounded-full pointer-events-none transition-colors duration-700 opacity-20"
            style={{
              backgroundColor: currentBoundTemplate?.borderCustomColor || '#67e8f9',
            }}
          />

          {suspendPreview ? (
            <div className="text-xs text-neutral-500 font-mono z-10">
              正在完整展示剧场中演示（已暂停编辑视口 WebGL 以释放 GPU 性能）
            </div>
          ) : previewStageMode === 'model3d' && cardNeeds3d ? (
            <div className="w-full h-full flex-1 flex flex-col items-center justify-center relative z-10 min-h-[540px]">
              <div className="w-full h-full min-h-[520px] rounded-2xl overflow-hidden border border-neutral-800 bg-[#080d1a] relative">
                <FigureDioramaViewport
                  modelUrl={cardDef?.visual?.model3dUrl || '/models/blueberry.glb'}
                  modelFileName={`${cardDef?.title || '手办'}.glb`}
                  params={preview3dParams}
                  className="w-full h-full min-h-[520px]"
                />
                <div className="absolute top-3 left-3 z-20 flex items-center gap-2">
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-neutral-950/80 border border-cyan-500/35 text-cyan-200 backdrop-blur-md">
                    3D 模型实时预览 · {currentScene3d?.name || '台面.glb'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewStageMode('card')}
                  className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-full bg-neutral-950/85 hover:bg-neutral-900 border border-white/15 text-xs font-bold text-cyan-200 backdrop-blur-md cursor-pointer"
                >
                  切回 2.5D 闪卡视口
                </button>
              </div>
            </div>
          ) : isReady ? (
            <div className="w-full flex flex-col items-center justify-center z-10">
              <TcgHoloCard
                assets={tcgAssets}
                initialParameters={tcgParameters}
                onCardReady={(handle) => {
                  setTcgCardHandle(handle);
                  handle.setParameters(tcgParameters);
                }}
                onFlipChange={setIsFlipped}
                onUnseal={() => {
                  // 0ms 瞬间即刻将外层属性、底栏按钮、中央法阵状态同步变为已兑现
                  setLifeSealMeta((prev) => ({
                    ...prev,
                    sectorState: 'redeemed',
                    sectorCustomText: '已兑现',
                    showSealCrest: false,
                  }));
                }}
                onUnsealComplete={() => {
                  // 1400ms 晨雾消散与破晓暖阳完全自然落幕后，固化卡片参数
                  const nextParams: Partial<TcgHoloParameters> = {
                    isSealed: false,
                    frostedBlur: 0.0,
                    depth: tcgParameters.depth === 0 ? 0.85 : tcgParameters.depth,
                  };
                  setTcgParameters((prev) => ({ ...prev, ...nextParams }));
                }}
              />

              {/* 视口底部操作条 */}
              {!immersive && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2 z-20">
                  <button
                    onClick={() => setIsStaticCompositeOpen(true)}
                    className="px-3 py-1.5 rounded-full bg-cyan-950/90 hover:bg-cyan-900 border border-cyan-500/50 text-[11px] font-semibold text-cyan-200 flex items-center gap-1.5 transition-all shadow-sm"
                  >
                    <Eye className="w-3.5 h-3.5 text-cyan-400" />
                    查看静态合图 (2D)
                  </button>

                  <button
                    onClick={() => {
                      const willUnseal = lifeSealMeta.sectorState === 'sealed' || tcgParameters.isSealed;
                      if (willUnseal) {
                        // 0ms 瞬间：文字和背景色立即同步蜕变！
                        setLifeSealMeta((prev) => ({
                          ...prev,
                          sectorState: 'redeemed',
                          sectorCustomText: '已兑现',
                          showSealCrest: false,
                        }));
                        const completeUnseal = () => {
                          const nextParams: Partial<TcgHoloParameters> = {
                            isSealed: false,
                            frostedBlur: 0.0,
                            depth: tcgParameters.depth === 0 ? 0.85 : tcgParameters.depth,
                          };
                          setTcgParameters((prev) => ({ ...prev, ...nextParams }));
                        };
                        if (tcgCardHandle?.triggerUnsealTransition) {
                          tcgCardHandle.triggerUnsealTransition(completeUnseal);
                        } else {
                          completeUnseal();
                        }
                      } else {
                        const nextParams: Partial<TcgHoloParameters> = {
                          isSealed: true,
                          frostedBlur: 0.65,
                        };
                        setTcgParameters((prev) => ({ ...prev, ...nextParams }));
                        tcgCardHandle?.setParameters(nextParams);
                        setLifeSealMeta((prev) => ({
                          ...prev,
                          sectorState: 'sealed',
                          sectorCustomText: '已封印',
                          showSealCrest: true,
                        }));
                      }
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-[11px] font-semibold flex items-center gap-1.5 border transition-all ${
                      lifeSealMeta.sectorState === 'sealed'
                        ? 'bg-indigo-950/80 border-indigo-500/50 text-indigo-200 shadow-md'
                        : 'bg-emerald-950/80 border-emerald-500/50 text-emerald-200 shadow-md'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5 text-cyan-400" />
                    {lifeSealMeta.sectorState === 'sealed' ? '已封印 (长按扇形或点击解封)' : '已兑现 (点击重新封印)'}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => tcgCardHandle?.flipCard()}
                      className="px-3 py-1.5 rounded-full bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/40 text-[11px] font-medium text-purple-200 flex items-center gap-1.5 transition-colors"
                    >
                      <RefreshCw className="w-3 h-3" />
                      {isFlipped ? '翻回正面' : '翻看卡背'}
                    </button>
                    <button
                      onClick={() => tcgCardHandle?.recenter()}
                      title="重置居中视角"
                      className="p-1.5 rounded-full bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-300 transition-colors"
                    >
                      <Crosshair className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 p-8 rounded-2xl border border-neutral-800 bg-neutral-900/50 text-center max-w-sm z-10">
              <AlertCircle className="w-8 h-8 text-cyan-400" />
              <div className="text-sm font-semibold">正在载入卡片图层</div>
            </div>
          )}
        </section>

        {/* 右侧工作台面板：精简聚焦于内容、文字、任务与主体/背景图层 */}
        {!immersive && (
          <aside className="w-full lg:w-[480px] xl:w-[520px] border-t lg:border-t-0 lg:border-l border-neutral-800 bg-neutral-950 flex flex-col z-20 max-h-[calc(100vh-108px)]">
            {/* 四栏 Tab 导航：卡片属性与标签 / 任务内容规则 / 主体与背景图层 / 模型内容 */}
            <div className="grid grid-cols-4 border-b border-neutral-800 bg-neutral-900/70 p-1.5 gap-1">
              <button
                onClick={() => {
                  setActiveTab('attributes');
                  setPreviewStageMode('card');
                }}
                className={`py-2 px-1 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  activeTab === 'attributes'
                    ? 'bg-neutral-800 text-cyan-300 shadow-sm border border-cyan-500/40'
                    : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">属性与标签</span>
              </button>
              <button
                onClick={() => {
                  setActiveTab('task');
                  setPreviewStageMode('card');
                }}
                className={`py-2 px-1 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  activeTab === 'task'
                    ? 'bg-neutral-800 text-emerald-300 shadow-sm border border-emerald-500/40'
                    : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900'
                }`}
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">任务规则</span>
              </button>
              <button
                onClick={() => {
                  setActiveTab('layers');
                  setPreviewStageMode('card');
                }}
                className={`py-2 px-1 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  activeTab === 'layers'
                    ? 'bg-neutral-800 text-purple-300 shadow-sm border border-purple-500/40'
                    : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">主体与背景</span>
              </button>
              <button
                onClick={() => setActiveTab('model')}
                className={`py-2 px-1 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  activeTab === 'model'
                    ? 'bg-neutral-800 text-sky-300 shadow-sm border border-sky-500/40'
                    : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900'
                }`}
              >
                <Box className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">模型内容</span>
              </button>
            </div>

            {/* 面板内容 */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 custom-scrollbar">
              {/* TAB 1: 属性与标签 (含三大素材制作台模组 Select + 系列分类 + 标签库) */}
              {activeTab === 'attributes' && (
                <div className="space-y-5">
                  {/* 素材制作台模组 Select 快捷绑定区 */}
                  {cardDef && (
                    <div className="bg-neutral-900/80 border border-cyan-500/25 rounded-xl p-3.5 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-bold text-cyan-200 flex items-center gap-1.5">
                          <Palette className="w-3.5 h-3.5 text-cyan-400" />
                          套用素材制作台模组
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                            cardNeeds3d
                              ? 'bg-sky-950/70 text-sky-300 border-sky-500/40'
                              : 'bg-neutral-950 text-neutral-400 border-neutral-700'
                          }`}
                        >
                          {cardNeeds3d ? '当前等级含 3D' : '当前等级免 3D'}
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        <div>
                          <label className="text-[10px] text-neutral-400 block mb-1">
                            卡片模板（边框 / 光学 / 等级）
                          </label>
                          <select
                            value={cardDef.frameTemplateId || ''}
                            onChange={(e) => handleSelectTemplate(e.target.value)}
                            className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-cyan-200 font-semibold"
                          >
                            <option value="">未选择卡片模板</option>
                            {templates.map((tpl) => (
                              <option key={tpl.id} value={tpl.id}>
                                [{tpl.rarityBadge || tpl.rarityTier}] {tpl.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="text-[10px] text-neutral-400 flex items-center gap-1 mb-1">
                              <Package className="w-3 h-3 text-blue-400" />
                              卡包模板
                            </label>
                            <select
                              value={cardDef.packTemplateId || ''}
                              onChange={(e) =>
                                setCardDef({
                                  ...cardDef,
                                  packTemplateId: e.target.value || null,
                                })
                              }
                              className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-neutral-200"
                            >
                              <option value="">未选择卡包模板</option>
                              {packs.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.packCode} · {p.title}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="text-[10px] text-neutral-400 flex items-center gap-1 mb-1">
                              <Box className="w-3 h-3 text-sky-400" />
                              3D 场景台面模板
                            </label>
                            <select
                              disabled={!cardNeeds3d}
                              value={cardDef.scene3dTemplateId || ''}
                              onChange={(e) => {
                                const nextId = e.target.value || null;
                                const chosen = scene3dTemplates.find((s) => s.id === nextId);
                                setCardDef({
                                  ...cardDef,
                                  scene3dTemplateId: nextId,
                                  visual: {
                                    ...cardDef.visual,
                                    dioramaBaseUrl:
                                      chosen?.dioramaPreset === 'custom_glb'
                                        ? chosen.dioramaBaseUrl || cardDef.visual.dioramaBaseUrl || null
                                        : null,
                                  },
                                });
                              }}
                              className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-neutral-200 disabled:opacity-45"
                            >
                              {!cardNeeds3d ? (
                                <option value="">该等级免 3D</option>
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
                      </div>
                    </div>
                  )}

                  {/* 系列与分类归属 */}
                  {cardDef && (
                    <div className="bg-neutral-900/60 border border-neutral-800 rounded-xl p-3.5 space-y-3">
                      <div className="text-xs font-bold text-neutral-200">所属内容系列与主分类</div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="text-[10px] text-neutral-400 block mb-1">内容系列 (Series)</label>
                          <select
                            value={cardDef.seriesId || ''}
                            onChange={(e) =>
                              setCardDef({ ...cardDef, seriesId: e.target.value || null })
                            }
                            className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-neutral-200"
                          >
                            {seriesList.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] text-neutral-400 block mb-1">主分类 (Category)</label>
                          <select
                            value={cardDef.primaryCategoryId || ''}
                            onChange={(e) =>
                              setCardDef({ ...cardDef, primaryCategoryId: e.target.value || null })
                            }
                            className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-neutral-200"
                          >
                            {categories.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  )}

                  <CardAttributesPanel
                    meta={lifeSealMeta}
                    onChange={handleLifeSealMetaChange}
                    tagLibrary={tagLibrary}
                  />
                </div>
              )}

              {/* TAB 2: 任务内容 */}
              {activeTab === 'task' && cardDef && (
                <div className="space-y-5">
                  <div className="p-3 bg-emerald-950/20 border border-emerald-500/30 rounded-xl text-xs text-emerald-300">
                    任务内容定义了卡片在生活中的行动指令与解封达成条件。
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="text-xs text-neutral-300 font-semibold block mb-1">
                        行动标题 (Task Title)
                      </label>
                      <input
                        type="text"
                        value={cardDef.task.title}
                        onChange={(e) =>
                          setCardDef({
                            ...cardDef,
                            task: { ...cardDef.task, title: e.target.value },
                          })
                        }
                        className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-neutral-100 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="text-xs text-neutral-300 font-semibold block mb-1">
                        详细规则与行动指南 (Description)
                      </label>
                      <textarea
                        rows={3}
                        value={cardDef.task.description}
                        onChange={(e) =>
                          setCardDef({
                            ...cardDef,
                            task: { ...cardDef.task, description: e.target.value },
                          })
                        }
                        className="w-full bg-neutral-900 border border-neutral-800 rounded-lg p-2.5 text-xs text-neutral-100 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs text-neutral-300 font-semibold block mb-1">
                          预计耗时 (分钟)
                        </label>
                        <input
                          type="number"
                          value={cardDef.task.estimatedMinutes}
                          onChange={(e) =>
                            setCardDef({
                              ...cardDef,
                              task: {
                                ...cardDef.task,
                                estimatedMinutes: Number(e.target.value) || 15,
                              },
                            })
                          }
                          className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-1.5 text-xs text-neutral-100 focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div>
                        <label className="text-xs text-neutral-300 font-semibold block mb-1">
                          达成判定标准
                        </label>
                        <input
                          type="text"
                          value={cardDef.task.completionCriteria}
                          onChange={(e) =>
                            setCardDef({
                              ...cardDef,
                              task: { ...cardDef.task, completionCriteria: e.target.value },
                            })
                          }
                          className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-1.5 text-xs text-neutral-100 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>

                    <div className="border-t border-neutral-800 pt-3 space-y-3">
                      <div className="text-xs font-bold text-amber-300">
                        V1.0 内容审核、安全边界与零压力平替
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="text-[11px] text-neutral-400 block mb-1">
                            内容发布状态 (editorialStatus)
                          </label>
                          <select
                            value={cardDef.editorialStatus || 'approved'}
                            onChange={(e) =>
                              setCardDef({
                                ...cardDef,
                                editorialStatus: e.target.value as any,
                              })
                            }
                            className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-neutral-100"
                          >
                            <option value="draft">草稿 (draft)</option>
                            <option value="review">审核中 (review)</option>
                            <option value="approved">已发布可抽取 (approved)</option>
                            <option value="deprecated">已下架（历史收藏可见 · deprecated）</option>
                          </select>
                        </div>

                        <div>
                          <label className="text-[11px] text-neutral-400 block mb-1">
                            资产版本号 (assetVersion)
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={cardDef.assetVersion || cardDef.version || 1}
                            onChange={(e) =>
                              setCardDef({
                                ...cardDef,
                                assetVersion: Math.max(1, Number(e.target.value) || 1),
                              })
                            }
                            className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-neutral-100"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="text-[10px] text-neutral-400 block mb-1">室内外场景</label>
                          <select
                            value={cardDef.task.locationType || 'ANY'}
                            onChange={(e) =>
                              setCardDef({
                                ...cardDef,
                                task: { ...cardDef.task, locationType: e.target.value as any },
                              })
                            }
                            className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-2 py-1.5 text-xs text-neutral-100"
                          >
                            <option value="ANY">室内外皆可</option>
                            <option value="INDOOR">仅室内</option>
                            <option value="OUTDOOR">适合户外</option>
                            <option value="ONLINE">线上即可</option>
                          </select>
                        </div>

                        <div>
                          <label className="text-[10px] text-neutral-400 block mb-1">预算级别</label>
                          <select
                            value={cardDef.task.budgetLevel || 'FREE'}
                            onChange={(e) =>
                              setCardDef({
                                ...cardDef,
                                task: {
                                  ...cardDef.task,
                                  budgetLevel: e.target.value as any,
                                  requiresPurchase: e.target.value !== 'FREE',
                                },
                              })
                            }
                            className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-2 py-1.5 text-xs text-neutral-100"
                          >
                            <option value="FREE">零预算</option>
                            <option value="LOW">可选轻消费</option>
                            <option value="MEDIUM">中预算</option>
                          </select>
                        </div>

                        <div>
                          <label className="text-[10px] text-neutral-400 block mb-1">社交强度</label>
                          <select
                            value={cardDef.task.socialIntensity || 'NONE'}
                            onChange={(e) =>
                              setCardDef({
                                ...cardDef,
                                task: {
                                  ...cardDef.task,
                                  socialIntensity: e.target.value as any,
                                  requiresStrangerInteraction: e.target.value === 'BOLD',
                                },
                              })
                            }
                            className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-2 py-1.5 text-xs text-neutral-100"
                          >
                            <option value="NONE">独处</option>
                            <option value="LIGHT">轻社交</option>
                            <option value="BOLD">含陌生人互动</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="text-[11px] text-neutral-400 block mb-1">
                          安全边界提醒 (safetyNotes)
                        </label>
                        <textarea
                          rows={2}
                          value={cardDef.task.safetyNotes || ''}
                          onChange={(e) =>
                            setCardDef({
                              ...cardDef,
                              task: { ...cardDef.task, safetyNotes: e.target.value },
                            })
                          }
                          placeholder="户外/夜间/饮食/社交任务的温柔安全提示，例如：如不想与陌生人交流，可直接采用独处平替。"
                          className="w-full bg-neutral-900 border border-neutral-800 rounded-lg p-2.5 text-xs text-neutral-100"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] text-neutral-400 block mb-1">
                          免费 / 室内 / 独处平替方案 (alternatives，每行一条)
                        </label>
                        <textarea
                          rows={3}
                          value={(cardDef.task.alternatives || []).join('\n')}
                          onChange={(e) => {
                            const lines = e.target.value
                              .split('\n')
                              .map((s) => s.trim())
                              .filter(Boolean);
                            setCardDef({
                              ...cardDef,
                              task: {
                                ...cardDef.task,
                                alternatives: lines,
                                fallbackPlan: lines[0] || cardDef.task.fallbackPlan,
                              },
                            });
                          }}
                          placeholder={'如不想出门，可在窗边看云 10 秒代替\n如无预算，可改用家中现有食材'}
                          className="w-full bg-neutral-900 border border-neutral-800 rounded-lg p-2.5 text-xs text-neutral-100"
                        />
                      </div>
                    </div>

                    <div className="border-t border-neutral-800 pt-3 space-y-3">
                      <div className="text-xs font-bold text-neutral-200">解封达成奖励与祝词</div>
                      <div>
                        <label className="text-[11px] text-neutral-400 block mb-1">达成祝词标题</label>
                        <input
                          type="text"
                          value={cardDef.task.completionTitle}
                          onChange={(e) =>
                            setCardDef({
                              ...cardDef,
                              task: { ...cardDef.task, completionTitle: e.target.value },
                            })
                          }
                          className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-1.5 text-xs text-neutral-100"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-neutral-400 block mb-1">达成祝词内容</label>
                        <textarea
                          rows={2}
                          value={cardDef.task.completionMessage}
                          onChange={(e) =>
                            setCardDef({
                              ...cardDef,
                              task: { ...cardDef.task, completionMessage: e.target.value },
                            })
                          }
                          className="w-full bg-neutral-900 border border-neutral-800 rounded-lg p-2.5 text-xs text-neutral-100"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: 仅主体与背景切片 (核心图层) */}
              {activeTab === 'layers' && (
                <div className="space-y-5">
                  {/* 当前继承的模板模组提示 */}
                  {currentBoundTemplate && (
                    <div className="p-3 rounded-xl bg-neutral-900/80 border border-cyan-500/30 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-neutral-400">当前绑定视觉模组: </span>
                        <span className="font-bold text-cyan-300">
                          {currentBoundTemplate.name}
                        </span>
                      </div>
                      <span
                        className="text-[9px] px-2 py-0.5 rounded font-bold text-neutral-950"
                        style={{ backgroundColor: currentBoundTemplate.borderCustomColor }}
                      >
                        {currentBoundTemplate.rarityBadge || currentBoundTemplate.rarityTier}
                      </span>
                    </div>
                  )}

                  {/* 1. 透明主体图片 (Subject) */}
                  <div className="p-4 rounded-xl bg-neutral-900/60 border border-neutral-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-bold text-neutral-200 flex items-center gap-2">
                        <ImageIcon className="w-4 h-4 text-cyan-400" />
                        核心透明主体图片 (subject.png)
                      </div>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-500/30">
                        必需 · Alpha
                      </span>
                    </div>

                    <div className="flex items-center gap-4">
                      {layers.subject.dataUrl && (
                        <div
                          className="w-20 h-28 rounded-lg overflow-hidden border border-neutral-700 flex items-center justify-center p-1 bg-neutral-950"
                          style={{
                            backgroundImage:
                              'linear-gradient(45deg, #1e293b 25%, transparent 25%), linear-gradient(-45deg, #1e293b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1e293b 75%), linear-gradient(-45deg, transparent 75%, #1e293b 75%)',
                            backgroundSize: '12px 12px',
                            backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
                          }}
                        >
                          <img
                            src={layers.subject.dataUrl}
                            alt="主体预览"
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>
                      )}

                      <div className="flex-1 space-y-2">
                        <label className="inline-block px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-neutral-950 font-bold text-xs cursor-pointer shadow-sm transition-all">
                          替换主体切片
                          <input
                            type="file"
                            accept="image/png,image/webp"
                            onChange={handleSubjectUpload}
                            className="hidden"
                          />
                        </label>
                        <p className="text-[10px] text-neutral-400 leading-relaxed">
                          主体图层承载 2.5D 深度视差悬浮。要求保留完整透明通道 (Alpha Channel)。
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 1.5. 中景悬浮物体图层 (Midground · 人物下一层级) */}
                  <div className="p-4 rounded-xl bg-neutral-900/60 border border-indigo-500/30 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-bold text-neutral-200 flex items-center gap-2">
                        <Layers className="w-4 h-4 text-indigo-400" />
                        中景悬浮层 · 人物下一层级 (midground.png)
                      </div>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-500/30">
                        可选 · L1 视差
                      </span>
                    </div>

                    <div className="flex items-center gap-4">
                      {layers.midground.dataUrl ? (
                        <div
                          className="w-20 h-28 rounded-lg overflow-hidden border border-indigo-500/40 flex items-center justify-center p-1 bg-neutral-950"
                          style={{
                            backgroundImage:
                              'linear-gradient(45deg, #1e293b 25%, transparent 25%), linear-gradient(-45deg, #1e293b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1e293b 75%), linear-gradient(-45deg, transparent 75%, #1e293b 75%)',
                            backgroundSize: '12px 12px',
                            backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
                          }}
                        >
                          <img
                            src={layers.midground.dataUrl}
                            alt="中景悬浮层预览"
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>
                      ) : (
                        <div className="w-20 h-28 rounded-lg border border-dashed border-neutral-700 bg-neutral-950 flex items-center justify-center text-[10px] text-neutral-500 text-center px-1">
                          未配置
                        </div>
                      )}

                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2">
                          <label className="inline-block px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-neutral-950 font-bold text-xs cursor-pointer shadow-sm transition-all">
                            {layers.midground.dataUrl ? '替换悬浮物件' : '上传悬浮物件'}
                            <input
                              type="file"
                              accept="image/png,image/webp"
                              onChange={handleMidgroundUpload}
                              className="hidden"
                            />
                          </label>
                          {layers.midground.dataUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setLayers((prev) => ({
                                  ...prev,
                                  midground: { file: null, dataUrl: '', size: prev.midground.size, hasAlpha: true },
                                }))
                              }
                              className="p-1.5 rounded-lg bg-neutral-800 hover:bg-red-950/70 text-neutral-400 hover:text-red-300 border border-neutral-700 transition-colors cursor-pointer"
                              title="清除中景悬浮层"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <p className="text-[10px] text-neutral-400 leading-relaxed">
                          位于背景与角色之间（人物下一层级），晃动卡片时呈现反向微视差、浅景深与主体的物理悬空投影，拉开真实悬浮距离感。
                        </p>
                      </div>
                    </div>

                    {/* 中景悬浮间距滑块：实时调节 L1 中景层与 L2 核心主体之间的立体距离感 */}
                    <div className="pt-2.5 border-t border-indigo-500/20 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-indigo-200 font-semibold">
                          中景 ↔ 主体悬浮距离感 (视差 + 悬空投影)
                        </span>
                        <span className="font-mono text-cyan-300 font-bold">
                          {(tcgParameters.midgroundDepth ?? 1.0).toFixed(2)}×
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={2}
                        step={0.05}
                        value={tcgParameters.midgroundDepth ?? 1.0}
                        onChange={(e) => {
                          const nextVal = parseFloat(e.target.value);
                          setTcgParameters((prev) => ({
                            ...prev,
                            midgroundDepth: nextVal,
                          }));
                          tcgCardHandle?.setParameters({ midgroundDepth: nextVal });
                        }}
                        className="w-full accent-indigo-400 cursor-pointer"
                      />
                      <div className="flex justify-between text-[9.5px] text-neutral-500">
                        <span>0.0× 贴合</span>
                        <span>1.0× 标准立体悬浮（推荐）</span>
                        <span>2.0× 强悬空景深</span>
                      </div>
                    </div>
                  </div>

                  {/* 2. 背景图片 (Background) */}
                  <div className="p-4 rounded-xl bg-neutral-900/60 border border-neutral-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-bold text-neutral-200 flex items-center gap-2">
                        <ImageIcon className="w-4 h-4 text-emerald-400" />
                        背景底图切片 (background.png)
                      </div>
                      <span className="text-[10px] font-mono text-neutral-400">必需</span>
                    </div>

                    <div className="flex items-center gap-4">
                      {layers.background.dataUrl && (
                        <div className="w-20 h-28 rounded-lg overflow-hidden border border-neutral-700 bg-neutral-950 flex items-center justify-center">
                          <img
                            src={layers.background.dataUrl}
                            alt="背景预览"
                            className="max-h-full max-w-full object-cover"
                          />
                        </div>
                      )}

                      <div className="flex-1 space-y-2">
                        <label className="inline-block px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-semibold text-xs border border-neutral-700 cursor-pointer transition-all">
                          替换背景底图
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={handleBackgroundUpload}
                            className="hidden"
                          />
                        </label>
                        <p className="text-[10px] text-neutral-400 leading-relaxed">
                          底板承载全息着色器与动态高光漫反射。
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: 模型内容（3D 规则判定 + 3D 场景模板选择 + 角色/台面 GLB 绑定与实时预览） */}
              {activeTab === 'model' && cardDef && (
                <div className="space-y-4">
                  {/* 3D 需求判定与覆写 */}
                  <div className="p-4 rounded-xl bg-neutral-900/70 border border-neutral-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                        <Box className="w-4 h-4" />
                        3D 化资格判定（按等级自动判断）
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                          cardNeeds3d
                            ? 'bg-sky-950 text-sky-300 border-sky-500/40'
                            : 'bg-neutral-950 text-neutral-400 border-neutral-700'
                        }`}
                      >
                        {cardNeeds3d ? '支持解封后 3D 化' : '该等级免 3D'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {(
                        [
                          { val: null, label: '跟随卡片模板等级' },
                          { val: true, label: '强制启用 3D' },
                          { val: false, label: '强制免 3D' },
                        ] as { val: boolean | null; label: string }[]
                      ).map((opt) => {
                        const active = (cardDef.requires3dOverride ?? null) === opt.val;
                        return (
                          <button
                            key={String(opt.val)}
                            type="button"
                            onClick={() =>
                              setCardDef({ ...cardDef, requires3dOverride: opt.val })
                            }
                            className={`flex-1 py-1.5 px-2 rounded-lg border text-[11px] font-semibold transition-all cursor-pointer ${
                              active
                                ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                                : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {cardNeeds3d ? (
                    <>
                      {/* 3D 场景台面模板 Select */}
                      <div className="p-4 rounded-xl bg-neutral-900/70 border border-neutral-800 space-y-2.5">
                        <label className="text-xs font-bold text-neutral-200 block">
                          套用 3D 场景台面模板（来自素材制作台）
                        </label>
                        <select
                          value={cardDef.scene3dTemplateId || ''}
                          onChange={(e) => {
                            const nextId = e.target.value || null;
                            const chosen = scene3dTemplates.find((s) => s.id === nextId);
                            setCardDef({
                              ...cardDef,
                              scene3dTemplateId: nextId,
                              visual: {
                                ...cardDef.visual,
                                dioramaBaseUrl:
                                  chosen?.dioramaPreset === 'custom_glb'
                                    ? chosen.dioramaBaseUrl || cardDef.visual.dioramaBaseUrl || null
                                    : null,
                              },
                            });
                          }}
                          className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-xs text-cyan-200 font-semibold"
                        >
                          <option value="">未选择 3D 场景模板</option>
                          {scene3dTemplates.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.templateCode} · {s.name}
                            </option>
                          ))}
                        </select>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[10px] text-neutral-500">
                            默认台面：{currentScene3d?.dioramaBaseUrl || currentScene3d?.dioramaPreset || '台面.glb'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewStageMode((m) => (m === 'model3d' ? 'card' : 'model3d'))
                            }
                            className="px-3 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-200 text-[11px] font-bold cursor-pointer"
                          >
                            {previewStageMode === 'model3d' ? '切回 2.5D 闪卡' : '在左侧预览 3D 效果'}
                          </button>
                        </div>
                      </div>

                      {/* 角色/事件 3D 手办 GLB */}
                      <div className="p-4 rounded-xl bg-neutral-900/70 border border-neutral-800 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="text-xs font-bold text-neutral-200">
                            角色/事件 3D 手办模型 (.glb)
                          </div>
                          <span
                            className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                              cardDef.visual?.model3dUrl
                                ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                                : 'bg-amber-950 text-amber-300 border border-amber-500/30'
                            }`}
                          >
                            {cardDef.visual?.model3dUrl ? '已绑定' : '待上传 / 投放'}
                          </span>
                        </div>

                        <input
                          type="text"
                          value={cardDef.visual?.model3dUrl || ''}
                          onChange={(e) =>
                            setCardDef({
                              ...cardDef,
                              visual: {
                                ...cardDef.visual,
                                model3dUrl: e.target.value.trim() || null,
                              },
                            })
                          }
                          placeholder={`/cards/${cardDef.cardCode.toLowerCase()}/model.glb`}
                          className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-neutral-200"
                        />

                        <div className="flex items-center gap-2">
                          <label className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-neutral-950 font-bold text-xs cursor-pointer inline-flex items-center gap-1.5">
                            <Upload className="w-3.5 h-3.5" />
                            {uploadingModelKind === 'model' ? '上传中...' : '上传并持久化 .glb'}
                            <input
                              type="file"
                              accept=".glb,.gltf"
                              disabled={uploadingModelKind !== null}
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) void handleModelFileUpload('model', f);
                                e.target.value = '';
                              }}
                              className="hidden"
                            />
                          </label>
                          {cardDef.visual?.model3dUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setCardDef({
                                  ...cardDef,
                                  visual: { ...cardDef.visual, model3dUrl: null },
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-red-950/60 text-neutral-400 hover:text-red-300 text-xs cursor-pointer"
                            >
                              清除
                            </button>
                          )}
                        </div>
                        <p className="text-[10px] text-neutral-500">
                          上传后将自动保存至 <code className="text-cyan-300">public/cards/{cardDef.cardCode.toLowerCase()}/model.glb</code>，记得点击顶部「保存卡片」。
                        </p>
                      </div>

                      {/* 可选单卡专属台面 GLB */}
                      <div className="p-4 rounded-xl bg-neutral-900/50 border border-neutral-800 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <div className="text-xs font-bold text-neutral-200">
                            单卡专属微缩台面 (.glb，可选)
                          </div>
                          <span className="text-[10px] text-neutral-500">留空则复用上方 3D 模板</span>
                        </div>
                        <input
                          type="text"
                          value={cardDef.visual?.dioramaBaseUrl || ''}
                          onChange={(e) =>
                            setCardDef({
                              ...cardDef,
                              visual: {
                                ...cardDef.visual,
                                dioramaBaseUrl: e.target.value.trim() || null,
                              },
                            })
                          }
                          placeholder="/models/diorama-desk.glb"
                          className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-neutral-200"
                        />
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 border border-neutral-700 text-xs font-semibold cursor-pointer">
                          <Upload className="w-3.5 h-3.5 text-sky-400" />
                          {uploadingModelKind === 'diorama' ? '上传中...' : '上传专属台面 .glb'}
                          <input
                            type="file"
                            accept=".glb,.gltf"
                            disabled={uploadingModelKind !== null}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void handleModelFileUpload('diorama', f);
                              e.target.value = '';
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>

                      {cardDef.productionSpec?.model3DSpec && (
                        <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1">
                          <div className="text-[11px] font-bold text-sky-300">
                            3D 建模企划说明 ({cardDef.productionSpec.model3DPriority || '3D'})
                          </div>
                          <p className="text-[11px] text-neutral-400 leading-relaxed">
                            {cardDef.productionSpec.model3DSpec}
                          </p>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="p-6 rounded-xl bg-neutral-900/50 border border-neutral-800 text-center space-y-2">
                      <Box className="w-7 h-7 text-neutral-600 mx-auto" />
                      <div className="text-xs font-bold text-neutral-300">
                        当前卡片等级免 3D 模型配置
                      </div>
                      <p className="text-[11px] text-neutral-500">
                        完整展示时将在解封后直接完成收藏闭环，不显示「3D 化」按钮；如需特例配置 3D，可在上方切换「强制启用 3D」。
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* 静态合图与导出弹窗 */}
      <StaticCompositeModal
        isOpen={isStaticCompositeOpen}
        onClose={() => setIsStaticCompositeOpen(false)}
        bgUrl={layers.background.dataUrl}
        midgroundUrl={layers.midground.dataUrl}
        subjectUrl={layers.subject.dataUrl}
        uiUrl={composedUiUrl}
        structureUrl={layers.structure.dataUrl}
        meta={lifeSealMeta}
        size={cardSize}
        frostedBlur={tcgParameters.frostedBlur}
      />

      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        tcgCardHandle={tcgCardHandle}
        tcgAssets={tcgAssets}
        tcgParameters={tcgParameters}
        lifeSealMeta={lifeSealMeta}
      />
    </div>
  );
};
