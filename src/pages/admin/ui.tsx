import type { ReactNode } from 'react'

export const smallButton = 'inline-flex min-h-[44px] items-center justify-center rounded-xl px-4 text-sm font-bold disabled:opacity-50'
export const solid = `${smallButton} bg-navy text-white`
export const outline = `${smallButton} border border-navy/20 bg-white text-navy`

export function Card({ title, id, children }: { title?: string; id?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-4 rounded-2xl bg-white p-4 shadow-card sm:p-5">
      {title && <h2 className="text-lg font-extrabold text-navy">{title}</h2>}
      {children}
    </section>
  )
}

const tones = {
  wait: 'bg-sun/35 text-navy',
  good: 'bg-electric/10 text-electric-600',
  bad: 'bg-red-50 text-red-700',
  idle: 'bg-mist text-navy/75',
}

export function Pill({ tone, children }: { tone: keyof typeof tones; children: ReactNode }) {
  return <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${tones[tone]}`}>{children}</span>
}

export function Notice({ error, message }: { error?: string; message?: string }) {
  if (error) return <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>
  if (message) return <p role="status" className="mb-4 rounded-xl bg-electric/10 p-3 text-sm font-semibold text-navy">{message}</p>
  return null
}

export function Chips({ label, value, options, onChange }: { label: string; value: string; options: Array<{ id: string; label: string; total?: number }>; onChange: (id: string) => void }) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-3 pt-1" role="group" aria-label={label}>
      {options.map((item) => (
        <button key={item.id} type="button" aria-pressed={value === item.id} onClick={() => onChange(item.id)} className={`${smallButton} shrink-0 ${value === item.id ? 'bg-navy text-white' : 'bg-white text-navy shadow-card'}`}>
          {item.label}{item.total !== undefined ? ` (${item.total})` : ''}
        </button>
      ))}
    </div>
  )
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end bg-navy/50 sm:items-center sm:justify-center" role="dialog" aria-modal="true" aria-label={title} onKeyDown={(event) => { if (event.key === 'Escape') onClose() }}>
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 sm:max-w-xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-xl font-extrabold text-navy">{title}</h2>
          <button type="button" autoFocus className={outline} onClick={onClose}>Fechar</button>
        </div>
        {children}
      </div>
    </div>
  )
}
