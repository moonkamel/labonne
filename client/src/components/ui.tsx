import type { ReactNode } from 'react';

export function PageTitle({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-3">
      <div>
        <h1 className="font-serif text-2xl font-bold text-white sm:text-3xl">{title}</h1>
        {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function Loading() {
  return <p className="py-10 text-center text-muted">Chargement…</p>;
}

export function ErrorBox({ message }: { message: string }) {
  return <p className="mb-3 rounded-xl border border-stamp-red/40 bg-stamp-red/15 p-3 text-sm text-[#ffb3ab]">{message}</p>;
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className="mb-3 rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm font-semibold text-gold">{children}</p>;
}

export function Select({ label, value, onChange, options, allLabel = 'Tous' }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; allLabel?: string }) {
  return (
    <label className="flex flex-col text-[10px] font-bold uppercase tracking-wider text-muted">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 rounded-lg border border-line bg-panel px-2 py-1.5 text-sm font-normal normal-case tracking-normal text-white">
        <option value="">{allLabel}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="inline-flex rounded-full border border-line bg-panel p-1 text-sm font-bold" role="tablist">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)} className={`rounded-full px-3 py-1 transition ${value === o.value ? 'bg-gold text-ink' : 'text-muted'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
