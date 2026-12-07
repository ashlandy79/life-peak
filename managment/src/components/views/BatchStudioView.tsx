import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  Image as ImageIcon,
  KeyRound,
  Layers,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import { api } from '../../services/api';

interface BatchStudioViewProps {
  onOpenCardStudio: (cardId: string) => void;
  onCommittedToLibrary: () => void;
}

type WizardStep = 1 | 2 | 3 | 4;

export const BatchStudioView: React.FC<BatchStudioViewProps> = ({
  onOpenCardStudio,
  onCommittedToLibrary,
}) => {
  const [step, setStep] = useState<WizardStep>(1);
  const [ipRefs, setIpRefs] = useState<any>(null);
  const [pastJobs, setPastJobs] = useState<any[]>([]);
  const [importFiles, setImportFiles] = useState<string[]>([]);

  const [jobState, setJobState] = useState<any>(null);
  const [editableRows, setEditableRows] = useState<any[]>([]);
  const [dirtyRows, setDirtyRows] = useState(false);

  const [imageSize, setImageSize] = useState<'1K' | '2K' | '4K'>('2K');
  const [candidatesPerCard, setCandidatesPerCard] = useState<number>(2);
  const [concurrency, setConcurrency] = useState<number>(2);
  const [commitMode, setCommitMode] = useState<'overwrite' | 'skip'>('overwrite');

  const [busyMsg, setBusyMsg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [splittingCodes, setSplittingCodes] = useState<Record<string, boolean>>({});
  const [regeneratingCode, setRegeneratingCode] = useState<string | null>(null);
  const [commitResult, setCommitResult] = useState<{
    importedCount: number;
    skippedCount: number;
    cardIds: string[];
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadEnvironment = useCallback(async () => {
    try {
      const [refs, jobsRes] = await Promise.all([api.getBatchIpRefs(), api.listBatchJobs()]);
      setIpRefs(refs);
      setPastJobs(jobsRes.jobs || []);
      setImportFiles(jobsRes.importFiles || []);
      if (refs.defaultImageSize === '1K' || refs.defaultImageSize === '2K' || refs.defaultImageSize === '4K') {
        setImageSize(refs.defaultImageSize);
      }
      if (refs.defaultCandidates) setCandidatesPerCard(refs.defaultCandidates);
      if (refs.defaultConcurrency) setConcurrency(refs.defaultConcurrency);
    } catch (err: any) {
      setErrorMsg(err?.message || '加载批量工坊环境失败');
    }
  }, []);

  useEffect(() => {
    void loadEnvironment();
  }, [loadEnvironment]);

  const syncJobState = useCallback((data: any) => {
    setJobState(data);
    if (Array.isArray(data?.rows)) {
      setEditableRows(data.rows);
      setDirtyRows(false);
    }
  }, []);

  // 轮询正在执行的批量生图任务
  useEffect(() => {
    if (!jobState?.jobId || !jobState?.running) return;
    const timer = setInterval(async () => {
      try {
        const next = await api.getBatchStatus(jobState.jobId);
        setJobState((prev: any) => ({ ...prev, ...next }));
        if (!next.running) {
          void loadEnvironment();
        }
      } catch {
        // ignore transient poll error
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [jobState?.jobId, jobState?.running, loadEnvironment]);

  const handleUploadCsv = async (file: File) => {
    setErrorMsg('');
    setBusyMsg('正在解析 CSV 并校验固定 IP 参考图...');
    setCommitResult(null);
    try {
      const created = await api.parseBatchCsvFile(file);
      const loaded = await api.getBatchStatus(created.jobId);
      syncJobState(loaded);
      void loadEnvironment();
    } catch (err: any) {
      setErrorMsg(err?.message || 'CSV 解析失败');
    } finally {
      setBusyMsg('');
    }
  };

  const handleLoadImportFile = async (fileName: string) => {
    setErrorMsg('');
    setBusyMsg(`正在加载 ${fileName}...`);
    setCommitResult(null);
    try {
      const created = await api.parseBatchImportFile(fileName);
      const loaded = await api.getBatchStatus(created.jobId);
      syncJobState(loaded);
      void loadEnvironment();
    } catch (err: any) {
      setErrorMsg(err?.message || '加载 imports CSV 失败');
    } finally {
      setBusyMsg('');
    }
  };

  const handleResumeJob = async (jobId: string) => {
    setErrorMsg('');
    setBusyMsg(`正在恢复批处理任务 ${jobId}...`);
    setCommitResult(null);
    try {
      const loaded = await api.getBatchStatus(jobId);
      syncJobState(loaded);
      if (loaded.completed > 0 && !loaded.running) {
        setStep(3);
      } else if (loaded.running) {
        setStep(2);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || '恢复任务失败');
    } finally {
      setBusyMsg('');
    }
  };

  const handleSaveRowEdits = async () => {
    if (!jobState?.jobId) return;
    setErrorMsg('');
    setBusyMsg('正在保存行微调...');
    try {
      const updated = await api.updateBatchRows(jobState.jobId, editableRows);
      syncJobState(updated);
    } catch (err: any) {
      setErrorMsg(err?.message || '保存失败');
    } finally {
      setBusyMsg('');
    }
  };

  const handleExpandPrompts = async () => {
    if (!jobState?.jobId) return;
    setErrorMsg('');
    setBusyMsg('正在调用 Gemini 文本模型补全缺失的英文 imagePrompt...');
    try {
      if (dirtyRows) {
        await api.updateBatchRows(jobState.jobId, editableRows);
      }
      const updated = await api.expandBatchPrompts(jobState.jobId);
      syncJobState(updated);
    } catch (err: any) {
      setErrorMsg(err?.message || 'AI 补全 Prompt 失败');
    } finally {
      setBusyMsg('');
    }
  };

  const handleStartGenerate = async (onlyFailed = false) => {
    if (!jobState?.jobId) return;
    setErrorMsg('');
    try {
      if (dirtyRows) {
        await api.updateBatchRows(jobState.jobId, editableRows);
      }
      const rowIds = onlyFailed
        ? (jobState.items || []).filter((i: any) => i.status === 'failed').map((i: any) => i.cardCode)
        : undefined;
      await api.startBatchGenerate({
        jobId: jobState.jobId,
        rowIds,
        candidatesPerCard,
        imageSize,
        concurrency,
      });
      const fresh = await api.getBatchStatus(jobState.jobId);
      setJobState(fresh);
      setStep(2);
    } catch (err: any) {
      setErrorMsg(err?.message || '启动批量生图失败');
    }
  };

  const handleRegenerateSingle = async (cardCode: string) => {
    if (!jobState?.jobId) return;
    setErrorMsg('');
    setRegeneratingCode(cardCode);
    try {
      await api.startBatchGenerate({
        jobId: jobState.jobId,
        rowIds: [cardCode],
        forceRegenerate: true,
        candidatesPerCard,
        imageSize,
        concurrency: 1,
      });
      const fresh = await api.getBatchStatus(jobState.jobId);
      setJobState(fresh);
    } catch (err: any) {
      setErrorMsg(err?.message || `重抽 ${cardCode} 失败`);
    } finally {
      setRegeneratingCode(null);
    }
  };

  const handleSelectCandidate = async (cardCode: string, candidateUrl: string) => {
    if (!jobState?.jobId) return;
    setErrorMsg('');
    try {
      await api.selectBatchCandidate(jobState.jobId, cardCode, candidateUrl);
      const fresh = await api.getBatchStatus(jobState.jobId);
      setJobState(fresh);
    } catch (err: any) {
      setErrorMsg(err?.message || '选定候选图失败');
    }
  };

  const handleSplitCardLayers = async (cardCode: string, selectedCandidateUrl?: string) => {
    if (!jobState?.jobId) return;
    setErrorMsg('');
    setSplittingCodes((prev) => ({ ...prev, [cardCode]: true }));
    try {
      await api.splitBatchCardLayers({
        jobId: jobState.jobId,
        cardCode,
        selectedCandidateUrl,
        imageSize,
      });
      const fresh = await api.getBatchStatus(jobState.jobId);
      setJobState(fresh);
    } catch (err: any) {
      setErrorMsg(err?.message || `${cardCode} 拆层失败`);
    } finally {
      setSplittingCodes((prev) => ({ ...prev, [cardCode]: false }));
    }
  };

  const handleSplitAllCompleted = async () => {
    if (!jobState?.items) return;
    const targets = jobState.items.filter(
      (i: any) => i.status === 'completed' && !(i.layers?.backgroundUrl && i.layers?.subjectUrl)
    );
    for (const item of targets) {
      await handleSplitCardLayers(item.cardCode, item.selectedCandidateUrl);
    }
  };

  const handleCommitBatch = async () => {
    if (!jobState?.jobId) return;
    setErrorMsg('');
    setBusyMsg('正在写入 uploads/ 与 db.json...');
    try {
      const selectedItems = (jobState.items || [])
        .filter((i: any) => i.status === 'completed' && i.candidates?.length > 0)
        .map((i: any) => ({
          cardCode: i.cardCode,
          selectedCandidateUrl: i.selectedCandidateUrl || i.candidates[0]?.url,
        }));

      const res = await api.commitBatchJob({
        jobId: jobState.jobId,
        selectedItems,
        mode: commitMode,
      });
      setCommitResult(res);
      const fresh = await api.getBatchStatus(jobState.jobId);
      setJobState(fresh);
      onCommittedToLibrary();
    } catch (err: any) {
      setErrorMsg(err?.message || '批量入库失败');
    } finally {
      setBusyMsg('');
    }
  };

  const items = jobState?.items || [];
  const completedItems = items.filter((i: any) => i.status === 'completed');
  const missingPromptCount = editableRows.filter((r) => !String(r.imagePrompt || '').trim()).length;

  return (
    <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* 顶部标题与步骤条 */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-neutral-900/70 border border-neutral-800 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500/20 to-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-300">
              <Wand2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-neutral-100 flex items-center gap-2">
                批量生卡工坊
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-cyan-950/70 text-cyan-300 border border-cyan-500/30">
                  Gemini Interactions API
                </span>
              </h1>
              <p className="text-xs text-neutral-400">
                CSV 自适应解析 → 4 大固定 IP 一致性并发出图 → 候选挑图与 2.5D 双层切片 → 一键入库卡片工坊
              </p>
            </div>
          </div>
        </div>

        {/* 4 步进度指示器 */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 1 as WizardStep, label: '1. 导入与校验' },
            { id: 2 as WizardStep, label: '2. 批量生成' },
            { id: 3 as WizardStep, label: '3. 选片与拆层' },
            { id: 4 as WizardStep, label: '4. 一键入库' },
          ].map((s) => (
            <button
              key={s.id}
              onClick={() => setStep(s.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                step === s.id
                  ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                  : 'bg-neutral-950/60 text-neutral-400 border-neutral-800 hover:text-neutral-200'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* 全局错误与进度提示 */}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-500/40 text-rose-200 text-xs flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1">{errorMsg}</div>
          <button onClick={() => setErrorMsg('')} className="text-rose-400 hover:text-rose-200">
            关闭
          </button>
        </div>
      )}
      {busyMsg && (
        <div className="p-3.5 rounded-xl bg-cyan-950/30 border border-cyan-500/30 text-cyan-200 text-xs flex items-center gap-2.5">
          <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
          <span>{busyMsg}</span>
        </div>
      )}

      {/* 固定 IP 参考图与 API Key 就绪状态条 */}
      <div className="bg-neutral-900/50 border border-neutral-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-neutral-200">
            <Sparkles className="w-4 h-4 text-amber-400" />
            固定 IP 纯白底参考图就绪状态 (`managment/data/ip-refs/`)
            {ipRefs && (
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-mono ${
                  ipRefs.allReady
                    ? 'bg-emerald-950/50 text-emerald-300 border border-emerald-500/30'
                    : 'bg-amber-950/50 text-amber-300 border border-amber-500/30'
                }`}
              >
                {ipRefs.readyCount}/{ipRefs.totalCount} 就绪
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-mono flex items-center gap-1.5 border ${
                ipRefs?.apiKeyConfigured
                  ? 'bg-emerald-950/40 text-emerald-300 border-emerald-500/30'
                  : 'bg-amber-950/40 text-amber-300 border-amber-500/30'
              }`}
            >
              <KeyRound className="w-3 h-3" />
              {ipRefs?.apiKeyConfigured ? 'GEMINI_API_KEY 已配置' : '未检测到 GEMINI_API_KEY (请在 managment/.env 配置)'}
            </span>
            <button
              onClick={() => void loadEnvironment()}
              className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              刷新状态
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(ipRefs?.items || []).map((ip: any) => (
            <div
              key={ip.ipId}
              className={`p-3 rounded-xl border flex items-center gap-3 ${
                ip.ready
                  ? 'bg-neutral-950/70 border-emerald-500/30'
                  : 'bg-neutral-950/50 border-amber-500/30'
              }`}
            >
              <div className="w-11 h-11 rounded-lg bg-neutral-900 border border-neutral-800 overflow-hidden flex items-center justify-center shrink-0">
                {ip.ready && ip.previewUrl ? (
                  <img src={ip.previewUrl} alt={ip.zhName} className="w-full h-full object-contain bg-white" />
                ) : (
                  <ImageIcon className="w-5 h-5 text-neutral-600" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full ${ip.ready ? 'bg-emerald-400' : 'bg-amber-400'}`}
                  />
                  <span className="text-xs font-bold text-neutral-100">
                    {ip.zhName} ({ip.enName})
                  </span>
                </div>
                <div className="text-[11px] font-mono text-neutral-400 truncate mt-0.5">
                  {ip.ready ? ip.fileName : `缺少 ${ip.expectedFileName}`}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ======================= STEP 1: 导入与校验 ======================= */}
      {step === 1 && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* CSV 拖拽上传区 */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) void handleUploadCsv(file);
              }}
              onClick={() => fileInputRef.current?.click()}
              className="lg:col-span-2 border-2 border-dashed border-neutral-700 hover:border-cyan-500/60 bg-neutral-900/40 rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-colors"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUploadCsv(f);
                  e.target.value = '';
                }}
              />
              <Upload className="w-8 h-8 text-cyan-400 mb-2" />
              <div className="text-sm font-bold text-neutral-100">
                拖拽或点击上传卡片 CSV 文件 (`LIFE_PACK_cards_2026-11-30.csv`)
              </div>
              <div className="text-xs text-neutral-400 mt-1">
                支持带 BOM 的 UTF-8 中文/英文自适应表头，自动映射角色 `sprout / moko / foxton / molo` 与双角色组合
              </div>
            </div>

            {/* 本地 imports/ 目录与断点续传任务 */}
            <div className="bg-neutral-900/60 border border-neutral-800 rounded-2xl p-4 space-y-3">
              <div className="text-xs font-bold text-neutral-200 flex items-center gap-1.5">
                <FolderOpen className="w-4 h-4 text-cyan-400" />
                快速载入 (`data/imports/` & 历史任务)
              </div>

              {importFiles.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] text-neutral-400">imports/ 目录文件:</div>
                  {importFiles.map((f) => (
                    <button
                      key={f}
                      onClick={() => void handleLoadImportFile(f)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-left text-xs text-cyan-300 font-mono flex items-center justify-between"
                    >
                      <span className="truncate">{f}</span>
                      <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  ))}
                </div>
              )}

              {pastJobs.length > 0 && (
                <div className="space-y-1.5 pt-1 border-t border-neutral-800">
                  <div className="text-[11px] text-neutral-400">断点续传历史批次:</div>
                  <div className="max-h-32 overflow-y-auto space-y-1.5">
                    {pastJobs.slice(0, 6).map((j) => (
                      <button
                        key={j.jobId}
                        onClick={() => void handleResumeJob(j.jobId)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-left flex items-center justify-between"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-mono text-neutral-200 truncate">{j.sourceName}</div>
                          <div className="text-[10px] text-neutral-500">
                            {j.completed}/{j.total} 完成 · {j.failed} 失败
                          </div>
                        </div>
                        <span className="text-[10px] text-cyan-400 shrink-0 ml-2">恢复</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 表格预览与在线微调 */}
          {jobState && (
            <div className="bg-neutral-900/60 border border-neutral-800 rounded-2xl p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-neutral-100">
                    当前批次: <span className="font-mono text-cyan-300">{jobState.jobId}</span> · 共{' '}
                    {editableRows.length} 张卡片
                  </div>
                  {jobState.missingRefs?.length > 0 && (
                    <div className="text-xs text-amber-300 mt-0.5">
                      缺少参考图警告：{jobState.missingRefs.join(', ')}（请放入 `managment/data/ip-refs/` 后再生成）
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {dirtyRows && (
                    <button
                      onClick={() => void handleSaveRowEdits()}
                      className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-100 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Save className="w-3.5 h-3.5" />
                      保存表格修改
                    </button>
                  )}
                  <button
                    onClick={() => void handleExpandPrompts()}
                    disabled={missingPromptCount === 0}
                    className="px-3 py-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/40 disabled:opacity-40 text-violet-200 text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Cpu className="w-3.5 h-3.5" />
                    AI 补全缺失 Prompt ({missingPromptCount})
                  </button>
                  <button
                    onClick={() => setStep(2)}
                    className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 text-neutral-950 font-bold text-xs flex items-center gap-1.5"
                  >
                    下一步：批量生图 →
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto border border-neutral-800 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-neutral-950/90 text-neutral-400 border-b border-neutral-800">
                      <th className="py-2.5 px-3">卡号</th>
                      <th className="py-2.5 px-3">IP 角色</th>
                      <th className="py-2.5 px-3">稀有度</th>
                      <th className="py-2.5 px-3 min-w-[150px]">主标题 & 补刀文案</th>
                      <th className="py-2.5 px-3 min-w-[320px]">英文画面描述 (imagePrompt)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-800/70">
                    {editableRows.map((row, idx) => (
                      <tr key={row.rowId} className="hover:bg-neutral-800/30 align-top">
                        <td className="py-2.5 px-3 font-mono text-cyan-300 whitespace-nowrap">
                          {row.cardCode}
                          {row.missingRefs?.length > 0 && (
                            <div className="text-[10px] text-amber-400 mt-0.5">缺参考图</div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-neutral-200 whitespace-nowrap">
                          {(row.ipIds || []).join(' + ')}
                        </td>
                        <td className="py-2.5 px-3">
                          <select
                            value={row.tier}
                            onChange={(e) => {
                              const next = [...editableRows];
                              next[idx] = { ...row, tier: e.target.value };
                              setEditableRows(next);
                              setDirtyRows(true);
                            }}
                            className="bg-neutral-950 border border-neutral-700 rounded px-2 py-1 text-xs text-neutral-200"
                          >
                            <option value="common">common</option>
                            <option value="advanced">advanced</option>
                            <option value="rare">rare</option>
                          </select>
                        </td>
                        <td className="py-2.5 px-3 space-y-1.5">
                          <input
                            value={row.title}
                            onChange={(e) => {
                              const next = [...editableRows];
                              next[idx] = { ...row, title: e.target.value, taskTitle: e.target.value };
                              setEditableRows(next);
                              setDirtyRows(true);
                            }}
                            className="w-full bg-neutral-950 border border-neutral-800 rounded px-2 py-1 text-xs text-neutral-100 font-semibold"
                          />
                          <input
                            value={row.quote}
                            onChange={(e) => {
                              const next = [...editableRows];
                              next[idx] = { ...row, quote: e.target.value };
                              setEditableRows(next);
                              setDirtyRows(true);
                            }}
                            placeholder="网感补刀短句"
                            className="w-full bg-neutral-950 border border-neutral-800 rounded px-2 py-1 text-[11px] text-neutral-400"
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <textarea
                            rows={2}
                            value={row.imagePrompt || ''}
                            onChange={(e) => {
                              const next = [...editableRows];
                              next[idx] = { ...row, imagePrompt: e.target.value };
                              setEditableRows(next);
                              setDirtyRows(true);
                            }}
                            placeholder="留空可点击上方「AI 补全缺失 Prompt」自动扩写"
                            className="w-full bg-neutral-950 border border-neutral-800 rounded px-2 py-1 text-[11px] text-neutral-200 font-mono"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ======================= STEP 2: 批量生成 ======================= */}
      {step === 2 && (
        <div className="space-y-5">
          {!jobState ? (
            <div className="p-8 text-center bg-neutral-900/50 border border-neutral-800 rounded-2xl text-xs text-neutral-400">
              请先在 Step 1 上传或加载一个卡片 CSV 文件。
            </div>
          ) : (
            <>
              <div className="bg-neutral-900/70 border border-neutral-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-4">
                  <div>
                    <label className="block text-[11px] text-neutral-400 mb-1">出图分辨率</label>
                    <div className="flex gap-1">
                      {(['1K', '2K', '4K'] as const).map((sz) => (
                        <button
                          key={sz}
                          onClick={() => setImageSize(sz)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-mono border ${
                            imageSize === sz
                              ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                              : 'bg-neutral-950 text-neutral-400 border-neutral-800'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-neutral-400 mb-1">每卡候选图数</label>
                    <select
                      value={candidatesPerCard}
                      onChange={(e) => setCandidatesPerCard(Number(e.target.value))}
                      className="bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-1.5 text-xs text-neutral-200"
                    >
                      <option value={1}>1 张</option>
                      <option value={2}>2 张 (推荐)</option>
                      <option value={3}>3 张</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-neutral-400 mb-1">并发队列数</label>
                    <select
                      value={concurrency}
                      onChange={(e) => setConcurrency(Number(e.target.value))}
                      className="bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-1.5 text-xs text-neutral-200"
                    >
                      <option value={1}>1 并发</option>
                      <option value={2}>2 并发 (稳定)</option>
                      <option value={3}>3 并发</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {jobState.failed > 0 && !jobState.running && (
                    <button
                      onClick={() => void handleStartGenerate(true)}
                      className="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-xs font-bold flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      仅重试失败项 ({jobState.failed})
                    </button>
                  )}

                  <button
                    onClick={() => void handleStartGenerate(false)}
                    disabled={jobState.running}
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-50 text-neutral-950 font-bold text-xs flex items-center gap-1.5"
                  >
                    {jobState.running ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        批量生成中 ({jobState.completed}/{jobState.total})...
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" />
                        {jobState.completed > 0 ? '断点续传剩余卡片' : '开始批量生图'}
                      </>
                    )}
                  </button>

                  {completedItems.length > 0 && (
                    <button
                      onClick={() => setStep(3)}
                      className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-100 text-xs font-semibold"
                    >
                      前往选片与拆层 ({completedItems.length}) →
                    </button>
                  )}
                </div>
              </div>

              {/* 实时进度条 */}
              <div className="bg-neutral-900/60 border border-neutral-800 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-neutral-300 font-semibold">
                    任务进度：{jobState.completed} 成功 · {jobState.failed} 失败 · {jobState.pending} 待处理
                  </span>
                  <span className="font-mono text-cyan-300">{jobState.progress || 0}%</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-neutral-950 overflow-hidden border border-neutral-800">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-300"
                    style={{ width: `${jobState.progress || 0}%` }}
                  />
                </div>
              </div>

              {/* 实时生成卡片墙 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {items.map((item: any) => (
                  <div
                    key={item.cardCode}
                    className="bg-neutral-900/60 border border-neutral-800 rounded-2xl p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-mono font-bold text-cyan-300">{item.cardCode}</span>
                        <span className="text-xs font-semibold text-neutral-100 ml-2">{item.title}</span>
                      </div>
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                          item.status === 'completed'
                            ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/30'
                            : item.status === 'running'
                            ? 'bg-cyan-950/60 text-cyan-300 border-cyan-500/30'
                            : item.status === 'failed'
                            ? 'bg-rose-950/60 text-rose-300 border-rose-500/30'
                            : 'bg-neutral-950 text-neutral-400 border-neutral-700'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>

                    {item.error && (
                      <div className="text-[11px] text-rose-300 bg-rose-950/30 border border-rose-500/20 rounded-lg p-2">
                        {item.error}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      {(item.candidates || []).map((cand: any) => (
                        <div
                          key={cand.url}
                          className="aspect-[3/4] rounded-xl overflow-hidden bg-neutral-950 border border-neutral-800"
                        >
                          <img src={cand.url} alt={cand.fileName} className="w-full h-full object-cover" />
                        </div>
                      ))}
                      {(!item.candidates || item.candidates.length === 0) && (
                        <div className="col-span-2 aspect-[3/2] rounded-xl bg-neutral-950/70 border border-neutral-800/80 flex items-center justify-center text-[11px] text-neutral-500">
                          {item.status === 'running' ? '正在调用 Gemini 出图...' : '等待队列处理'}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* ======================= STEP 3: 选片与拆层 ======================= */}
      {step === 3 && (
        <div className="space-y-5">
          {completedItems.length === 0 ? (
            <div className="p-8 text-center bg-neutral-900/50 border border-neutral-800 rounded-2xl text-xs text-neutral-400">
              当前批次暂无已生成的卡片，请先在 Step 2 完成生图。
            </div>
          ) : (
            <>
              <div className="bg-neutral-900/70 border border-neutral-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-neutral-300">
                  已出图 <span className="text-cyan-300 font-bold">{completedItems.length}</span> 张卡片，请为每张卡挑选最佳候选图，并按需生成 2.5D 双层切片。
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    onClick={() => void handleSplitAllCompleted()}
                    className="px-3.5 py-2 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/40 text-violet-200 text-xs font-bold flex items-center gap-1.5"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    一键为未拆卡片生成 2.5D 双层切片
                  </button>
                  <button
                    onClick={() => setStep(4)}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-neutral-950 font-bold text-xs"
                  >
                    下一步：一键入库 →
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {completedItems.map((item: any) => {
                  const chosenUrl = item.selectedCandidateUrl || item.candidates?.[0]?.url;
                  const isSplitting = Boolean(splittingCodes[item.cardCode]);
                  const hasSplit = Boolean(item.layers?.backgroundUrl && item.layers?.subjectUrl);

                  return (
                    <div
                      key={item.cardCode}
                      className="bg-neutral-900/60 border border-neutral-800 rounded-2xl p-4 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-bold text-cyan-300">{item.cardCode}</span>
                            <span className="text-sm font-bold text-neutral-100">{item.title}</span>
                            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-neutral-800 text-neutral-300">
                              {(item.ipIds || []).join(' + ')}
                            </span>
                          </div>
                          <div className="text-xs text-neutral-400 mt-0.5">补刀：{item.quote}</div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => void handleRegenerateSingle(item.cardCode)}
                            disabled={regeneratingCode === item.cardCode}
                            className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs flex items-center gap-1"
                          >
                            {regeneratingCode === item.cardCode ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <RotateCcw className="w-3.5 h-3.5" />
                            )}
                            不满意重抽
                          </button>
                          <button
                            onClick={() => void handleSplitCardLayers(item.cardCode, chosenUrl)}
                            disabled={isSplitting}
                            className="px-3.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 text-xs font-semibold flex items-center gap-1.5"
                          >
                            {isSplitting ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Layers className="w-3.5 h-3.5" />
                            )}
                            {hasSplit ? '重新生成 2.5D 双层切片' : '生成 2.5D 双层切片'}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        {/* 候选图挑选 */}
                        <div className="lg:col-span-6 space-y-2">
                          <div className="text-[11px] font-semibold text-neutral-400">
                            候选图挑选（点击设为采用）
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            {(item.candidates || []).map((cand: any) => {
                              const active = chosenUrl === cand.url;
                              return (
                                <button
                                  key={cand.url}
                                  onClick={() => void handleSelectCandidate(item.cardCode, cand.url)}
                                  className={`relative aspect-[3/4] rounded-xl overflow-hidden border-2 transition-all ${
                                    active
                                      ? 'border-cyan-400 shadow-lg shadow-cyan-500/20'
                                      : 'border-neutral-800 opacity-75 hover:opacity-100'
                                  }`}
                                >
                                  <img src={cand.url} alt={cand.fileName} className="w-full h-full object-cover" />
                                  <div
                                    className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                                      active
                                        ? 'bg-cyan-400 text-neutral-950'
                                        : 'bg-neutral-950/80 text-neutral-300'
                                    }`}
                                  >
                                    {active && <Check className="w-3 h-3" />}
                                    {active ? '已采用' : `v${cand.version}`}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* 2.5D 双层切片预览 */}
                        <div className="lg:col-span-6 space-y-2">
                          <div className="text-[11px] font-semibold text-neutral-400">
                            2.5D 视差双层切片预览 (`background.png` + `subject.png`)
                          </div>
                          {hasSplit ? (
                            <div className="grid grid-cols-2 gap-3">
                              <div className="space-y-1">
                                <div className="aspect-[3/4] rounded-xl overflow-hidden border border-neutral-800 bg-neutral-950">
                                  <img
                                    src={`${item.layers.backgroundUrl}?t=${encodeURIComponent(item.updatedAt || '')}`}
                                    alt="background"
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <div className="text-[10px] text-center font-mono text-neutral-400">
                                  纯净背景层 (Gemini 修补)
                                </div>
                              </div>
                              <div className="space-y-1">
                                <div
                                  className="aspect-[3/4] rounded-xl overflow-hidden border border-neutral-800"
                                  style={{
                                    backgroundImage:
                                      'linear-gradient(45deg, #1f2937 25%, transparent 25%), linear-gradient(-45deg, #1f2937 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1f2937 75%), linear-gradient(-45deg, transparent 75%, #1f2937 75%)',
                                    backgroundSize: '16px 16px',
                                    backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                                    backgroundColor: '#111827',
                                  }}
                                >
                                  <img
                                    src={`${item.layers.subjectUrl}?t=${encodeURIComponent(item.updatedAt || '')}`}
                                    alt="subject"
                                    className="w-full h-full object-contain"
                                  />
                                </div>
                                <div className="text-[10px] text-center font-mono text-neutral-400">
                                  透明主体层 ({item.layers.subjectEngine || 'alpha'})
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="aspect-[3/2] rounded-xl bg-neutral-950/70 border border-dashed border-neutral-800 flex flex-col items-center justify-center text-xs text-neutral-500 p-4 text-center">
                              <Layers className="w-6 h-6 text-neutral-600 mb-1.5" />
                              <div>尚未拆分 2.5D 图层</div>
                              <div className="text-[11px] text-neutral-600 mt-1">
                                点击右上角「生成 2.5D 双层切片」，将自动抹除前景背景洞并抠出透明绒毛主体
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* ======================= STEP 4: 一键入库 ======================= */}
      {step === 4 && (
        <div className="bg-neutral-900/70 border border-neutral-800 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-neutral-100">导入卡片资产库 (`db.json` & `data/uploads/`)</h2>
              <p className="text-xs text-neutral-400 mt-0.5">
                所有选定成片与 2.5D 双层切片将受原子快照保护落盘，100% 兼容 `CardStudioView` 全息预览与 `DigitalPackStudioView` ZIP 导出。
              </p>
            </div>

            <div className="flex items-center gap-3">
              <select
                value={commitMode}
                onChange={(e) => setCommitMode(e.target.value === 'skip' ? 'skip' : 'overwrite')}
                className="bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-xs text-neutral-200"
              >
                <option value="overwrite">同卡号覆盖更新 (推荐)</option>
                <option value="skip">同卡号跳过</option>
              </select>

              <button
                onClick={() => void handleCommitBatch()}
                disabled={completedItems.length === 0}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-500 hover:from-emerald-300 hover:to-cyan-400 disabled:opacity-40 text-neutral-950 font-extrabold text-xs flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                导入卡片资产库 ({completedItems.length} 张)
              </button>
            </div>
          </div>

          {commitResult && (
            <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/40 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-300">
                <CheckCircle2 className="w-5 h-5" />
                批量入库成功：新增/更新 {commitResult.importedCount} 张，跳过 {commitResult.skippedCount} 张
              </div>
              <div className="flex flex-wrap gap-2">
                {commitResult.cardIds.map((cid, idx) => (
                  <button
                    key={cid}
                    onClick={() => onOpenCardStudio(cid)}
                    className="px-3 py-1.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-emerald-500/30 text-xs text-cyan-300 flex items-center gap-1.5"
                  >
                    <span>打开制卡台预览 #{idx + 1}</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            {completedItems.map((item: any) => (
              <div
                key={item.cardCode}
                className="bg-neutral-950/70 border border-neutral-800 rounded-xl p-2 space-y-1.5"
              >
                <div className="aspect-[3/4] rounded-lg overflow-hidden bg-neutral-900">
                  <img
                    src={item.selectedCandidateUrl || item.candidates?.[0]?.url}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="text-[11px] font-mono text-cyan-300 truncate">{item.cardCode}</div>
                <div className="text-xs font-semibold text-neutral-200 truncate">{item.title}</div>
                <div className="text-[10px] text-neutral-500">
                  {item.layers?.subjectUrl ? '✓ 已备 2.5D 双层' : '仅整图 preview'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
