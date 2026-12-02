import type { ReactNode } from 'react';

export function PageTitle({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-3">
      <div>
        <h1 className="font-serif text-2xl font-bold sm:text-3xl">{title}</h1>
        {subtitle && <p className="text-sm text-sepia">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function Loading() {
  return <p className="py-10 text-center text-sepia">Chargement…</p>;
}

export function ErrorBox({ message }: { message: string }) {
  return <p className="rounded-xl bg-stamp-red/10 p-3 text-sm text-stamp-red">{message}</p>;
}

export function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <label className="flex flex-col text-[11px] uppercase tracking-wide text-sepia">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="mt-0.5 rounded-lg border border-ink/15 bg-white/80 px-2 py-1.5 text-sm normal-case tracking-normal text-ink">
        <option value="">Tous</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
