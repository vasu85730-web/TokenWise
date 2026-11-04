const MODELS = [
  { value: 'auto', label: '🟢 Auto — Nemotron Free' },
  { value: 'nvidia/nemotron-3.5-lightning:free', label: '🟢 Nemotron 3.5 Lightning (Free)' },
  { value: 'nvidia/nemotron-3.5-super-vl:free', label: '🟢 Nemotron 3.5 Super VL (Free)' },
  { value: 'meta-llama/llama-3.1-8b-instruct', label: '🦙 Llama 3.1 8B (Paid)' },
  { value: 'openai/gpt-4o-mini', label: '🤖 GPT-4o Mini (Paid)' },
  { value: 'openai/gpt-4o', label: '🤖 GPT-4o (Paid)' },
  { value: 'anthropic/claude-3.5-sonnet', label: '🧠 Claude 3.5 Sonnet (Paid)' },
  { value: 'anthropic/claude-3-haiku', label: '🧠 Claude Haiku (Paid)' },
  { value: 'google/gemini-pro-1.5', label: '✨ Gemini 1.5 Pro (Paid)' },
];

export default function ModelSelector({ selected, onChange }) {
  return (
    <select
      value={selected}
      onChange={(e) => onChange(e.target.value)}
      className="text-xs sm:text-sm rounded-lg px-3 py-1.5 border cursor-pointer transition appearance-none pr-8 focus:outline-none"
      style={{
        background: '#FBFAF6',
        borderColor: 'var(--ln)',
        color: 'var(--ink)',
        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%235C584D' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'right 10px center',
      }}
    >
      {MODELS.map((m) => (
        <option key={m.value} value={m.value}>
          {m.label}
        </option>
      ))}
    </select>
  );
}
