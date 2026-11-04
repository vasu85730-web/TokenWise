import { useState, useEffect } from 'react';
import { X, TrendingUp, Zap, ShieldCheck, Cpu, Clock, Award, AlertCircle, ArrowUpRight } from 'lucide-react';
import client from '../api/client.js';

export default function AnalyticsModal({ isOpen, onClose, messages = [] }) {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isOpen) return;

    let mounted = true;
    setLoading(true);

    // Fetch from backend analytics endpoint
    client.get('/analytics/usage')
      .then((res) => {
        if (mounted && res.data) {
          setAnalytics(res.data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!mounted) return;
        // Fallback: derive client-side statistics from current message history
        let totalTokens = 0;
        let totalCostPaise = 0;
        let freeQueries = 0;
        const modelStats = {};
        const recent = [];

        messages.forEach((m) => {
          if (m.role === 'assistant') {
            const tokens = m.tokens_used || 0;
            const cost = m.cost_paise || 0;
            const model = m.model || 'auto';
            totalTokens += tokens;
            totalCostPaise += cost;
            if (cost === 0 || model.includes('free')) {
              freeQueries++;
            }

            if (!modelStats[model]) {
              modelStats[model] = { model, count: 0, tokens: 0, cost_paise: 0, cost_inr: 0 };
            }
            modelStats[model].count += 1;
            modelStats[model].tokens += tokens;
            modelStats[model].cost_paise += cost;
            modelStats[model].cost_inr = Number((modelStats[model].cost_paise / 100).toFixed(2));

            recent.unshift({
              id: m.id || Math.random().toString(),
              model,
              tokens,
              cost_inr: Number((cost / 100).toFixed(2)),
              created_at: m.created_at || new Date().toISOString(),
            });
          }
        });

        const costInr = Number((totalCostPaise / 100).toFixed(2));
        const subCost = 1680.0;
        setAnalytics({
          total_tokens: totalTokens,
          total_cost_paise: totalCostPaise,
          total_cost_inr: costInr,
          total_queries: messages.filter((m) => m.role === 'user').length,
          savings_inr: Math.max(0, subCost - costInr),
          subscription_cost_inr: subCost,
          free_tier_queries: freeQueries,
          model_breakdown: Object.values(modelStats),
          recent_activity: recent.slice(0, 15),
        });
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [isOpen, messages]);

  if (!isOpen) return null;

  const data = analytics || {
    total_tokens: 0,
    total_cost_paise: 0,
    total_cost_inr: 0,
    total_queries: 0,
    savings_inr: 1680.0,
    subscription_cost_inr: 1680.0,
    free_tier_queries: 0,
    model_breakdown: [],
    recent_activity: [],
  };

  const spendPercent = Math.min(100, Math.max(1, (data.total_cost_inr / data.subscription_cost_inr) * 100));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      style={{ backgroundColor: 'rgba(20, 19, 15, 0.55)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl shadow-2xl overflow-hidden border animate-in fade-in zoom-in-95 duration-150"
        style={{
          background: '#FBFAF6',
          borderColor: 'var(--ln)',
          color: 'var(--ink)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-4 border-b shrink-0"
          style={{ borderColor: 'var(--ln)', background: '#F6F3EC' }}
        >
          <div className="flex items-center gap-2.5">
            <TrendingUp size={20} style={{ color: 'var(--ac)' }} />
            <div>
              <h3 className="sf text-2xl font-normal tracking-tight">Usage & Savings Dashboard</h3>
              <p className="text-xs text-stone-500 font-sans">
                Real-time token metering vs flat ₹1,680/mo ($20) subscriptions
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-500 hover:text-black hover:bg-stone-200 transition"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Hero Savings Card */}
          <div
            className="p-5 rounded-xl border relative overflow-hidden"
            style={{
              background: 'linear-gradient(135deg, #FFF7F2 0%, #FFFFFF 100%)',
              borderColor: '#F0D4C5',
            }}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold text-white" style={{ background: 'var(--ac)' }}>
                <Award size={13} /> TokenWise Economy
              </span>
              <span className="text-xs text-stone-500">Benchmark: ChatGPT Plus / Claude Pro</span>
            </div>

            <div className="mt-3 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
              <div>
                <div className="text-3xl sm:text-4xl sf font-semibold tracking-tight" style={{ color: '#9E2D11' }}>
                  ₹{data.savings_inr.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className="text-xs font-medium text-stone-600 mt-1">
                  Estimated money saved by paying per token instead of a fixed monthly subscription.
                </div>
              </div>
              <div className="text-right shrink-0">
                <span className="text-xs font-mono text-stone-500">Your Spend</span>
                <div className="text-lg font-bold font-mono text-stone-800">
                  ₹{data.total_cost_inr.toFixed(2)}
                </div>
              </div>
            </div>

            {/* Visual comparison bar */}
            <div className="mt-4 pt-3 border-t border-stone-200">
              <div className="flex justify-between text-[11px] text-stone-500 mb-1 font-mono">
                <span>You paid: ₹{data.total_cost_inr.toFixed(2)}</span>
                <span>Fixed Plan: ₹{data.subscription_cost_inr.toFixed(2)} / mo</span>
              </div>
              <div className="w-full h-2.5 bg-stone-200 rounded-full overflow-hidden flex">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${spendPercent}%`,
                    background: 'var(--ac)',
                  }}
                  title={`Your spend: ₹${data.total_cost_inr.toFixed(2)}`}
                />
              </div>
            </div>
          </div>

          {/* Core Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl border bg-white" style={{ borderColor: 'var(--ln)' }}>
              <div className="flex items-center gap-1.5 text-xs text-stone-500 mb-1">
                <Zap size={14} className="text-amber-500" /> Total Queries
              </div>
              <div className="text-xl font-bold font-mono">{data.total_queries}</div>
              <div className="text-[10px] text-stone-400 mt-0.5">User interactions</div>
            </div>

            <div className="p-3.5 rounded-xl border bg-white" style={{ borderColor: 'var(--ln)' }}>
              <div className="flex items-center gap-1.5 text-xs text-stone-500 mb-1">
                <Cpu size={14} className="text-blue-500" /> Total Tokens
              </div>
              <div className="text-xl font-bold font-mono">
                {data.total_tokens.toLocaleString()}
              </div>
              <div className="text-[10px] text-stone-400 mt-0.5">In + Out streamed</div>
            </div>

            <div className="p-3.5 rounded-xl border bg-white" style={{ borderColor: 'var(--ln)' }}>
              <div className="flex items-center gap-1.5 text-xs text-stone-500 mb-1">
                <ShieldCheck size={14} className="text-emerald-500" /> Free Tier
              </div>
              <div className="text-xl font-bold font-mono text-emerald-700">
                {data.free_tier_queries}
              </div>
              <div className="text-[10px] text-stone-400 mt-0.5">₹0 cost queries</div>
            </div>

            <div className="p-3.5 rounded-xl border bg-white" style={{ borderColor: 'var(--ln)' }}>
              <div className="flex items-center gap-1.5 text-xs text-stone-500 mb-1">
                <Clock size={14} className="text-purple-500" /> Cost / Turn
              </div>
              <div className="text-xl font-bold font-mono">
                ₹{data.total_queries > 0 ? (data.total_cost_inr / data.total_queries).toFixed(3) : '0.000'}
              </div>
              <div className="text-[10px] text-stone-400 mt-0.5">Blended average</div>
            </div>
          </div>

          {/* Model Breakdown Section */}
          <div className="p-4 rounded-xl border bg-white" style={{ borderColor: 'var(--ln)' }}>
            <h4 className="text-sm font-semibold mb-3 flex items-center justify-between">
              <span>Model Consumption Breakdown</span>
              <span className="text-xs font-normal text-stone-400">Tokens & Cost by LLM</span>
            </h4>
            {data.model_breakdown.length === 0 ? (
              <p className="text-xs text-stone-400 py-3 text-center">
                No model usage recorded yet. Start chatting to see distribution!
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.model_breakdown.map((item) => (
                  <div key={item.model} className="flex items-center justify-between p-2 rounded-lg bg-stone-50 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full" style={{ background: item.cost_paise === 0 ? '#10B981' : 'var(--ac)' }} />
                      <span className="font-mono font-medium truncate max-w-[180px] sm:max-w-xs">{item.model}</span>
                    </div>
                    <div className="flex items-center gap-3 text-right font-mono">
                      <span className="text-stone-500">{item.tokens.toLocaleString()} tok</span>
                      <span className="font-semibold text-stone-800">
                        {item.cost_paise === 0 ? (
                          <span className="text-emerald-600 font-bold">FREE</span>
                        ) : (
                          `₹${(item.cost_paise / 100).toFixed(2)}`
                        )}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Audit Ledger */}
          <div className="p-4 rounded-xl border bg-white" style={{ borderColor: 'var(--ln)' }}>
            <h4 className="text-sm font-semibold mb-3 flex items-center justify-between">
              <span>Recent Metering Ledger</span>
              <span className="text-xs font-normal text-stone-400">Last 15 assistant deductions</span>
            </h4>
            {data.recent_activity.length === 0 ? (
              <p className="text-xs text-stone-400 py-3 text-center">No transactions yet.</p>
            ) : (
              <div className="max-h-48 overflow-y-auto divide-y divide-stone-100 text-xs font-mono">
                {data.recent_activity.map((act) => (
                  <div key={act.id} className="py-2 flex items-center justify-between">
                    <div>
                      <div className="font-sans font-medium text-stone-800 text-xs truncate max-w-[180px] sm:max-w-xs">
                        {act.model}
                      </div>
                      <div className="text-[10px] text-stone-400 font-sans">
                        {act.created_at ? new Date(act.created_at).toLocaleTimeString() : 'Recent'}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-stone-600">{act.tokens} tokens</div>
                      <div className={`font-semibold ${act.cost_inr === 0 ? 'text-emerald-600' : 'text-stone-800'}`}>
                        {act.cost_inr === 0 ? '₹0.00 (Free)' : `₹${act.cost_inr.toFixed(2)}`}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-between px-6 py-3 border-t text-xs text-stone-500 shrink-0"
          style={{ borderColor: 'var(--ln)', background: '#F6F3EC' }}
        >
          <span>Transparent sub-paise billing</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg font-medium text-white transition hover:opacity-90"
            style={{ background: 'var(--ink)' }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
