import { useEffect, useRef } from 'react';
import MessageBubble from './MessageBubble.jsx';
import { Sparkles } from 'lucide-react';

export default function ChatWindow({ messages, isStreaming }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-5 px-4 text-center">
        <div
          className="w-14 h-14 rounded-2xl flex items-center justify-center"
          style={{
            background: '#FBFAF6',
            border: '1px solid var(--ln)',
            boxShadow: '0 2px 8px rgba(20, 19, 15, 0.05)',
          }}
        >
          <Sparkles size={24} style={{ color: 'var(--ac)' }} />
        </div>
        <div>
          <h3 className="sf text-3xl font-normal text-stone-900 tracking-tight">
            How can TokenWise help today?
          </h3>
          <p className="text-sm mt-1.5 max-w-md mx-auto" style={{ color: 'var(--mu)' }}>
            Send a prompt using any connected model. Usage is metered per token and deducted from your wallet in real time.
          </p>
        </div>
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
            <MessageBubble key={idx} message={msg} showCursor={showCursor} />
          );
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
