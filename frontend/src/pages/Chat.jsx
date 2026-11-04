import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import client from '../api/client.js';
import ChatWindow from '../components/ChatWindow.jsx';
import ModelSelector from '../components/ModelSelector.jsx';
import WalletBadge from '../components/WalletBadge.jsx';
import TopUpModal from '../components/TopUpModal.jsx';
import HistoryDrawer from '../components/HistoryDrawer.jsx';
import { LogOut, Send, Plus, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Chat() {
  const { token, user, logout } = useAuth();
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [selectedModel, setSelectedModel] = useState('auto');
  const [balancePaise, setBalancePaise] = useState(0);
  const [showTopUp, setShowTopUp] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const textareaRef = useRef(null);

  const accountEmail = user?.email || user?.sub || '';

  // 1. Fetch wallet balance
  const fetchBalance = useCallback(async () => {
    try {
      const res = await client.get('/wallet/balance');
      setBalancePaise(res.data.balance_paise ?? res.data.balance ?? 0);
    } catch {
      // Silently fail — balance stays at last known value
    }
  }, []);

  // 2. Fetch stored chat history for this specific account
  const fetchChatHistory = useCallback(async () => {
    if (!accountEmail) return;
    try {
      const res = await client.get('/chat/history');
      if (Array.isArray(res.data) && res.data.length > 0) {
        const formatted = res.data.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          model: m.model_used,
          tokens_used: m.tokens_used,
          cost_paise: m.cost_paise,
          created_at: m.created_at,
        }));
        setMessages(formatted);
        localStorage.setItem(`tw_history_${accountEmail}`, JSON.stringify(formatted));
        return;
      }
    } catch (err) {
      console.warn('Backend history fetch failed, using local cache', err);
    }

    // Fallback: restore from account-scoped cache if serverless DB cold-started
    try {
      const cached = JSON.parse(localStorage.getItem(`tw_history_${accountEmail}`) || '[]');
      if (Array.isArray(cached) && cached.length > 0) {
        setMessages(cached);
      }
    } catch {}
  }, [accountEmail]);

  useEffect(() => {
    fetchBalance();
    fetchChatHistory();
  }, [fetchBalance, fetchChatHistory]);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 180) + 'px';
  }, [inputText]);

  const startNewChat = () => {
    if (isStreaming) return;
    // Don't wipe the DB history; start a fresh conversation screen
    setMessages([]);
    setInputText('');
  };

  const handleClearHistory = async () => {
    try {
      await client.delete('/chat/history');
    } catch (err) {
      console.warn('Failed to delete history on backend', err);
    }
    setMessages([]);
    if (accountEmail) {
      localStorage.removeItem(`tw_history_${accountEmail}`);
    }
    setShowHistory(false);
  };

  const handleSend = async () => {
    const text = inputText.trim();
    if (!text || isStreaming) return;

    setInputText('');
    const nowIso = new Date().toISOString();

    const userMsg = {
      role: 'user',
      content: text,
      model: null,
      cost_paise: null,
      created_at: nowIso,
      tokens_used: 0,
    };
    const assistantMsg = {
      role: 'assistant',
      content: '',
      model: null,
      cost_paise: null,
      created_at: nowIso,
      tokens_used: 0,
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setIsStreaming(true);

    const history = [...messages, userMsg].map((m) => ({
      role: m.role,
      content: m.content,
    }));

    try {
      const response = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          prompt: text,
          model: selectedModel === 'auto' ? null : selectedModel,
          chat_history: history.slice(0, -1),
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.detail || `HTTP ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop();

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const raw = line.slice(6).trim();
          if (!raw || raw === '[DONE]') continue;

          let evt;
          try {
            evt = JSON.parse(raw);
          } catch {
            continue;
          }

          if (evt.type === 'token') {
            setMessages((prev) => {
              const next = [...prev];
              const last = { ...next[next.length - 1] };
              last.content += evt.content ?? evt.token ?? '';
              next[next.length - 1] = last;
              return next;
            });
          } else if (evt.type === 'model_info') {
            setMessages((prev) => {
              const next = [...prev];
              const last = { ...next[next.length - 1] };
              last.model = evt.model;
              next[next.length - 1] = last;
              return next;
            });
          } else if (evt.type === 'done') {
            if (evt.balance_paise !== undefined) {
              setBalancePaise(evt.balance_paise);
            }
            setMessages((prev) => {
              const next = [...prev];
              const last = { ...next[next.length - 1] };
              if (evt.cost_paise !== undefined) last.cost_paise = evt.cost_paise;
              if (evt.model) last.model = evt.model;
              if (evt.usage) last.tokens_used = evt.usage.total_tokens ?? 0;
              last.created_at = new Date().toISOString();
              next[next.length - 1] = last;

              // Save to persistent per-account cache
              if (accountEmail) {
                try {
                  localStorage.setItem(`tw_history_${accountEmail}`, JSON.stringify(next));
                } catch {}
              }
              return next;
            });
          } else if (evt.type === 'error') {
            setMessages((prev) => {
              const next = [...prev];
              const last = { ...next[next.length - 1] };
              last.content = `⚠️ Error: ${evt.detail || evt.message || 'Something went wrong.'}`;
              last.isError = true;
              next[next.length - 1] = last;
              return next;
            });
          }
        }
      }
    } catch (err) {
      setMessages((prev) => {
        const next = [...prev];
        const last = { ...next[next.length - 1] };
        last.content = `⚠️ Error: ${err.message || 'Failed to connect. Is the backend running?'}`;
        last.isError = true;
        next[next.length - 1] = last;
        return next;
      });
    } finally {
      setIsStreaming(false);
      fetchBalance();
      // Ensure the complete updated history is saved for this specific account
      setMessages((current) => {
        if (accountEmail && current.length > 0) {
          try {
            localStorage.setItem(`tw_history_${accountEmail}`, JSON.stringify(current));
          } catch {}
        }
        return current;
      });
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const totalUserTurns = messages.filter((m) => m.role === 'user').length;

  return (
    <div className="flex flex-col h-screen overflow-hidden p" style={{ background: 'var(--bg)' }}>
      {/* ── Header ── */}
      <header
        className="flex items-center justify-between px-6 py-3 shrink-0"
        style={{
          background: '#FBFAF6',
          borderBottom: '1px solid var(--ln)',
        }}
      >
        <div className="flex items-center gap-3 sm:gap-4">
          <Link
            to="/"
            className="flex items-center gap-2 text-inherit no-underline"
            title="Go to Landing Page"
          >
            <i
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                background: '#E4583A',
                display: 'inline-block',
              }}
            />
            <span className="sf text-2xl tracking-tight">TokenWise</span>
          </Link>

          {/* New Chat */}
          <button
            onClick={startNewChat}
            title="New Chat"
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md border transition hover:bg-stone-100"
            style={{
              borderColor: 'var(--ln)',
              background: '#F6F3EC',
              color: 'var(--ink)',
            }}
          >
            <Plus size={14} />
            <span className="hidden sm:inline font-medium">New chat</span>
          </button>

          {/* Account Chat History Toggle */}
          <button
            onClick={() => setShowHistory(true)}
            title="View chat history for this account"
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md border transition hover:bg-stone-100"
            style={{
              borderColor: 'var(--ln)',
              background: '#F6F3EC',
              color: 'var(--ink)',
            }}
          >
            <Clock size={13} style={{ color: 'var(--ac)' }} />
            <span className="font-medium hidden sm:inline">History</span>
            {totalUserTurns > 0 && (
              <span
                className="px-1.5 py-0.2 rounded-full text-[10px] mn font-bold"
                style={{ background: 'var(--ink)', color: 'var(--bg)' }}
              >
                {totalUserTurns}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <ModelSelector selected={selectedModel} onChange={setSelectedModel} />
          <WalletBadge balancePaise={balancePaise} onTopUp={() => setShowTopUp(true)} />
          <button
            onClick={logout}
            title="Logout"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition hover:opacity-80"
            style={{
              borderColor: 'var(--ln)',
              background: '#FBFAF6',
              color: 'var(--mu)',
            }}
          >
            <LogOut size={13} />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      {/* ── Chat messages container ── */}
      <ChatWindow messages={messages} isStreaming={isStreaming} />

      {/* ── Input bar ── */}
      <div
        className="shrink-0 px-4 py-4"
        style={{
          background: 'var(--bg)',
          borderTop: '1px solid var(--ln)',
        }}
      >
        {balancePaise < 10 && balancePaise > 0 && (
          <p className="text-xs mb-2 text-center" style={{ color: 'var(--ac)' }}>
            ⚠️ Low balance! Please{' '}
            <button onClick={() => setShowTopUp(true)} className="underline font-semibold">
              top up
            </button>{' '}
            to continue chatting.
          </p>
        )}

        <div className="max-w-3xl mx-auto">
          <div
            className="flex items-end gap-2 p-2 rounded-2xl transition"
            style={{
              background: '#FBFAF6',
              border: '1px solid var(--ln)',
              boxShadow: '0 2px 12px rgba(20, 19, 15, 0.05)',
            }}
          >
            <textarea
              ref={textareaRef}
              rows={1}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask anything… (Enter to send, Shift+Enter for newline)"
              disabled={isStreaming}
              className="flex-1 resize-none overflow-y-auto px-3 py-2 bg-transparent text-sm focus:outline-none leading-relaxed"
              style={{
                color: 'var(--ink)',
                maxHeight: '180px',
              }}
            />
            <button
              onClick={handleSend}
              disabled={isStreaming || !inputText.trim()}
              className="shrink-0 w-10 h-10 rounded-xl flex items-center justify-center transition disabled:opacity-40"
              style={{
                background: 'var(--ink)',
                color: 'var(--bg)',
              }}
              title="Send"
            >
              {isStreaming ? (
                <span className="w-4 h-4 border-2 border-stone-300 border-t-white rounded-full animate-spin" />
              ) : (
                <Send size={16} />
              )}
            </button>
          </div>
          <div
            className="flex justify-between items-center text-[11px] mt-2 px-2"
            style={{ color: 'var(--mu)' }}
          >
            <span>Account: {accountEmail || 'Guest'}</span>
            <span>All turns saved in database</span>
          </div>
        </div>
      </div>

      {/* ── Top-up modal ── */}
      {showTopUp && (
        <TopUpModal
          onClose={() => setShowTopUp(false)}
          onSuccess={(newBalance) => {
            setBalancePaise(newBalance);
            setShowTopUp(false);
          }}
        />
      )}

      {/* ── Chat history drawer ── */}
      <HistoryDrawer
        isOpen={showHistory}
        onClose={() => setShowHistory(false)}
        messages={messages}
        onClearHistory={handleClearHistory}
      />
    </div>
  );
}
