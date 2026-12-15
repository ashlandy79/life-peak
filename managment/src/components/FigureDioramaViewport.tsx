import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  mountFigureDioramaStage,
  type FigureDioramaHandle,
  type FigureModelStats,
  type FigureStudioParams,
} from '../core/figureDioramaRenderer';

export interface FigureDioramaViewportProps {
  modelUrl: string;
  modelFileName?: string;
  params: FigureStudioParams;
  className?: string;
  loadingLabel?: string;
  autoPlayEntrance?: boolean;
  hideLoadingOverlay?: boolean;
  onHandleReady?: (handle: FigureDioramaHandle | null) => void;
  onStatsLoaded?: (stats: FigureModelStats) => void;
  onReadyForMorph?: (handle: FigureDioramaHandle) => void;
  onZoomChange?: (zoomPercent: number) => void;
  onError?: (message: string) => void;
}

/**
 * 可复用的 3D 手办与微缩台面 WebGL 舞台组件：
 * 统一封装 Three.js 挂载/销毁、台面.glb 加载、角色归一化落底与实时影棚调光，
 * 支持后台静默预热 (autoPlayEntrance=false)，在卡片像素溶解瞬间零卡顿承接实体化入场。
 */
export const FigureDioramaViewport: React.FC<FigureDioramaViewportProps> = ({
  modelUrl,
  modelFileName = 'blueberry.glb',
  params,
  className = 'w-full h-full min-h-[540px]',
  loadingLabel,
  autoPlayEntrance = true,
  hideLoadingOverlay = false,
  onHandleReady,
  onStatsLoaded,
  onReadyForMorph,
  onZoomChange,
  onError,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<FigureDioramaHandle | null>(null);
  const paramsRef = useRef<FigureStudioParams>(params);
  paramsRef.current = params;
  const onReadyForMorphRef = useRef(onReadyForMorph);
  onReadyForMorphRef.current = onReadyForMorph;

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    setLoading(true);
    setErrorMsg('');

    const handle = mountFigureDioramaStage(host, paramsRef.current, {
      onZoomChange: (pct) => {
        if (!cancelled) onZoomChange?.(pct);
      },
      onError: (err) => {
        if (!cancelled) {
          setErrorMsg(err.message);
          onError?.(err.message);
        }
      },
    });
    handleRef.current = handle;
    onHandleReady?.(handle);

    handle
      .loadModel(modelUrl, modelFileName, autoPlayEntrance)
      .then((stats) => {
        if (!cancelled) {
          onStatsLoaded?.(stats);
          setLoading(false);
          onReadyForMorphRef.current?.(handle);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          const msg = `加载 3D 模型失败：${err?.message || String(err)}`;
          setErrorMsg(msg);
          onError?.(msg);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      onHandleReady?.(null);
      handle.dispose();
      handleRef.current = null;
    };
  }, [modelUrl]);

  useEffect(() => {
    handleRef.current?.updateParams(params);
  }, [params]);

  return (
    <div className={`relative ${className}`}>
      <div ref={hostRef} className="w-full h-full min-h-[540px] cursor-grab active:cursor-grabbing" />

      {loading && !hideLoadingOverlay && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-neutral-950/60 backdrop-blur-sm pointer-events-none">
          <div className="flex flex-col items-center gap-2.5 text-cyan-200">
            <RefreshCw className="w-7 h-7 animate-spin text-cyan-400" />
            <span className="text-xs tracking-wider font-mono">
              {loadingLabel || `正在加载 ${modelFileName} 与 3D 微缩台面...`}
            </span>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="absolute inset-x-0 top-20 z-30 flex justify-center px-4 pointer-events-none">
          <div className="bg-red-950/90 border border-red-600/50 text-red-200 text-xs px-4 py-2.5 rounded-xl max-w-md shadow-xl">
            {errorMsg}
          </div>
        </div>
      )}
    </div>
  );
};
