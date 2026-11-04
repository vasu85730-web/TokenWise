export default function WalletBadge({ balancePaise, onTopUp }) {
  const balanceInr = (balancePaise / 100).toFixed(2);
  const isLow = balancePaise < 50;

  return (
    <button
      onClick={onTopUp}
      title="Top up wallet balance"
      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm transition font-mono mn"
      style={{
        background: '#FBFAF6',
        borderColor: isLow ? 'var(--ac)' : 'var(--ln)',
        color: 'var(--ink)',
      }}
    >
      <span
        style={{
          width: '7px',
          height: '7px',
          borderRadius: '50%',
          background: isLow ? 'var(--ac)' : '#2E7D32',
          display: 'inline-block',
        }}
      />
      <span className="font-semibold text-xs tracking-tight">₹{balanceInr}</span>
      <span
        className="text-[11px] uppercase tracking-wider px-1.5 py-0.5 rounded font-sans"
        style={{ background: 'var(--ln)', color: 'var(--ink)' }}
      >
        Top up
      </span>
    </button>
  );
}
