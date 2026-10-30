import React, { useState, useMemo } from 'react';
import {
  Activity,
  Brain,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Cpu,
  FileCode,
  MessageSquare,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { ModelCallLog } from '../core/llm/modelBridge';

interface ModelInspectorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  logs: ModelCallLog[];
  onClearLogs: () => void;
  gpu?: string;
  loaded?: boolean;
}

export function ModelInspectorDrawer({
  isOpen,
  onClose,
  logs,
  onClearLogs,
  gpu,
  loaded,
}: ModelInspectorDrawerProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showRawOutput, setShowRawOutput] = useState(false);

  // Default to the first (latest) log if nothing selected or selected log no longer exists
  const activeLog = useMemo(() => {
    if (!logs || logs.length === 0) return null;
    if (selectedId) {
      const found = logs.find(l => l.id === selectedId);
      if (found) return found;
    }
    return logs[0];
  }, [logs, selectedId]);

  if (!isOpen) return null;

  const handleCopy = (text: string, key: string) => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    }
  };

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return `${d.getHours().toString().padStart(2, '0')}:${d
      .getMinutes()
      .toString()
      .padStart(2, '0')}:${d.getSeconds().toString().padStart(2, '0')}`;
  };

  const getTypeLabel = (type: ModelCallLog['type']) => {
    switch (type) {
      case 'generate':
        return '物理结构';
      case 'appearance':
        return '造型意图';
      case 'chat':
      default:
        return '对话推理';
    }
  };

  return (
    <div className="inspector-drawer-backdrop" onClick={onClose}>
      <aside
        className="inspector-drawer-panel"
        role="dialog"
        aria-label="大模型输入输出观测探针"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="drawer-header">
          <div className="drawer-title-group">
            <div className="drawer-icon-wrap">
              <Activity size={18} className="pulse-icon" />
            </div>
            <div>
              <div className="drawer-title-row">
                <h3>大模型观测探针</h3>
                <span className="drawer-count-badge">{logs.length} 条记录</span>
              </div>
              <small className="drawer-subtitle">
                LiteRT-LM 全局统一调用遥测 · {gpu || 'GPU 未知'}
              </small>
            </div>
          </div>
          <div className="drawer-header-actions">
            {logs.length > 0 && (
              <button
                className="drawer-action-btn"
                title="清空当前所有调用日志"
                onClick={onClearLogs}
              >
                <Trash2 size={14} />
                <span>清空</span>
              </button>
            )}
            <button
              className="drawer-close-btn"
              aria-label="关闭观测探针"
              onClick={onClose}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Timeline Tabs */}
        {logs.length > 0 ? (
          <div className="drawer-timeline-bar" role="tablist" aria-label="请求调用时间轴">
            {logs.map((log, index) => {
              const isSelected = activeLog?.id === log.id;
              const isStreaming = log.status === 'streaming';
              return (
                <button
                  key={log.id}
                  role="tab"
                  aria-selected={isSelected}
                  className={`timeline-chip ${isSelected ? 'selected' : ''} ${
                    isStreaming ? 'streaming' : ''
                  }`}
                  onClick={() => setSelectedId(log.id)}
                >
                  <span
                    className={`timeline-status-dot ${log.status}`}
                    title={log.status}
                  />
                  <span className="timeline-title">
                    {index === 0 && <span className="latest-tag">最新</span>}
                    {log.title}
                  </span>
                  <span className="timeline-meta">
                    {log.seconds !== undefined ? `${log.seconds.toFixed(1)}s` : isStreaming ? '推演中' : formatTime(log.timestamp)}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Main Content Area */}
        <div className="drawer-body">
          {!activeLog ? (
            <div className="drawer-empty-state">
              <div className="empty-icon-wrap">
                <Brain size={32} />
              </div>
              <h4>暂无模型调用记录</h4>
              <p>
                在上方 5 款游戏中任选一款发起 AI 操作（如在《谁是卧底》开局发言、在《万物合成》双槽炼卡、或在《赛博当铺》提出质询），实时输入与输出将自动在此呈现。
              </p>
              <div className="empty-status-tag">
                <span className={`status-dot ${loaded ? 'online' : ''}`} />
                {loaded ? '模型已就绪，等待输入…' : '模型尚未就绪，请先加载本地模型'}
              </div>
            </div>
          ) : (
            <div className="log-detail-container">
              {/* Meta bar */}
              <div className="detail-meta-card">
                <div className="meta-left">
                  <span className="meta-tag type-tag">{getTypeLabel(activeLog.type)}</span>
                  <span className={`meta-tag status-tag ${activeLog.status}`}>
                    {activeLog.status === 'streaming'
                      ? '⟳ 正在生成'
                      : activeLog.status === 'success'
                      ? '✓ 推理完成'
                      : activeLog.status === 'cancelled'
                      ? '已取消'
                      : '✕ 执行报错'}
                  </span>
                  <span className="meta-time">
                    <Clock size={12} />
                    {formatTime(activeLog.timestamp)}
                  </span>
                  {activeLog.seconds !== undefined && (
                    <span className="meta-duration">
                      耗时 <b>{activeLog.seconds.toFixed(2)}s</b>
                    </span>
                  )}
                </div>
                <div className="meta-right">
                  {activeLog.enableThinking && (
                    <span className="meta-chip thinking-chip" title="启用了深度推演信道">
                      <Brain size={12} /> Thinking ON
                    </span>
                  )}
                  {activeLog.maxTokens && (
                    <span className="meta-chip" title="Token 预算上限">
                      maxTokens: {activeLog.maxTokens}
                    </span>
                  )}
                  {activeLog.temperature !== undefined && (
                    <span className="meta-chip" title="采样温度 (Temperature)">
                      T: {activeLog.temperature}
                    </span>
                  )}
                  {activeLog.topP !== undefined && (
                    <span className="meta-chip" title="核采样阈值 (Top-P)">
                      top_p: {activeLog.topP}
                    </span>
                  )}
                  {activeLog.topK !== undefined && (
                    <span className="meta-chip" title="Top-K 候选池">
                      top_k: {activeLog.topK}
                    </span>
                  )}
                </div>
              </div>

              {/* Input Section */}
              <section className="drawer-section">
                <div className="section-head">
                  <div className="head-title">
                    <span className="section-dot input-dot" />
                    <b>输入 (Prompt)</b>
                  </div>
                  <button
                    className="copy-btn"
                    onClick={() =>
                      handleCopy(
                        `${activeLog.systemPrompt ? `[System Prompt]\n${activeLog.systemPrompt}\n\n` : ''}[User Prompt]\n${activeLog.prompt}`,
                        'full-input'
                      )
                    }
                  >
                    {copiedKey === 'full-input' ? (
                      <>
                        <Check size={12} /> 已复制完整输入
                      </>
                    ) : (
                      <>
                        <Copy size={12} /> 复制全部输入
                      </>
                    )}
                  </button>
                </div>

                {activeLog.systemPrompt && (
                  <div className="prompt-block system-prompt-block">
                    <div className="block-header">
                      <span>⚙️ 系统人设 / 规则 (System Prompt)</span>
                      <button
                        className="copy-mini-btn"
                        onClick={() => handleCopy(activeLog.systemPrompt!, 'system')}
                      >
                        {copiedKey === 'system' ? <Check size={11} /> : <Copy size={11} />}
                      </button>
                    </div>
                    <pre className="code-content">{activeLog.systemPrompt}</pre>
                  </div>
                )}

                <div className="prompt-block user-prompt-block">
                  <div className="block-header">
                    <span>💬 用户提问 / 场景上下文 (User Prompt)</span>
                    <button
                      className="copy-mini-btn"
                      onClick={() => handleCopy(activeLog.prompt, 'user')}
                    >
                      {copiedKey === 'user' ? <Check size={11} /> : <Copy size={11} />}
                    </button>
                  </div>
                  <pre className="code-content">{activeLog.prompt}</pre>
                </div>
              </section>

              {/* Output Section */}
              <section className="drawer-section">
                <div className="section-head">
                  <div className="head-title">
                    <span className="section-dot output-dot" />
                    <b>输出 (Output)</b>
                  </div>
                  <div className="head-actions">
                    <button
                      className={`toggle-raw-btn ${showRawOutput ? 'active' : ''}`}
                      onClick={() => setShowRawOutput(v => !v)}
                      title="切换原始未经解析的流式文本"
                    >
                      <FileCode size={12} />
                      {showRawOutput ? '收起原始文本' : '查看原始文本'}
                    </button>
                    <button
                      className="copy-btn"
                      onClick={() => handleCopy(activeLog.output, 'full-output')}
                    >
                      {copiedKey === 'full-output' ? (
                        <>
                          <Check size={12} /> 已复制输出
                        </>
                      ) : (
                        <>
                          <Copy size={12} /> 复制输出
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Error Banner */}
                {activeLog.error && (
                  <div className="error-callout">
                    <b>⚠️ 推理异常：</b>
                    <span>{activeLog.error}</span>
                  </div>
                )}

                {/* Raw Output View */}
                {showRawOutput ? (
                  <div className="output-block raw-output-block">
                    <div className="block-header">
                      <span>📄 原始未经解析的文本 (Raw Output)</span>
                      <small>{activeLog.output.length} 字符</small>
                    </div>
                    <pre className="code-content raw-content">
                      {activeLog.output || (activeLog.status === 'streaming' ? '等待首个 Token 到达…' : '（输出为空）')}
                    </pre>
                  </div>
                ) : (
                  <>
                    {/* Thinking stream block */}
                    {activeLog.thinking && (
                      <div className="output-block thinking-block">
                        <div className="block-header thinking-header">
                          <span className="flex items-center gap-1.5">
                            <Brain size={14} className="thinking-brain-icon" />
                            <b>深度推演思考链 (&lt;thought&gt;)</b>
                          </span>
                          <button
                            className="copy-mini-btn"
                            onClick={() => handleCopy(activeLog.thinking!, 'thinking')}
                          >
                            {copiedKey === 'thinking' ? <Check size={11} /> : <Copy size={11} />}
                          </button>
                        </div>
                        <pre className="code-content thinking-content">
                          {activeLog.thinking}
                        </pre>
                      </div>
                    )}

                    {/* Speech / result block */}
                    <div className="output-block speech-block">
                      <div className="block-header">
                        <span>💬 公开输出 / 正文内容</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <small>
                            {activeLog.speech
                              ? activeLog.speech.length
                              : (activeLog.thinking ? 0 : (activeLog.output?.length || 0))} 字符
                          </small>
                          <button
                            className="copy-mini-btn"
                            title="复制正文内容"
                            onClick={() => handleCopy(activeLog.speech || activeLog.output || '', 'speech')}
                          >
                            {copiedKey === 'speech' ? <Check size={11} /> : <Copy size={11} />}
                          </button>
                        </div>
                      </div>
                      <pre className="code-content speech-content">
                        {activeLog.speech ? (
                          activeLog.speech
                        ) : activeLog.thinking ? (
                          activeLog.status === 'streaming' ? (
                            <span className="streaming-cursor">⟳ 正在深度推演思考中（尚未输出公开发言）…</span>
                          ) : (
                            <span style={{ color: '#fbbf24' }}>
                              ⚠️ 模型在思考链阶段已结束（未在 &lt;thought&gt; 标签外部输出独立正文，游戏已智能兜底提取台词）
                            </span>
                          )
                        ) : (
                          activeLog.output || (
                            activeLog.status === 'streaming' ? (
                              <span className="streaming-cursor">⟳ 正在生成中…</span>
                            ) : (
                              '（暂无输出内容）'
                            )
                          )
                        )}
                      </pre>
                    </div>
                  </>
                )}
              </section>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
