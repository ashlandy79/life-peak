import React from 'react';
import { Box, Layers, Package, Palette } from 'lucide-react';
import type {
  CardDefinition,
  CardTemplate,
  ContentSeries,
  DigitalPackDefinition,
  Scene3DTemplate,
  WorkbenchTab,
} from '../../core/lifepackTypes';
import { CardTemplateLibraryView } from './CardTemplateLibraryView';
import { DigitalPackStudioView } from './DigitalPackStudioView';
import { ModelDevStudioView } from './ModelDevStudioView';

interface AssetWorkbenchViewProps {
  activeTab: WorkbenchTab;
  onTabChange: (tab: WorkbenchTab) => void;
  templates: CardTemplate[];
  packs: DigitalPackDefinition[];
  scene3dTemplates: Scene3DTemplate[];
  cards: CardDefinition[];
  seriesList: ContentSeries[];
  onRefresh: () => void;
  onOpenCardStudio: (cardId: string) => void;
}

/**
 * 独立纯粹的「素材制作台」：
 * 专注制作与保存可复用的三大母版（卡片模板 / 卡包模板 / 3D 场景与台面模板），
 * 制作完成后在「卡片资产库」中通过 select 直接选择套用，彻底去除冗余管线条。
 */
export const AssetWorkbenchView: React.FC<AssetWorkbenchViewProps> = ({
  activeTab,
  onTabChange,
  templates,
  packs,
  scene3dTemplates,
  cards,
  seriesList,
  onRefresh,
  onOpenCardStudio,
}) => {
  const tabs: {
    id: WorkbenchTab;
    label: string;
    count: number;
    desc: string;
    icon: React.ReactNode;
    accentClass: string;
  }[] = [
    {
      id: 'card-templates',
      label: '卡片模板',
      count: templates.length,
      desc: '等级体系 · 双层边框 · 全息光学 · 3D 规则',
      icon: <Palette className="w-4 h-4" />,
      accentClass: 'border-cyan-400/70 bg-cyan-500/15 text-cyan-200',
    },
    {
      id: 'pack-templates',
      label: '卡包模板',
      count: packs.length,
      desc: '数字包装分层 · 3D 撕包材质与物理参数',
      icon: <Package className="w-4 h-4" />,
      accentClass: 'border-blue-400/70 bg-blue-500/15 text-blue-200',
    },
    {
      id: 'scene3d-templates',
      label: '3D 场景与台面模板',
      count: scene3dTemplates.length,
      desc: '台面.glb · 三点影棚布光 · 高阶手办落底',
      icon: <Box className="w-4 h-4" />,
      accentClass: 'border-indigo-400/70 bg-indigo-500/15 text-indigo-200',
    },
  ];

  return (
    <div className="flex-1 flex flex-col bg-neutral-950 min-h-0">
      {/* 素材制作台统一顶栏与母版子 Tab 切换 */}
      <div className="border-b border-neutral-800 bg-neutral-900/90 backdrop-blur-md px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500/20 via-blue-500/20 to-indigo-500/20 border border-cyan-500/35 flex items-center justify-center text-cyan-300">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-black text-neutral-100">素材制作台</h1>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-neutral-800 text-cyan-300 border border-neutral-700">
                可复用母版库
              </span>
            </div>
            <p className="text-[11px] text-neutral-400">
              制作保存卡片模板、卡包模板与 3D 台面模板，保存后直接在「卡片资产库」下拉选择套用。
            </p>
          </div>
        </div>

        {/* 三大母版 Tab 按钮 */}
        <div className="flex items-center gap-2 flex-wrap">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`px-3 py-1.5 rounded-xl border text-left transition-all flex items-center gap-2 cursor-pointer ${
                  isActive
                    ? `${tab.accentClass} shadow-sm`
                    : 'border-neutral-800 bg-neutral-950/70 text-neutral-400 hover:border-neutral-700 hover:text-neutral-200'
                }`}
                title={tab.desc}
              >
                {tab.icon}
                <div>
                  <div className="text-xs font-bold flex items-center gap-1.5 leading-tight">
                    <span>{tab.label}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-black/40">
                      {tab.count}
                    </span>
                  </div>
                  <div className="text-[9.5px] opacity-75 hidden xl:block leading-tight mt-0.5">
                    {tab.desc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 子工坊内容区（条件挂载，保证全屏严格单 WebGL 上下文） */}
      <div className="flex-1 flex flex-col min-h-0">
        {activeTab === 'card-templates' && (
          <CardTemplateLibraryView
            templates={templates}
            cards={cards}
            packs={packs}
            scene3dTemplates={scene3dTemplates}
            onRefresh={onRefresh}
            onOpenCardStudio={onOpenCardStudio}
          />
        )}

        {activeTab === 'pack-templates' && (
          <DigitalPackStudioView
            packs={packs}
            cards={cards}
            seriesList={seriesList}
            onRefresh={onRefresh}
            onOpenCardStudio={onOpenCardStudio}
          />
        )}

        {activeTab === 'scene3d-templates' && (
          <ModelDevStudioView
            cards={cards}
            templates={templates}
            scene3dTemplates={scene3dTemplates}
            onRefresh={onRefresh}
          />
        )}
      </div>
    </div>
  );
};
