import { useState } from 'react';
import { X, Trash2, Clock, Cpu, Zap, MessageSquare, Plus, CheckCircle2, ChevronRight, BarChart2 } from 'lucide-react';

const MODEL_LABELS = {
  'nvidia/nemotron-3.5-lightning:free': '🟢 Nemotron 3.5 Live',
  'nvidia/nemotron-3.5-super-vl:free': '🟢 Nemotron 3.5 Super VL',
  'meta-llama/llama-3.1-8b-instruct': '🦙 Llama 3.1 8B',
  'openai/gpt-4o-mini': '🤖 GPT-4o Mini',
  'openai/gpt-4o': '🤖 GPT-4o',
  'anthropic/claude-3.5-sonnet': '🧠 Claude 3.5 Sonnet',
  'anthropic/claude-3-haiku': '🧠 Claude Haiku',
  'google/gemini-pro-1.5': '✨ Gemini 1.5 Pro',
};

function formatDateTime(isoStr) {
  if (!isoStr) return 'Just now';
  try {
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return 'Just now';
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return 'Just now';
  }
}

export default function HistoryDrawer({
  isOpen,
  onClose,
  sessions = [],
  activeSessionId,
  onSelectSession,
  onNewSession,
  onDeleteSession,
  messages = [],
  onClearHistory,
  onOpenAnalytics,
}) {
  const [activeTab, setActiveTab] = useState('threads'); // 'threads' | 'ledger'

  if (!isOpen) return null;

  // Pair up user questions with assistant answers for a clean message ledger
  const historyItems = [];
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    if (m.role === 'user') {
      const assistantTurn = messages[i + 1]?.role === 'assistant' ? messages[i + 1] : null;
      historyItems.unshift({
        id: m.id || `turn-${i}`,
        userPrompt: m.content,
        assistantResponse: assistantTurn?.content || '',
        model: assistantTurn?.model || m.model || 'auto',
        tokens: assistantTurn?.tokens_used || 0,
        cost_paise: assistantTurn?.cost_paise || 0,
        created_at: m.created_at || assistantTurn?.created_at || '',
      });
      if (assistantTurn) i++;
    }
  }

  const totalTokens = historyItems.reduce((acc, it) => acc + (it.tokens || 0), 0);
  const totalCostPaise = historyItems.reduce((acc, it) => acc + (it.cost_paise || 0), 0);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      style={{ backgroundColor: 'rgba(20, 19, 15, 0.45)', backdropFilter: 'blur(3px)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-lg h-full flex flex-col shadow-2xl transition-transform animate-in slide-in-from-right"
        style={{
          background: '#FBFAF6',
          borderLeft: '1px solid var(--ln)',
          color: 'var(--ink)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-4 border-b shrink-0"
          style={{ borderColor: 'var(--ln)', background: '#F6F3EC' }}
        >
          <div className="flex items-center gap-2.5">
            <Clock size={19} style={{ color: 'var(--ac)' }} />
            <div>
              <h3 className="sf text-2xl font-normal tracking-tight">Conversations & History</h3>
              <p className="text-[12px] text-stone-500 font-sans">
                Per-account threads and database token ledger
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-500 hover:text-black hover:bg-stone-200 transition"
            title="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Tab Switcher */}
        <div
          className="flex items-center justify-between px-6 py-2 border-b bg-white shrink-0"
          style={{ borderColor: 'var(--ln)' }}
        >
          <div className="flex gap-2">
            <button
              onClick={() => setActiveTab('threads')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                activeTab === 'threads'
                  ? 'bg-stone-900 text-white'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              Threads ({sessions.length})
            </button>
            <button
              onClick={() => setActiveTab('ledger')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                activeTab === 'ledger'
                  ? 'bg-stone-900 text-white'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              Turn Ledger ({historyItems.length})
            </button>
          </div>

          <button
            onClick={() => {
              onNewSession();
              onClose();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-white transition hover:opacity-90"
            style={{ background: 'var(--ac)' }}
            title="Start fresh conversation"
          >
            <Plus size={13} />
            <span>New Chat</span>
          </button>
        </div>

        {/* TAB 1: THREADS */}
        {activeTab === 'threads' && (
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-2.5">
            {sessions.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-52 text-center text-stone-400 gap-2">
                <MessageSquare size={32} className="opacity-40" />
                <p className="text-sm font-medium">No conversation threads yet.</p>
                <p className="text-xs text-stone-400">Click &ldquo;New Chat&rdquo; or start typing to begin a thread.</p>
              </div>
            ) : (
              sessions.map((session) => {
                const isActive = session.session_id === activeSessionId;
                const modelLabel = MODEL_LABELS[session.last_model] || session.last_model || 'Nemotron 3.5';

                return (
                  <div
                    key={session.session_id}
                    onClick={() => {
                      onSelectSession(session.session_id);
                      onClose();
                    }}
                    className={`p-3.5 rounded-xl border cursor-pointer transition flex items-center justify-between group ${
                      isActive
                        ? 'border-orange-300 shadow-sm'
                        : 'border-stone-200 hover:border-stone-300 bg-white'
                    }`}
                    style={{
                      background: isActive ? '#FFF7F2' : '#FFFFFF',
                    }}
                  >
                    <div className="flex items-start gap-3 min-w-0 pr-2">
                      <div className="mt-0.5 shrink-0">
                        {isActive ? (
                          <CheckCircle2 size={16} style={{ color: 'var(--ac)' }} />
                        ) : (
                          <MessageSquare size={16} className="text-stone-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-stone-900 truncate">
                          {session.title || 'Untitled Conversation'}
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-[11px] text-stone-500 font-sans">
                          <span>{formatDateTime(session.created_at)}</span>
                          <span>&bull;</span>
                          <span className="font-mono">{session.message_count || 1} msgs</span>
                          <span>&bull;</span>
                          <span className="truncate max-w-[110px] text-stone-600">{modelLabel}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirm(`Delete thread "${session.title || 'Untitled'}"?`)) {
                            onDeleteSession(session.session_id);
                          }
                        }}
                        className="p-1.5 rounded-md text-stone-400 hover:text-red-600 hover:bg-stone-100 transition opacity-80 group-hover:opacity-100"
                        title="Delete this thread"
                      >
                        <Trash2 size={14} />
                      </button>
                      <ChevronRight size={14} className="text-stone-300" />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 2: TURN LEDGER */}
        {activeTab === 'ledger' && (
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
            {/* Aggregate Stats */}
            <div
              className="grid grid-cols-3 gap-2 p-3 rounded-xl border text-center bg-white mb-2"
              style={{ borderColor: 'var(--ln)' }}
            >
              <div>
                <span className="block text-[10px] uppercase text-stone-400 font-sans">Requests</span>
                <span className="mn text-sm font-bold text-stone-800">{historyItems.length}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-stone-400 font-sans">Tokens</span>
                <span className="mn text-sm font-bold text-stone-800">{totalTokens.toLocaleString()}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-stone-400 font-sans">Total Billed</span>
                <span className="mn text-sm font-bold text-stone-800">₹{(totalCostPaise / 100).toFixed(3)}</span>
              </div>
            </div>

            {historyItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-40 text-center text-stone-400 gap-2">
                <p className="text-sm">No turn entries recorded yet.</p>
              </div>
            ) : (
              historyItems.map((item, idx) => {
                const label = MODEL_LABELS[item.model] || item.model;
                return (
                  <div
                    key={item.id || idx}
                    className="p-3.5 rounded-xl border bg-white transition"
                    style={{ borderColor: 'var(--ln)' }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium bg-stone-100 text-stone-700">
                        <Cpu size={11} style={{ color: 'var(--ac)' }} />
                        <span>{label}</span>
                      </span>
                      <span className="mn text-[11px] text-stone-400">{formatDateTime(item.created_at)}</span>
                    </div>

                    <div className="text-xs font-semibold text-stone-800 line-clamp-2 mb-1">
                      &ldquo;{item.userPrompt}&rdquo;
                    </div>

                    {item.assistantResponse && (
                      <div className="text-[11px] text-stone-600 line-clamp-2 p-2 rounded bg-stone-50 border border-stone-100 font-sans mb-2">
                        {item.assistantResponse}
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[11px] mn pt-1.5 border-t border-stone-100 text-stone-500">
                      <span className="flex items-center gap-1">
                        <Zap size={11} style={{ color: 'var(--ac)' }} />
                        {item.tokens > 0 ? `${item.tokens.toLocaleString()} tokens` : '0 tok'}
                      </span>
                      <span>
                        {item.cost_paise > 0 ? `₹${(item.cost_paise / 100).toFixed(4)}` : 'Free Tier'}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Footer Actions */}
        <div
          className="px-6 py-3 border-t flex items-center justify-between shrink-0"
          style={{ borderColor: 'var(--ln)', background: '#F6F3EC' }}
        >
          {onOpenAnalytics && (
            <button
              onClick={() => {
                onClose();
                onOpenAnalytics();
              }}
              className="flex items-center gap-1.5 text-xs font-semibold text-stone-800 hover:text-black px-2.5 py-1.5 rounded-lg hover:bg-stone-200 transition"
            >
              <BarChart2 size={13} style={{ color: 'var(--ac)' }} />
              <span>View Analytics & Savings</span>
            </button>
          )}

          {activeTab === 'ledger' && historyItems.length > 0 && (
            <button
              onClick={onClearHistory}
              className="flex items-center gap-1 text-xs text-red-600 hover:text-red-700 font-medium px-2 py-1 rounded hover:bg-red-50 transition"
              title="Clear all stored turns"
            >
              <Trash2 size={12} />
              <span>Clear All</span>
            </button>
          )}

          <span className="text-[11px] text-stone-400 font-sans">
            Synced with DB
          </span>
        </div>
      </div>
    </div>
  );
}
