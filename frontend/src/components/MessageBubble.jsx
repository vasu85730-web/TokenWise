import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Cpu, Clock, Zap } from 'lucide-react';

const MODEL_LABELS = {
  'nvidia/nemotron-3.5-lightning:free': '🟢 Nemotron 3.5 Live',
  'meta-llama/llama-3.1-8b-instruct': '🦙 Llama 3.1 8B',
  'openai/gpt-4o-mini': '🤖 GPT-4o Mini',
  'openai/gpt-4o': '🤖 GPT-4o',
  'anthropic/claude-3.5-sonnet': '🧠 Claude 3.5 Sonnet',
  'anthropic/claude-3-haiku': '🧠 Claude Haiku',
  'google/gemini-pro-1.5': '✨ Gemini 1.5 Pro',
};

function modelDisplayName(model) {
  if (!model) return null;
  return MODEL_LABELS[model] ?? model;
}

function formatTimeOnly(isoStr) {
  if (!isoStr) return '';
  try {
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function formatFullDateTime(isoStr) {
  if (!isoStr) return '';
  try {
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

const markdownComponents = {
  code({ inline, className, children, ...props }) {
    if (inline) {
      return (
        <code
          className="bg-stone-200/70 text-stone-900 px-1.5 py-0.5 rounded text-xs mn"
          {...props}
        >
          {children}
        </code>
      );
    }
    return (
      <div className="relative my-3 rounded-lg overflow-hidden border border-stone-300">
        {className && (
          <div className="bg-stone-100 text-stone-600 text-xs px-3 py-1 border-b border-stone-200 mn select-none">
            {className.replace('language-', '')}
          </div>
        )}
        <pre className="bg-[#14130F] text-stone-100 p-3.5 overflow-x-auto text-xs leading-relaxed mn">
          <code {...props}>{children}</code>
        </pre>
      </div>
    );
  },
  table({ children }) {
    return (
      <div className="overflow-x-auto my-3">
        <table className="min-w-full text-xs border-collapse border border-stone-300">
          {children}
        </table>
      </div>
    );
  },
  th({ children }) {
    return (
      <th className="border border-stone-300 bg-stone-100 px-3 py-1.5 text-left font-semibold text-stone-800">
        {children}
      </th>
    );
  },
  td({ children }) {
    return (
      <td className="border border-stone-300 px-3 py-1.5 text-stone-700">
        {children}
      </td>
    );
  },
  blockquote({ children }) {
    return (
      <blockquote className="border-l-2 border-stone-400 pl-3 my-2 text-stone-600 italic">
        {children}
      </blockquote>
    );
  },
  a({ href, children }) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[#C23A17] underline hover:opacity-80 transition"
      >
        {children}
      </a>
    );
  },
};

export default function MessageBubble({ message, showCursor }) {
  const isUser = message.role === 'user';
  const costInr =
    message.cost_paise != null ? (message.cost_paise / 100).toFixed(4) : null;
  const modelName = modelDisplayName(message.model);
  const timeStr = formatFullDateTime(message.created_at);
  const tokens = message.tokens_used;

  if (isUser) {
    return (
      <div className="flex flex-col items-end gap-1">
        <div className="max-w-[85%] sm:max-w-[75%]">
          <div
            className="px-4 py-3 rounded-2xl rounded-tr-sm text-sm leading-relaxed whitespace-pre-wrap break-words"
            style={{
              background: 'var(--ink)',
              color: 'var(--bg)',
            }}
          >
            {message.content}
          </div>
        </div>
        {timeStr && (
          <span className="text-[10px] mn text-stone-400 pr-1">
            {timeStr}
          </span>
        )}
      </div>
    );
  }

  // Assistant
  return (
    <div className="flex justify-start">
      <div className="max-w-[95%] sm:max-w-[85%]">
        <div
          className="px-4 py-3.5 rounded-2xl rounded-tl-sm text-sm leading-relaxed break-words"
          style={{
            background: '#FBFAF6',
            border: '1px solid var(--ln)',
            color: 'var(--ink)',
            boxShadow: '0 1px 3px rgba(20, 19, 15, 0.05)',
          }}
        >
          {message.content ? (
            <div className="prose prose-sm max-w-none text-stone-900">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={markdownComponents}
              >
                {message.content}
              </ReactMarkdown>
            </div>
          ) : (
            <span style={{ color: 'var(--mu)', fontStyle: 'italic' }}>
              Generating response…
            </span>
          )}
          {showCursor && (
            <span
              className="inline-block w-0.5 h-4 ml-0.5 align-middle animate-pulse"
              style={{ background: 'var(--ac)' }}
            />
          )}
        </div>

        {/* Clear, structured metadata badge row */}
        {(modelName || timeStr || costInr || tokens) && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1.5 pl-1 text-[11px] mn text-stone-500">
            {modelName && (
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium"
                style={{ background: '#EFECE4', color: 'var(--ink)' }}
              >
                <Cpu size={11} style={{ color: 'var(--ac)' }} />
                <span>{modelName}</span>
              </span>
            )}
            {timeStr && (
              <span className="inline-flex items-center gap-1 text-stone-400">
                <Clock size={10} />
                <span>{timeStr}</span>
              </span>
            )}
            {tokens > 0 && (
              <span className="inline-flex items-center gap-1 text-stone-500">
                <Zap size={10} style={{ color: 'var(--ac)' }} />
                <span>{tokens.toLocaleString()} tokens</span>
              </span>
            )}
            {costInr != null && (
              <span className="font-semibold text-stone-700">
                {parseFloat(costInr) > 0 ? `₹${costInr} billed` : 'Free model'}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
