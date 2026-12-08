import { ChangeEvent } from 'react';
import { CurrencyCode, useCurrency } from '../utils/currency';

interface CurrencySelectProps {
  id?: string;
  variant?: 'calculator' | 'card' | 'header';
  label?: string;
  showFullName?: boolean;
  className?: string;
}

export function CurrencySelect({
  id,
  variant = 'card',
  label = 'Currency',
  showFullName = false,
  className = '',
}: CurrencySelectProps) {
  const { currency, currencies, setCurrency } = useCurrency();

  const handleChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setCurrency(e.target.value as CurrencyCode);
  };

  if (variant === 'calculator') {
    return (
      <div className={`flex flex-col gap-1 ${className}`}>
        {label && (
          <label
            htmlFor={id}
            className="text-[11px] font-semibold uppercase tracking-wide text-slate-600"
          >
            {label}
          </label>
        )}
        <select
          id={id}
          aria-label={label || 'Select display currency'}
          value={currency}
          onChange={handleChange}
          className="px-2.5 py-1.5 text-xs font-bold bg-white border border-slate-300 rounded-lg text-slate-950 focus:outline-none focus:border-[#B91C1C] cursor-pointer tabular-nums shadow-2xs"
        >
          {currencies.map((c) => (
            <option key={c.code} value={c.code}>
              {showFullName
                ? `${c.code} (${c.symbol.trim()}) — ${c.name}`
                : `${c.code} (${c.symbol.trim()})`}
            </option>
          ))}
        </select>
      </div>
    );
  }

  if (variant === 'header') {
    return (
      <select
        id={id}
        aria-label="Select display currency"
        value={currency}
        onChange={handleChange}
        className={`px-2 py-1 text-xs font-semibold bg-slate-800 border border-slate-700 rounded-md text-white focus:outline-none focus:border-[#B91C1C] cursor-pointer tabular-nums ${className}`}
      >
        {currencies.map((c) => (
          <option key={c.code} value={c.code}>
            {c.code} ({c.symbol.trim()}) — {c.name}
          </option>
        ))}
      </select>
    );
  }

  // Compact inline per-car pricing dropdown ("card" variant)
  return (
    <div className={`inline-flex items-center gap-1.5 ${className}`}>
      {label && (
        <label
          htmlFor={id}
          className="text-[10.5px] font-semibold text-slate-500 whitespace-nowrap"
        >
          {label}:
        </label>
      )}
      <select
        id={id}
        aria-label="Select vehicle pricing currency"
        value={currency}
        onChange={handleChange}
        onClick={(e) => e.stopPropagation()}
        className="px-2 py-0.5 text-[11px] font-bold bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-[#B91C1C] cursor-pointer tabular-nums"
      >
        {currencies.map((c) => (
          <option key={c.code} value={c.code}>
            {c.code} ({c.symbol.trim()})
          </option>
        ))}
      </select>
    </div>
  );
}
