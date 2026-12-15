import React from 'react';
import {
  ArrowRight,
  Box,
  CheckCircle2,
  Circle,
  Layers,
  MinusCircle,
  Package,
  Palette,
  Sparkles,
} from 'lucide-react';
import type {
  CardDefinition,
  CardTemplate,
  DigitalPackDefinition,
  Scene3DTemplate,
  StudioView,
  WorkbenchTab,
} from '../core/lifepackTypes';
import { computeCardPipelineSummary } from '../core/cardPipelineRules';

export interface PipelineStageState {
  templateReady: boolean;
  cardLayersReady: boolean;
  hasMidground: boolean;
  packLinked: boolean;
  requires3d: boolean;
  model3dReady: boolean;
  allReady: boolean;
}

export function computeCardPipelineState(
  card: CardDefinition | null,
  templates: CardTemplate[],
  packs: DigitalPackDefinition[],
  scene3dTemplates: Scene3DTemplate[] = []
): PipelineStageState {
  const s = computeCardPipelineSummary(card, templates, packs, scene3dTemplates);
  return {
    templateReady: s.cardTemplateReady,
    cardLayersReady: s.cardLayersReady,
    hasMidground: s.hasMidground,
    packLinked: s.packTemplateReady,
    requires3d: s.requires3d,
    model3dReady: s.step3Ready,
    allReady: s.allReady,
  };
}

export type PipelineStageKey =
  | 'card-template'
  | 'card-editor'
  | 'pack-template'
  | 'scene3d-template'
  | 'showcase';

interface WorkshopPipelineBarProps {
  currentView: StudioView;
  workbenchTab: WorkbenchTab;
  cards: CardDefinition[];
  activeCard: CardDefinition | null;
  templates: CardTemplate[];
  packs: DigitalPackDefinition[];
  scene3dTemplates: Scene3DTemplate[];
  onSelectCard: (cardId: string) => void;
  onJumpPipelineStage: (stage: PipelineStageKey) => void;
  onAdvanceNext: () => void;
}

