import React, { useState, useEffect, useCallback } from 'react';
import { Navigation } from './components/Navigation';
import { CardLibraryView } from './components/views/CardLibraryView';
import { CardStudioView } from './components/views/CardStudioView';
import { AssetWorkbenchView } from './components/views/AssetWorkbenchView';
import { CardShowcaseOverlay } from './components/CardShowcaseOverlay';
import { api } from './services/api';
import { buildV1CardManifest } from './utils/v1Manifest';
import type {
  CardDefinition,
  CardTemplate,
  ContentCategory,
  ContentSeries,
  DigitalPackDefinition,
  Scene3DTemplate,
  StudioView,
  WorkbenchTab,
} from './core/lifepackTypes';
import { RefreshCw } from 'lucide-react';

function resolveInitialNavigation(): { view: StudioView; tab: WorkbenchTab } {
  if (typeof window === 'undefined') {
    return { view: 'cards', tab: 'card-templates' };
  }
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view');
  const tab = params.get('tab');

  if (view === 'templates') return { view: 'workbench', tab: 'card-templates' };
  if (view === 'packs' || view === 'pack-editor') {
    return { view: 'workbench', tab: 'pack-templates' };
  }
  if (view === 'models') return { view: 'workbench', tab: 'scene3d-templates' };
  if (view === 'workbench') {
    const validTab: WorkbenchTab =
      tab === 'pack-templates' || tab === 'scene3d-templates'
        ? tab
        : 'card-templates';
    return { view: 'workbench', tab: validTab };
  }
  if (view === 'card-editor') {
    return { view: 'card-editor', tab: 'card-templates' };
  }
  return { view: 'cards', tab: 'card-templates' };
}

