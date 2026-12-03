import type { ReactNode } from 'react';

export function PageTitle({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-3">
      <div>
        <h1 className="font-serif text-2xl font-black tracking-tight text-white sm:text-3xl">{title}</h1>
        {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function Loading() {
  return (
    <div className="flex justify-center py-12" role="status" aria-label="Chargement…">
      <span className="h-10 w-10 animate-spin rounded-full border-4 border-white/10 border-t-neon-pink border-r-gold" />
      <span className="sr-only">Chargement…</span>
    </div>
  );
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
      <select value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 rounded-xl border border-white/10 bg-white/5 px-2 py-1.5 text-sm font-normal normal-case tracking-normal text-white">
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
        <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)} className={`rounded-full px-3 py-1 transition ${value === o.value ? 'bg-gradient-to-r from-gold to-[#ff9a3d] text-ink shadow-[0_0_14px_rgba(255,200,61,.45)]' : 'text-muted hover:text-white'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
