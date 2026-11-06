import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import client from '../api/client.js';
import ChatWindow from '../components/ChatWindow.jsx';
import ModelSelector from '../components/ModelSelector.jsx';
import WalletBadge from '../components/WalletBadge.jsx';
import TopUpModal from '../components/TopUpModal.jsx';
import HistoryDrawer from '../components/HistoryDrawer.jsx';
import AnalyticsModal from '../components/AnalyticsModal.jsx';
import KeyModal from '../components/KeyModal.jsx';
import {
  LogOut,
  Send,
  Plus,
  Clock,
  TrendingUp,
  MessageSquare,
  Trash2,
  Menu,
  ChevronLeft,
  Key,
} from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Chat() {
  const { token, user, logout } = useAuth();
  const accountEmail = user?.email || user?.sub || '';

  // Active conversation thread state
  const [activeSessionId, setActiveSessionId] = useState(() => {
    return localStorage.getItem(`tw_active_session_${accountEmail}`) || `s_${Date.now()}`;
  });
  const [sessions, setSessions] = useState([]);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [selectedModel, setSelectedModel] = useState('auto');
  const [balancePaise, setBalancePaise] = useState(0);

  // Modals & Panels
  const [showTopUp, setShowTopUp] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [hasCustomKey, setHasCustomKey] = useState(() => {
    return Boolean(localStorage.getItem('tw_custom_openrouter_key'));
  });

  const textareaRef = useRef(null);

  // 1. Fetch wallet balance
  const fetchBalance = useCallback(async () => {
    try {
      const res = await client.get('/wallet/balance');
      setBalancePaise(res.data.balance_paise ?? res.data.balance ?? 0);
    } catch {
      // Silently fail
    }
  }, []);

  // 2. Fetch conversation sessions
  const fetchSessions = useCallback(async () => {
    if (!accountEmail) return [];
    try {
      const res = await client.get('/chat/sessions');
      if (Array.isArray(res.data) && res.data.length > 0) {
        setSessions(res.data);
        localStorage.setItem(`tw_sessions_${accountEmail}`, JSON.stringify(res.data));
        return res.data;
      }
    } catch (err) {
      console.warn('Backend sessions fetch failed, using local cache', err);
    }

    try {
      const cached = JSON.parse(localStorage.getItem(`tw_sessions_${accountEmail}`) || '[]');
      if (Array.isArray(cached) && cached.length > 0) {
        setSessions(cached);
        return cached;
      }
    } catch {}
    return [];
  }, [accountEmail]);

  // 3. Fetch messages for a specific session
  const fetchSessionMessages = useCallback(async (sessionId) => {
    if (!accountEmail || !sessionId) return;
    try {
      const res = await client.get(`/chat/history?session_id=${sessionId}`);
      if (Array.isArray(res.data) && res.data.length > 0) {
        const formatted = res.data.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          model: m.model_used,
          tokens_used: m.tokens_used,
          cost_paise: m.cost_paise,
          created_at: m.created_at,
          session_id: m.session_id || sessionId,
        }));
        setMessages(formatted);
        localStorage.setItem(`tw_msgs_${accountEmail}_${sessionId}`, JSON.stringify(formatted));
        return;
      }
    } catch (err) {
      console.warn(`Failed to fetch history for ${sessionId}, checking local cache`, err);
    }

    // Fallback: local cache for this session
    try {
      const cached = JSON.parse(localStorage.getItem(`tw_msgs_${accountEmail}_${sessionId}`) || '[]');
      if (Array.isArray(cached)) {
        setMessages(cached);
      }
    } catch {}
  }, [accountEmail]);

  // Initial load effect — runs only on accountEmail change
  useEffect(() => {
    fetchBalance();
    fetchSessions().then((loadedSessions) => {
      const stored = localStorage.getItem(`tw_active_session_${accountEmail}`);
      let targetId = stored;
      if (!targetId && loadedSessions && loadedSessions.length > 0) {
        targetId = loadedSessions[0].session_id;
      }
      if (!targetId) {
        targetId = `s_${Date.now()}`;
      }
      setActiveSessionId(targetId);
      fetchSessionMessages(targetId);
    });
  }, [accountEmail, fetchBalance, fetchSessions, fetchSessionMessages]);

  // Save active session ID
  useEffect(() => {
    if (accountEmail && activeSessionId) {
      localStorage.setItem(`tw_active_session_${accountEmail}`, activeSessionId);
    }
  }, [accountEmail, activeSessionId]);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 180) + 'px';
  }, [inputText]);

  // Start new conversation thread
  const startNewChat = () => {
    if (isStreaming) return;

    // If current conversation is already blank, simply focus textarea
    if (messages.length === 0) {
      textareaRef.current?.focus();
      return;
    }

    const newId = `s_${Date.now()}`;
    setActiveSessionId(newId);
    setMessages([]);
    setInputText('');

    const newSession = {
      session_id: newId,
      title: 'New Conversation',
      created_at: new Date().toISOString(),
      message_count: 0,
      last_model: selectedModel,
    };
    setSessions((prev) => [newSession, ...prev]);
    if (accountEmail) {
      localStorage.setItem(`tw_active_session_${accountEmail}`, newId);
    }
    textareaRef.current?.focus();
  };

  // Switch to an existing thread
  const switchSession = (sessionId) => {
    if (isStreaming || sessionId === activeSessionId) return;

    // Clean up empty placeholder session if switching away before sending anything
    if (messages.length === 0) {
      setSessions((prev) => prev.filter((s) => s.session_id !== activeSessionId || s.message_count > 0));
    }

    setActiveSessionId(sessionId);
    fetchSessionMessages(sessionId);
  };

  // Delete a specific conversation thread
  const handleDeleteSession = async (sessionId) => {
    try {
      await client.delete(`/chat/history?session_id=${sessionId}`);
    } catch (err) {
      console.warn(`Failed to delete session ${sessionId} on backend`, err);
    }

    const updated = sessions.filter((s) => s.session_id !== sessionId);
    setSessions(updated);
    if (accountEmail) {
      localStorage.setItem(`tw_sessions_${accountEmail}`, JSON.stringify(updated));
      localStorage.removeItem(`tw_msgs_${accountEmail}_${sessionId}`);
    }

    if (activeSessionId === sessionId) {
      if (updated.length > 0) {
        switchSession(updated[0].session_id);
      } else {
        startNewChat();
      }
    }
  };

  // Clear all history
  const handleClearAllHistory = async () => {
    try {
      await client.delete('/chat/history');
    } catch (err) {
      console.warn('Failed to clear all history on backend', err);
    }
    setMessages([]);
    setSessions([]);
    if (accountEmail) {
      localStorage.removeItem(`tw_sessions_${accountEmail}`);
    }
    startNewChat();
    setShowHistory(false);
  };

  // Send message
  const handleSend = async () => {
    const text = inputText.trim();
    if (!text || isStreaming) return;

    setInputText('');
    const nowIso = new Date().toISOString();
    const currentSessionId = activeSessionId || `s_${Date.now()}`;

    const userMsg = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: text,
      model: null,
      cost_paise: null,
      created_at: nowIso,
      tokens_used: 0,
      session_id: currentSessionId,
    };
    const assistantMsg = {
      id: `a_${Date.now()}`,
      role: 'assistant',
      content: '',
      model: null,
      cost_paise: null,
      created_at: nowIso,
      tokens_used: 0,
      session_id: currentSessionId,
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setIsStreaming(true);

    // Update or create session entry with prompt preview title
    setSessions((prev) => {
      const idx = prev.findIndex((s) => s.session_id === currentSessionId);
      const titleSnippet = text.length > 40 ? text.slice(0, 40) + '...' : text;
      if (idx !== -1) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          title: next[idx].title === 'New Conversation' ? titleSnippet : next[idx].title,
          message_count: (next[idx].message_count || 0) + 2,
          last_model: selectedModel,
        };
        if (accountEmail) {
          localStorage.setItem(`tw_sessions_${accountEmail}`, JSON.stringify(next));
        }
        return next;
      } else {
        const newEntry = {
          session_id: currentSessionId,
          title: titleSnippet,
          created_at: nowIso,
          message_count: 2,
          last_model: selectedModel,
        };
        const next = [newEntry, ...prev];
        if (accountEmail) {
          localStorage.setItem(`tw_sessions_${accountEmail}`, JSON.stringify(next));
        }
        return next;
      }
    });

    // Clean prior message history for LLM (filter errors and empty messages)
    const history = messages
      .filter((m) => !m.isError && m.content)
      .map((m) => ({
        role: m.role,
        content: m.content,
      }));

    try {
      const customKey = localStorage.getItem('tw_custom_openrouter_key') || '';
      const reqHeaders = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      };
      if (customKey.trim()) {
        reqHeaders['X-OpenRouter-Key'] = customKey.trim();
      }

      const response = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: reqHeaders,
        body: JSON.stringify({
          prompt: text,
          session_id: currentSessionId,
          model: selectedModel === 'auto' ? null : selectedModel,
          chat_history: history,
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

              if (accountEmail) {
                try {
                  localStorage.setItem(`tw_msgs_${accountEmail}_${currentSessionId}`, JSON.stringify(next));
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
      fetchSessions();
      setMessages((current) => {
        if (accountEmail && current.length > 0) {
          try {
            localStorage.setItem(`tw_msgs_${accountEmail}_${currentSessionId}`, JSON.stringify(current));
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

  const activeSessionObj = sessions.find((s) => s.session_id === activeSessionId);

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'var(--bg)' }}>
      {/* ── DESKTOP COLLAPSIBLE SIDEBAR (Threads) ── */}
      <aside
        className={`hidden md:flex flex-col border-r shrink-0 transition-all duration-200 ${
          isSidebarOpen ? 'w-64' : 'w-0 overflow-hidden border-none'
        }`}
        style={{
          background: '#FBFAF6',
          borderColor: 'var(--ln)',
        }}
      >
        {/* Sidebar Header */}
        <div className="p-4 border-b flex items-center justify-between shrink-0" style={{ borderColor: 'var(--ln)' }}>
          <Link to="/" className="flex items-center gap-2 text-inherit no-underline">
            <i style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#E4583A', display: 'inline-block' }} />
            <span className="sf text-xl font-normal tracking-tight">TokenWise</span>
          </Link>
          <button
            onClick={() => setIsSidebarOpen(false)}
            className="p-1 rounded text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition"
            title="Collapse Sidebar"
          >
            <ChevronLeft size={16} />
          </button>
        </div>

        {/* New Thread Button */}
        <div className="p-3 shrink-0">
          <button
            onClick={startNewChat}
            disabled={isStreaming}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-white transition shadow-sm hover:opacity-95"
            style={{ background: 'var(--ink)' }}
          >
            <Plus size={14} />
            <span>New Thread</span>
          </button>
        </div>

        {/* Sessions List */}
        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
          <div className="text-[10px] uppercase font-bold text-stone-400 px-2 py-1 tracking-wider">
            Conversations ({sessions.length})
          </div>

          {sessions.length === 0 ? (
            <div className="text-center py-8 text-xs text-stone-400">
              No threads yet.<br />Click New Thread above!
            </div>
          ) : (
            sessions.map((s) => {
              const isActive = s.session_id === activeSessionId;
              return (
                <div
                  key={s.session_id}
                  onClick={() => switchSession(s.session_id)}
                  className={`group flex items-center justify-between px-2.5 py-2 rounded-lg text-xs cursor-pointer transition ${
                    isActive
                      ? 'bg-stone-200/80 font-semibold text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 pr-1">
                    <MessageSquare size={13} className={isActive ? 'text-orange-600' : 'text-stone-400'} />
                    <span className="truncate">{s.title || 'Conversation'}</span>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm(`Delete thread "${s.title || 'Untitled'}"?`)) {
                        handleDeleteSession(s.session_id);
                      }
                    }}
                    className="p-1 rounded text-stone-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition"
                    title="Delete thread"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Sidebar Footer: Savings & Analytics Button */}
        <div className="p-3 border-t shrink-0" style={{ borderColor: 'var(--ln)', background: '#F6F3EC' }}>
          <button
            onClick={() => setShowAnalytics(true)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold border transition hover:bg-white shadow-xs"
            style={{ borderColor: 'var(--ln)', background: '#FFFFFF', color: 'var(--ink)' }}
          >
            <div className="flex items-center gap-2">
              <TrendingUp size={14} style={{ color: 'var(--ac)' }} />
              <span>Savings & Analytics</span>
            </div>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
              ₹1,680+ Saved
            </span>
          </button>
        </div>
      </aside>

      {/* ── MAIN CHAT WORKSPACE ── */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Top Header */}
        <header
          className="flex items-center justify-between px-4 sm:px-6 py-3 shrink-0"
          style={{
            background: '#FBFAF6',
            borderBottom: '1px solid var(--ln)',
          }}
        >
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Sidebar toggle for desktop when collapsed */}
            {!isSidebarOpen && (
              <button
                onClick={() => setIsSidebarOpen(true)}
                className="hidden md:flex p-1.5 rounded-lg border text-stone-500 hover:text-black hover:bg-stone-100 transition"
                style={{ borderColor: 'var(--ln)' }}
                title="Open Sidebar"
              >
                <Menu size={16} />
              </button>
            )}

            {/* Logo on mobile / collapsed */}
            <Link to="/" className="md:hidden flex items-center gap-1.5 text-inherit no-underline">
              <i style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#E4583A', display: 'inline-block' }} />
              <span className="sf text-xl tracking-tight">TokenWise</span>
            </Link>

            {/* Quick New Chat Button */}
            <button
              onClick={startNewChat}
              title="Start New Thread"
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg border transition hover:bg-stone-100"
              style={{
                borderColor: 'var(--ln)',
                background: '#F6F3EC',
                color: 'var(--ink)',
              }}
            >
              <Plus size={14} />
              <span className="font-medium hidden sm:inline">New</span>
            </button>

            {/* All Threads Drawer Toggle */}
            <button
              onClick={() => setShowHistory(true)}
              title="View all conversation threads"
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg border transition hover:bg-stone-100"
              style={{
                borderColor: 'var(--ln)',
                background: '#F6F3EC',
                color: 'var(--ink)',
              }}
            >
              <Clock size={13} style={{ color: 'var(--ac)' }} />
              <span className="font-medium hidden sm:inline">Threads</span>
              {sessions.length > 0 && (
                <span
                  className="px-1.5 py-0.2 rounded-full text-[10px] mn font-bold"
                  style={{ background: 'var(--ink)', color: 'var(--bg)' }}
                >
                  {sessions.length}
                </span>
              )}
            </button>

            {/* Analytics Dashboard CTA Button */}
            <button
              onClick={() => setShowAnalytics(true)}
              title="View Usage & Savings Dashboard"
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg border transition hover:opacity-90 font-medium"
              style={{
                borderColor: '#F0D4C5',
                background: 'linear-gradient(135deg, #FFF7F2 0%, #FFFFFF 100%)',
                color: '#9E2D11',
              }}
            >
              <TrendingUp size={13} style={{ color: 'var(--ac)' }} />
              <span className="hidden sm:inline">Savings</span>
              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-orange-100 text-orange-800">
                Live
              </span>
            </button>

            {/* Custom API Key Button */}
            <button
              onClick={() => setShowKeyModal(true)}
              title="Configure OpenRouter API Key"
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg border transition hover:bg-stone-100 font-medium"
              style={{
                borderColor: 'var(--ln)',
                background: '#FBFAF6',
                color: 'var(--ink)',
              }}
            >
              <Key size={13} style={{ color: hasCustomKey ? '#10B981' : 'var(--mu)' }} />
              <span className="hidden sm:inline">API Key</span>
              {hasCustomKey && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title="Custom key active" />
              )}
            </button>
          </div>

          {/* Right Header: Model, Wallet, Logout */}
          <div className="flex items-center gap-2 sm:gap-3">
            <ModelSelector selected={selectedModel} onChange={setSelectedModel} />
            <WalletBadge balancePaise={balancePaise} onTopUp={() => setShowTopUp(true)} />
            <button
              onClick={logout}
              title="Logout"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition hover:opacity-80"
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

        {/* Current Thread Banner */}
        {activeSessionObj && activeSessionObj.title !== 'New Conversation' && (
          <div
            className="px-6 py-2 border-b flex items-center justify-between text-xs text-stone-500 bg-white shrink-0"
            style={{ borderColor: 'var(--ln)' }}
          >
            <div className="flex items-center gap-2 truncate">
              <span className="font-semibold text-stone-700 truncate">&ldquo;{activeSessionObj.title}&rdquo;</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-100 text-stone-600 font-mono">
                {messages.length} turns
              </span>
            </div>
            <button
              onClick={startNewChat}
              className="text-stone-400 hover:text-stone-700 text-[11px] underline shrink-0"
            >
              Start fresh
            </button>
          </div>
        )}

        {/* Chat Window with prompt click handler */}
        <ChatWindow
          messages={messages}
          isStreaming={isStreaming}
          onPromptClick={(promptText) => {
            setInputText(promptText);
            textareaRef.current?.focus();
          }}
        />

        {/* Bottom Input Area */}
        <div
          className="border-t px-4 sm:px-6 py-3 shrink-0"
          style={{
            borderColor: 'var(--ln)',
            background: '#FBFAF6',
          }}
        >
          <div className="max-w-3xl mx-auto">
            <div
              className="flex items-end gap-2 rounded-xl p-2 border transition-all shadow-xs focus-within:shadow-md"
              style={{
                background: '#FFFFFF',
                borderColor: 'var(--ln)',
              }}
            >
              <textarea
                ref={textareaRef}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask anything (streaming via free Nemotron 3.5)... [Shift+Enter for newline]"
                rows={1}
                disabled={isStreaming}
                className="flex-1 resize-none overflow-y-auto px-3 py-2 bg-transparent text-sm focus:outline-none leading-relaxed"
                style={{ color: 'var(--ink)' }}
              />

              <button
                onClick={handleSend}
                disabled={!inputText.trim() || isStreaming}
                title="Send message"
                className="p-2 rounded-lg text-white transition disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90 shrink-0"
                style={{ background: 'var(--ac)' }}
              >
                <Send size={16} />
              </button>
            </div>

            <div className="flex items-center justify-between mt-2 px-1 text-[11px] text-stone-500">
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                <span>Default free model: <strong>Nemotron 3.5 Lightning</strong> (₹0.00 / token)</span>
              </div>
              <span className="hidden sm:inline">Pay-as-you-go &bull; No monthly commitments</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── TOP UP MODAL ── */}
      <TopUpModal
        isOpen={showTopUp}
        onClose={() => setShowTopUp(false)}
        onSuccess={() => fetchBalance()}
        currentBalancePaise={balancePaise}
      />

      {/* ── MULTI-SESSION & HISTORY DRAWER ── */}
      <HistoryDrawer
        isOpen={showHistory}
        onClose={() => setShowHistory(false)}
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={switchSession}
        onNewSession={startNewChat}
        onDeleteSession={handleDeleteSession}
        messages={messages}
        onClearHistory={handleClearAllHistory}
        onOpenAnalytics={() => setShowAnalytics(true)}
      />

      {/* ── USAGE ANALYTICS & SAVINGS DASHBOARD ── */}
      <AnalyticsModal
        isOpen={showAnalytics}
        onClose={() => setShowAnalytics(false)}
        messages={messages}
      />

      {/* ── API KEY MODAL ── */}
      <KeyModal
        isOpen={showKeyModal}
        onClose={() => {
          setShowKeyModal(false);
          setHasCustomKey(Boolean(localStorage.getItem('tw_custom_openrouter_key')));
        }}
      />
    </div>
  );
}
