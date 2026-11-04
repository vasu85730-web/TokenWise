import { useEffect, useRef } from 'react';
import MessageBubble from './MessageBubble.jsx';
import { Sparkles, ArrowRight, Zap, Code, HelpCircle } from 'lucide-react';

const SUGGESTIONS = [
  { label: 'Explain quantum computing simply', icon: Zap },
  { label: 'Write a Python FastAPI SSE streaming endpoint', icon: Code },
  { label: 'How much do I save with Nemotron 3.5 vs GPT-4o?', icon: HelpCircle },
];

export default function ChatWindow({ messages = [], isStreaming = false, onPromptClick }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-6 px-4 py-8 text-center overflow-y-auto">
        <div
          className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0"
          style={{
            background: '#FBFAF6',
            border: '1px solid var(--ln)',
            boxShadow: '0 2px 8px rgba(20, 19, 15, 0.05)',
          }}
        >
          <Sparkles size={24} style={{ color: 'var(--ac)' }} />
        </div>

        <div className="max-w-md mx-auto">
          <h3 className="sf text-3xl font-normal text-stone-900 tracking-tight">
            How can TokenWise help today?
          </h3>
          <p className="text-xs sm:text-sm mt-2 leading-relaxed" style={{ color: 'var(--mu)' }}>
            Send a prompt using any connected model. Usage is metered in real-time. Free tier default: <strong>Nemotron 3.5</strong>.
          </p>
        </div>

        {/* Suggestion Chips */}
        {onPromptClick && (
          <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-2 max-w-xl mx-auto mt-2">
            {SUGGESTIONS.map((sug, i) => {
              const Icon = sug.icon;
              return (
                <button
                  key={i}
                  onClick={() => onPromptClick(sug.label)}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl border text-xs text-stone-700 bg-white hover:bg-stone-50 transition shadow-xs hover:border-stone-400 group text-left"
                  style={{ borderColor: 'var(--ln)' }}
                >
                  <Icon size={13} style={{ color: 'var(--ac)' }} className="shrink-0" />
                  <span className="truncate">{sug.label}</span>
                  <ArrowRight size={11} className="opacity-0 group-hover:opacity-100 transition text-stone-400 shrink-0" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 space-y-4">
      <div className="max-w-3xl mx-auto space-y-4">
        {messages.map((msg, idx) => {
          const isLast = idx === messages.length - 1;
          const showCursor = isLast && isStreaming && msg.role === 'assistant';
          return (
            <MessageBubble key={msg.id || idx} message={msg} showCursor={showCursor} />
          );
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
