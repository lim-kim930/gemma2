import React, { useRef } from 'react';
import { Box, Check, Cpu, Shield, Upload, X, Zap, LoaderCircle, ArrowRight } from 'lucide-react';
import type { ModelProgress } from '../core/types';

export interface ModelModalProps {
  open: boolean;
  onClose: () => void;
  loaded: boolean;
  state: ModelProgress;
  gpu: string;
  onLoad: (file?: File) => void;
  onUnload: () => void;
  modelInfo: { name: string; size: number; available: boolean } | null;
  file?: File;
  onSelectFile: (file: File) => void;
  pendingAction?: 'generate' | 'appearance' | boolean;
  activeGameName?: string;
  onNotify?: (msg: string) => void;
}

export function ModelModal({
  open,
  onClose,
  loaded,
  state,
  gpu,
  onLoad,
  onUnload,
  modelInfo,
  file,
  onSelectFile,
  pendingAction,
  activeGameName,
  onNotify,
}: ModelModalProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const busy = state.status === 'loading' || state.status === 'generating';

  if (!open) return null;

  const currentFileName = file?.name || (modelInfo?.available ? modelInfo.name : '');
  const currentFileSize = file?.size || (modelInfo?.available ? modelInfo.size : 0);

  const displayTitle = currentFileName
    ? currentFileName
    : modelInfo === null
    ? '正在检测本地模型…'
    : '未选择模型';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section
        className="modal model-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="model-title"
        onClick={e => e.stopPropagation()}
      >
        <button className="modal-close" aria-label="关闭模型设置" onClick={onClose}>
          <X size={19} />
        </button>

        <span className="modal-emblem">
          <Cpu size={28} />
        </span>

        <div className="eyebrow">LOCAL AI RUNTIME</div>
        <h2 id="model-title">把大模型，搬到本机。</h2>
        <p className="modal-lead">
          支持各类参数规格的 LiteRT-LM Gemma 模型（E4B / 12B / 27B 等），通过 WebGPU 在你的显卡上高速本地推理。
        </p>

        <div className="model-facts">
          <div>
            <span>推理设备</span>
            <b>{gpu}</b>
          </div>
          <div>
            <span>运行后端</span>
            <b>LiteRT-LM · WebGPU Artisan</b>
          </div>
          <div>
            <span>模型大小</span>
            <b>{(currentFileSize / 1e9).toFixed(2)} GB</b>
          </div>
        </div>

        <label className="model-file">
          <span>
            <Box size={20} />
            <span>
              {displayTitle}
              <small>
                {file
                  ? '已记住你选择的本地模型 · 刷新自动保持 (点击右侧可更换)'
                  : modelInfo?.available
                  ? '已找到配置的本地模型 · 不会复制或上传'
                  : '请点击右侧【选择文件】选择你的 .litertlm 模型'}
              </small>
            </span>
          </span>
          <button disabled={busy} onClick={() => fileRef.current?.click()}>
            <Upload size={15} />选择文件
          </button>
        </label>
        <input
          ref={fileRef}
          type="file"
          accept=".litertlm"
          hidden
          onChange={e => {
            const f = e.target.files?.[0];
            if (f) {
              if (!f.name.endsWith('.litertlm')) {
                onNotify?.('请选择 .litertlm 模型文件');
                return;
              }
              onSelectFile(f);
            }
          }}
        />

        <div className="model-limit">
          <span>关于模型与端侧推理</span>
          <p>
            基于 Google LiteRT-LM WebGPU 引擎，兼容各种参数规模的 Gemma 系列 .litertlm 模型。纯端侧脱机推理，无需联网与 API Key，你的数据永不离开设备。（注：当前 Web SDK 为文本与结构化推理输入，尚未接入图片视觉编码器）
          </p>
        </div>

        {state.status === 'loading' && (
          <div className="load-progress">
            <div>
              <span>{state.message}</span>
              <b>{Math.round((state.progress ?? 0) * 100)}%</b>
            </div>
            <div className="progress-track">
              <i style={{ width: `${Math.max(2, (state.progress ?? 0) * 100)}%` }} />
            </div>
            <small>首次加载会编译 GPU 计算图，请保持页面打开。</small>
          </div>
        )}

        {state.status === 'error' && (
          <p className="inline-error" role="alert">
            {state.message}
          </p>
        )}

        {loaded ? (
          <>
            <button className="generate-button" onClick={onClose}>
              {activeGameName ? `已就绪，返回${activeGameName}` : '已就绪，开始体验'}
              <Check size={18} />
            </button>
            <button className="geometry-button" onClick={onUnload}>
              卸载模型并释放显存
            </button>
          </>
        ) : state.status === 'loading' ? (
          <button className="geometry-button cancel-loading" onClick={onUnload}>
            取消加载
          </button>
        ) : (
          <button
            className="generate-button"
            disabled={(!file && !modelInfo?.available) || gpu === '不可用' || gpu === '无可用显卡'}
            onClick={() => onLoad(file)}
          >
            <Zap size={18} />
            {pendingAction === 'generate'
              ? '加载模型并生成机关'
              : pendingAction
              ? '加载模型并继续'
              : '加载本地模型'}
            <ArrowRight size={18} />
          </button>
        )}

        <p className="privacy-note">
          <Shield size={12} /> 本地文件 · 本地推理 · 无需 API Key
        </p>
      </section>
    </div>
  );
}
