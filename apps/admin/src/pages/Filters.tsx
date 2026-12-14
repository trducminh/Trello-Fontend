import { useState } from 'react';

export function SelectFilter({ label, value, options, onChange }: { label: string; value: string; options: Record<string, string>; onChange: (v: string) => void }) {
  return (
    <select className="select" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{label}: tất cả</option>
      {Object.entries(options).map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  );
}

export function DateFilter({ label, value, min, max, onChange }: { label: string; value: string; min?: string; max?: string; onChange: (v: string) => void }) {
  return (
    <label>
      {label} <input type="date" className="input" value={value} min={min} max={max} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

/** Filter values plus the page number; changing any filter goes back to page 1. */
export function useFilters<T extends Record<string, string>>(initial: T) {
  const [state, setState] = useState({ values: initial, page: 1 });
  return {
    values: state.values,
    page: state.page,
    set: (patch: Partial<T>) => setState((st) => ({ values: { ...st.values, ...patch }, page: 1 })),
    setPage: (page: number) => setState((st) => ({ ...st, page })),
  };
}