export const WorkshopPipelineBar: React.FC<WorkshopPipelineBarProps> = ({
  currentView,
  workbenchTab,
  cards,
  activeCard,
  templates,
  packs,
  scene3dTemplates,
  onSelectCard,
  onJumpPipelineStage,
  onAdvanceNext,
}) => {
  const state = computeCardPipelineState(activeCard, templates, packs, scene3dTemplates);

  const stages: {
    key: PipelineStageKey;
    stepNo: string;
    label: string;
    sublabel: string;
    ready: boolean;
    skipped?: boolean;
    icon: React.ReactNode;
  }[] = [
    {
      key: 'card-template',
      stepNo: '01',
      label: '卡片模板',
      sublabel: '套用等级边框与全息光学',
      ready: state.templateReady,
      icon: <Palette className="w-3.5 h-3.5" />,
    },
    {
      key: 'card-editor',
      stepNo: '02',
      label: state.hasMidground ? '三层卡面' : '卡面装配',
      sublabel: state.hasMidground ? '背景+中景+主体与文案' : '图文与2.5D图层',
      ready: state.cardLayersReady,
      icon: <Layers className="w-3.5 h-3.5" />,
    },
    {
      key: 'pack-template',
      stepNo: '03',
      label: '卡包模板',
      sublabel: '绑定数字卡包外观与撕包',
      ready: state.packLinked,
      icon: <Package className="w-3.5 h-3.5" />,
    },
    {
      key: 'scene3d-template',
      stepNo: '04',
      label: state.requires3d ? '3D 模板' : '3D 模板 (免)',
      sublabel: state.requires3d
        ? '高阶等级需配台面与角色 GLB'
        : '当前等级免 3D，流程自动跳过',
      ready: state.model3dReady,
      skipped: !state.requires3d,
      icon: <Box className="w-3.5 h-3.5" />,
    },
    {
      key: 'showcase',
      stepNo: '05',
      label: '完整展示',
      sublabel: state.requires3d ? '撕包→闪卡→3D闭环' : '撕包→闪卡双幕闭环',
      ready: state.allReady,
      icon: <Sparkles className="w-3.5 h-3.5" />,
    },
  ];

  const currentStageKey: PipelineStageKey | null =
    currentView === 'card-editor'
      ? 'card-editor'
      : currentView === 'showcase'
      ? 'showcase'
      : currentView === 'workbench' ||
        currentView === 'templates' ||
        currentView === 'packs' ||
        currentView === 'models'
      ? workbenchTab === 'card-templates'
        ? 'card-template'
        : workbenchTab === 'pack-templates'
        ? 'pack-template'
        : 'scene3d-template'
      : null;

  const activeOrder: PipelineStageKey[] = state.requires3d
    ? ['card-template', 'card-editor', 'pack-template', 'scene3d-template', 'showcase']
    : ['card-template', 'card-editor', 'pack-template', 'showcase'];

  const curIdx = currentStageKey ? activeOrder.indexOf(currentStageKey) : -1;
  const nextStageKey =
    curIdx >= 0 && curIdx < activeOrder.length - 1
      ? activeOrder[curIdx + 1]
      : curIdx === -1
      ? activeOrder[0]
      : null;
  const nextStage = nextStageKey ? stages.find((s) => s.key === nextStageKey) || null : null;

  return (
    <div className="border-b border-neutral-800/90 bg-neutral-900/75 backdrop-blur-md px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 z-30">
      {/* 左侧：当前联动卡片档案选择器 */}
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-cyan-950/90 text-cyan-300 border border-cyan-500/30 shrink-0">
          卡片生成管线
        </span>
        {cards.length > 0 && (
          <select
            value={activeCard?.id || ''}
            onChange={(e) => onSelectCard(e.target.value)}
            className="bg-neutral-950 border border-neutral-700/90 hover:border-cyan-500/50 rounded-lg px-2.5 py-1 text-xs font-semibold text-neutral-100 focus:outline-none focus:border-cyan-400 max-w-[220px] truncate cursor-pointer"
            title="切换当前全流程联动的制作卡片"
          >
            {cards.map((c) => (
              <option key={c.id} value={c.id}>
                {c.cardCode} · {c.title}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* 中间：卡片模板 → 卡面装配 → 卡包模板 → 3D模板(按等级) → 完整展示 */}
      <div className="flex items-center gap-1 overflow-x-auto py-0.5">
        {stages.map((st, idx) => {
          const isCurrent = currentStageKey === st.key;
          return (
            <React.Fragment key={st.key}>
              <button
                type="button"
                onClick={() => onJumpPipelineStage(st.key)}
                className={`group flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-left transition-all cursor-pointer shrink-0 ${
                  isCurrent
                    ? 'bg-cyan-500/15 border-cyan-400/70 text-cyan-100 shadow-sm shadow-cyan-500/15'
                    : st.skipped
                    ? 'bg-neutral-950/40 border-neutral-800/70 text-neutral-500 hover:text-neutral-300'
                    : st.ready
                    ? 'bg-neutral-950/70 border-emerald-500/30 text-neutral-200 hover:border-emerald-400/60'
                    : 'bg-neutral-950/50 border-neutral-800 text-neutral-400 hover:border-neutral-700 hover:text-neutral-200'
                }`}
                title={`${st.stepNo} ${st.label}：${st.sublabel}`}
              >
                {st.skipped ? (
                  <MinusCircle className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                ) : st.ready ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <Circle
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isCurrent ? 'text-cyan-400' : 'text-neutral-600'
                    }`}
                  />
                )}
                <span className="font-mono text-[10px] opacity-70">{st.stepNo}</span>
                <span className={`text-[11px] font-bold ${st.skipped ? 'line-through' : ''}`}>
                  {st.label}
                </span>
              </button>
              {idx < stages.length - 1 && (
                <ArrowRight className="w-3 h-3 text-neutral-600 shrink-0" />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* 右侧：一键流转下一阶段按钮 */}
      <div className="flex items-center gap-2 shrink-0">
        {nextStage ? (
          <button
            type="button"
            onClick={onAdvanceNext}
            className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-neutral-950 font-extrabold text-[11px] flex items-center gap-1.5 shadow-md shadow-cyan-500/20 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
          >
            <span>进入 {nextStage.stepNo} {nextStage.label}</span>
            <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
          </button>
        ) : (
          <span className="text-[11px] font-bold text-emerald-300 bg-emerald-950/60 border border-emerald-500/35 px-2.5 py-1 rounded-lg flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            全流程验收展示中
          </span>
        )}
      </div>
    </div>
  );
};