export const App: React.FC = () => {
  const initialNav = resolveInitialNavigation();
  const [currentView, setCurrentView] = useState<StudioView>(initialNav.view);
  const [workbenchTab, setWorkbenchTab] = useState<WorkbenchTab>(initialNav.tab);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [showcaseCardId, setShowcaseCardId] = useState<string | null>(null);

  // 全局数据状态
  const [cards, setCards] = useState<CardDefinition[]>([]);
  const [packs, setPacks] = useState<DigitalPackDefinition[]>([]);
  const [seriesList, setSeriesList] = useState<ContentSeries[]>([]);
  const [categories, setCategories] = useState<ContentCategory[]>([]);
  const [templates, setTemplates] = useState<CardTemplate[]>([]);
  const [scene3dTemplates, setScene3dTemplates] = useState<Scene3DTemplate[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const reloadData = useCallback(async () => {
    try {
      const [cardsData, packsData, metaData, templatesData, scene3dData] =
        await Promise.all([
          api.getCards(),
          api.getPacks(),
          api.getMeta(),
          api.getTemplates(),
          api.getScene3dTemplates().catch(() => []),
        ]);

      setCards(cardsData);
      setPacks(packsData);
      setSeriesList(metaData.series);
      setCategories(metaData.categories);
      setTemplates(templatesData);
      setScene3dTemplates(scene3dData);
    } catch (err) {
      console.error('加载系统资产数据失败:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reloadData();
  }, [reloadData]);

  const showcaseCard =
    showcaseCardId ? cards.find((c) => c.id === showcaseCardId) || null : null;

  const handleOpenCardStudio = (cardId: string) => {
    setSelectedCardId(cardId);
    setCurrentView('card-editor');
  };

  const handleOpenShowcase = (cardId: string) => {
    setShowcaseCardId(cardId);
  };

  const handleNewCard = () => {
    setSelectedCardId(null);
    setCurrentView('card-editor');
  };

  const handleCloneCard = async (cardId: string) => {
    try {
      const cloned = await api.cloneCard(cardId);
      await reloadData();
      setSelectedCardId(cloned.id);
      setCurrentView('card-editor');
    } catch (err: any) {
      alert(`克隆卡片失败: ${err.message}`);
    }
  };

  const handleDeleteCard = async (cardId: string) => {
    if (!confirm('确定要从资产库中永久删除这张卡片吗？')) return;
    try {
      await api.deleteCard(cardId);
      await reloadData();
    } catch (err: any) {
      alert(`删除卡片失败: ${err.message}`);
    }
  };

  const handleExportCard = (card: CardDefinition) => {
    const manifest = buildV1CardManifest(card);
    const jsonStr = JSON.stringify(manifest, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${card.cardCode}.manifest.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleNavChange = (view: StudioView) => {
    if (view === 'templates') {
      setWorkbenchTab('card-templates');
      setCurrentView('workbench');
      return;
    }
    if (view === 'packs' || view === 'pack-editor') {
      setWorkbenchTab('pack-templates');
      setCurrentView('workbench');
      return;
    }
    if (view === 'models') {
      setWorkbenchTab('scene3d-templates');
      setCurrentView('workbench');
      return;
    }
    setCurrentView(view);
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col font-sans selection:bg-cyan-500/30 selection:text-cyan-200">
      {/* 精简顶部导航栏：仅保留「卡片资产库」与「素材制作台」 */}
      <Navigation
        currentView={currentView}
        onViewChange={handleNavChange}
        onNewCard={handleNewCard}
      />

      {/* 主内容容器 */}
      <main className="flex-1 flex flex-col">
        {loading ? (
          <div className="flex-1 flex items-center justify-center py-40 text-neutral-500 text-xs gap-2">
            <RefreshCw className="w-5 h-5 animate-spin text-cyan-400" />
            正在连接 LIFE PACK 服务端数据库...
          </div>
        ) : (
          <>
            {currentView === 'cards' && (
              <CardLibraryView
                cards={cards}
                seriesList={seriesList}
                categories={categories}
                templates={templates}
                packs={packs}
                scene3dTemplates={scene3dTemplates}
                onOpenCardStudio={handleOpenCardStudio}
                onOpenShowcase={handleOpenShowcase}
                onNewCard={handleNewCard}
                onCloneCard={handleCloneCard}
                onDeleteCard={handleDeleteCard}
                onExportCard={handleExportCard}
                onAiCardCreated={async (cardId) => {
                  await reloadData();
                  setSelectedCardId(cardId);
                  setCurrentView('card-editor');
                }}
                onBatchImported={async () => {
                  await reloadData();
                }}
              />
            )}

            {currentView === 'card-editor' && (
              <CardStudioView
                cardId={selectedCardId}
                packs={packs}
                scene3dTemplates={scene3dTemplates}
                suspendPreview={Boolean(showcaseCard)}
                onBack={() => {
                  setCurrentView('cards');
                  void reloadData();
                }}
                onSaved={(saved) => {
                  setSelectedCardId(saved.id);
                  void reloadData();
                }}
                onOpenShowcase={(saved) => {
                  setSelectedCardId(saved.id);
                  void reloadData();
                  setShowcaseCardId(saved.id);
                }}
              />
            )}

            {currentView === 'workbench' && (
              <AssetWorkbenchView
                activeTab={workbenchTab}
                onTabChange={setWorkbenchTab}
                templates={templates}
                packs={packs}
                scene3dTemplates={scene3dTemplates}
                cards={cards}
                seriesList={seriesList}
                onRefresh={reloadData}
                onOpenCardStudio={handleOpenCardStudio}
              />
            )}
          </>
        )}
      </main>

      {/* 连贯成品展示剧场（撕卡包 → 卡片弹出 → 解封 → 原地变形为「3D 化」） */}
      {showcaseCard && (
        <CardShowcaseOverlay
          card={showcaseCard}
          templates={templates}
          packs={packs}
          scene3dTemplates={scene3dTemplates}
          onClose={() => setShowcaseCardId(null)}
        />
      )}
    </div>
  );
};
export default App;
