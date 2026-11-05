import { useState, useEffect } from 'react';
import client from '../api/client.js';
import { X, CheckCircle } from 'lucide-react';

const PRESETS = [50, 100, 200, 500];

export default function TopUpModal({ isOpen, onClose, onSuccess, currentBalancePaise = 0 }) {
  const [selected, setSelected] = useState(null);
  const [custom, setCustom] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  // Close on Escape key press
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const amount = selected ?? (custom !== '' ? parseFloat(custom) : null);

  const handleTopUp = async () => {
    if (!amount || amount <= 0) {
      setError('Please select or enter a valid amount.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await client.post('/wallet/topup', { amount_inr: amount });
      const newBalance = res.data.balance_paise ?? res.data.balance ?? 0;
      setSuccess(true);
      setTimeout(() => {
        onSuccess(newBalance);
      }, 1200);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          'Top-up failed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ backgroundColor: 'rgba(20, 19, 15, 0.45)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl p-7 relative"
        style={{
          background: '#FBFAF6',
          border: '1px solid var(--ln)',
          boxShadow: '0 28px 48px -28px rgba(20, 19, 15, 0.3)',
          color: 'var(--ink)',
        }}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-gray-500 hover:text-black transition"
        >
          <X size={20} />
        </button>

        <h2 className="sf text-3xl font-normal mb-1">Top up wallet</h2>
        <p style={{ color: 'var(--mu)', fontSize: '14px', marginBottom: '24px' }}>
          Add pay-per-token credits to your account.
        </p>

        {success ? (
          <div className="flex flex-col items-center gap-3 py-6 text-green-700">
            <CheckCircle size={44} />
            <p className="text-lg font-semibold sf text-2xl">Credits Added!</p>
            <p style={{ color: 'var(--mu)', fontSize: '14px' }}>
              Your balance has been updated instantly.
            </p>
          </div>
        ) : (
          <>
            {/* Preset amounts */}
            <p style={{ fontSize: '13px', fontWeight: 600, marginBottom: '8px' }}>
              Select preset amount
            </p>
            <div className="grid grid-cols-4 gap-2 mb-4">
              {PRESETS.map((p) => (
                <button
                  key={p}
                  onClick={() => {
                    setSelected(p);
                    setCustom('');
                  }}
                  className={`py-2 rounded-lg text-sm font-semibold mn border transition ${
                    selected === p
                      ? 'bg-stone-900 border-stone-900 text-stone-100'
                      : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-100'
                  }`}
                >
                  ₹{p}
                </button>
              ))}
            </div>

            {/* Custom input */}
            <p style={{ fontSize: '13px', fontWeight: 600, marginBottom: '8px' }}>
              Or enter custom amount (₹)
            </p>
            <input
              type="number"
              min="1"
              value={custom}
              onChange={(e) => {
                setCustom(e.target.value);
                setSelected(null);
              }}
              placeholder="e.g. 150"
              className="in mb-4"
            />

            {error && (
              <p style={{ color: 'var(--ac)', fontSize: '13px', marginBottom: '12px' }}>
                {error}
              </p>
            )}

            <button
              onClick={handleTopUp}
              disabled={loading || !amount || amount <= 0}
              className="bt"
            >
              {loading ? 'Processing…' : `Add ₹${amount ?? '—'} Credits`}
            </button>

            <p
              style={{
                marginTop: '16px',
                textAlign: 'center',
                color: 'var(--mu)',
                fontSize: '12px',
              }}
            >
              Prototype sandbox • Instant simulated ledger credit
            </p>
          </>
        )}
      </div>
    </div>
  );
}
