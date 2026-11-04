import { X, Trash2, Clock, Cpu, Zap, ArrowRight, MessageSquare } from 'lucide-react';

const MODEL_LABELS = {
  'nvidia/nemotron-3.5-lightning:free': '🟢 Nemotron 3.5 Live',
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
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return 'Just now';
  }
}

export default function HistoryDrawer({ isOpen, onClose, messages, onClearHistory }) {
  if (!isOpen) return null;

  // Pair up user questions with assistant answers for a clean summary list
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
      if (assistantTurn) i++; // skip paired assistant message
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
              <h3 className="sf text-2xl font-normal tracking-tight">Account Chat History</h3>
              <p className="text-[12px] text-stone-500 font-sans">
                Stored in database for your account
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-500 hover:text-black hover:bg-stone-200 transition"
            title="Close history"
          >
            <X size={20} />
          </button>
        </div>

        {/* Aggregate Stats */}
        <div
          className="grid grid-cols-3 gap-2 px-6 py-3 border-b text-center shrink-0"
          style={{ borderColor: 'var(--ln)', background: '#FFFFFF' }}
        >
          <div className="p-2 rounded-lg" style={{ background: '#F6F3EC' }}>
            <span className="block text-[11px] uppercase tracking-wider text-stone-500 font-sans">
              Requests
            </span>
            <span className="mn text-base font-bold text-stone-900">
              {historyItems.length}
            </span>
          </div>
          <div className="p-2 rounded-lg" style={{ background: '#F6F3EC' }}>
            <span className="block text-[11px] uppercase tracking-wider text-stone-500 font-sans">
              Total Tokens
            </span>
            <span className="mn text-base font-bold text-stone-900">
              {totalTokens.toLocaleString()}
            </span>
          </div>
          <div className="p-2 rounded-lg" style={{ background: '#F6F3EC' }}>
            <span className="block text-[11px] uppercase tracking-wider text-stone-500 font-sans">
              Total Cost
            </span>
            <span className="mn text-base font-bold text-stone-900">
              ₹{(totalCostPaise / 100).toFixed(4)}
            </span>
          </div>
        </div>

        {/* History List */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
          {historyItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-center text-stone-400 gap-2">
              <MessageSquare size={32} className="opacity-40" />
              <p className="text-sm">No chat history recorded for this account yet.</p>
              <p className="text-xs text-stone-400">Send a message to see it tracked here with model and time metrics.</p>
            </div>
          ) : (
            historyItems.map((item, idx) => {
              const label = MODEL_LABELS[item.model] || item.model;
              return (
                <div
                  key={item.id || idx}
                  className="p-4 rounded-xl border transition hover:shadow-sm"
                  style={{
                    background: '#FFFFFF',
                    borderColor: 'var(--ln)',
                  }}
                >
                  {/* Top Bar: Model Badge + Date/Time */}
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium"
                      style={{
                        background: '#F6F3EC',
                        color: 'var(--ink)',
                        border: '1px solid var(--ln)',
                      }}
                    >
                      <Cpu size={12} style={{ color: 'var(--ac)' }} />
                      <span>{label}</span>
                    </span>

                    <span className="mn text-[11px] text-stone-500">
                      {formatDateTime(item.created_at)}
                    </span>
                  </div>

                  {/* Prompt Preview */}
                  <div className="text-sm font-medium text-stone-900 line-clamp-2 mb-1.5">
                    "{item.userPrompt}"
                  </div>

                  {/* Response Preview */}
                  {item.assistantResponse && (
                    <div className="text-xs text-stone-600 line-clamp-2 mb-3 bg-stone-50 p-2 rounded-lg border border-stone-100">
                      {item.assistantResponse}
                    </div>
                  )}

                  {/* Metrics Footer */}
                  <div
                    className="flex items-center justify-between text-[11px] mn pt-2 border-t text-stone-500"
                    style={{ borderColor: 'var(--ln)' }}
                  >
                    <span className="flex items-center gap-1">
                      <Zap size={11} style={{ color: 'var(--ac)' }} />
                      {item.tokens > 0 ? `${item.tokens.toLocaleString()} tokens` : '0 tokens'}
                    </span>
                    <span>
                      {item.cost_paise > 0
                        ? `₹${(item.cost_paise / 100).toFixed(4)} billed`
                        : 'Free tier'}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Actions */}
        {historyItems.length > 0 && (
          <div
            className="px-6 py-3 border-t flex items-center justify-between shrink-0"
            style={{ borderColor: 'var(--ln)', background: '#F6F3EC' }}
          >
            <button
              onClick={onClearHistory}
              className="flex items-center gap-1.5 text-xs text-red-600 hover:text-red-700 font-medium px-2.5 py-1.5 rounded-lg hover:bg-red-50 transition"
              title="Clear all chat history from database"
            >
              <Trash2 size={13} />
              <span>Clear History</span>
            </button>

            <span className="text-[11px] text-stone-500">
              Synced with account database
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
