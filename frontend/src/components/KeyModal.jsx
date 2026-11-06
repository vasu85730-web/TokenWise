import { useState, useEffect } from 'react';
import { X, Key, CheckCircle, ExternalLink, ShieldAlert } from 'lucide-react';

export default function KeyModal({ isOpen, onClose }) {
  const [apiKey, setApiKey] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setApiKey(localStorage.getItem('tw_custom_openrouter_key') || '');
      setSaved(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = () => {
    if (apiKey.trim()) {
      localStorage.setItem('tw_custom_openrouter_key', apiKey.trim());
    } else {
      localStorage.removeItem('tw_custom_openrouter_key');
    }
    setSaved(true);
    setTimeout(() => {
      onClose();
    }, 800);
  };

  const handleClear = () => {
    localStorage.removeItem('tw_custom_openrouter_key');
    setApiKey('');
    setSaved(true);
    setTimeout(() => {
      onClose();
    }, 800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(20, 19, 15, 0.55)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl p-6 sm:p-7 relative border shadow-2xl animate-in zoom-in-95 duration-150"
        style={{
          background: '#FBFAF6',
          borderColor: 'var(--ln)',
          color: 'var(--ink)',
        }}
      >
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-stone-400 hover:text-black transition"
        >
          <X size={20} />
        </button>

        <div className="flex items-center gap-2 mb-2">
          <Key size={20} style={{ color: 'var(--ac)' }} />
          <h3 className="sf text-2xl font-normal tracking-tight">OpenRouter API Key</h3>
        </div>

        <p className="text-xs text-stone-600 mb-4 leading-relaxed font-sans">
          TokenWise uses OpenRouter to access free and frontier models. You can connect your own free key anytime.
        </p>

        {saved ? (
          <div className="flex flex-col items-center gap-2 py-6 text-emerald-700">
            <CheckCircle size={36} />
            <p className="text-base font-semibold sf text-xl">Key Saved Successfully!</p>
            <p className="text-xs text-stone-500">Live models will now stream using this key.</p>
          </div>
        ) : (
          <>
            <div className="mb-4">
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Your OpenRouter Key (<code className="text-[11px] text-stone-500">sk-or-v1-...</code>)
              </label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-or-v1-..."
                className="w-full px-3.5 py-2.5 rounded-xl border text-xs font-mono focus:outline-none focus:border-stone-800 transition"
                style={{
                  background: '#FFFFFF',
                  borderColor: 'var(--ln)',
                  color: 'var(--ink)',
                }}
              />
            </div>

            <div className="flex items-center justify-between gap-2 mb-5">
              <a
                href="https://openrouter.ai/keys"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-orange-700 hover:underline"
              >
                <span>Get a free key (100% free)</span>
                <ExternalLink size={12} />
              </a>

              {apiKey && (
                <button
                  onClick={handleClear}
                  className="text-xs text-stone-400 hover:text-red-600 transition"
                >
                  Clear Key
                </button>
              )}
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-medium border border-stone-300 text-stone-700 hover:bg-stone-100 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                className="px-5 py-2 rounded-xl text-xs font-semibold text-white transition shadow-sm hover:opacity-95"
                style={{ background: 'var(--ink)' }}
              >
                Save Key
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
