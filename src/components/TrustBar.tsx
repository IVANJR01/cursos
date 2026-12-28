import { BadgeCheck, FileText, HeartHandshake, Lock, MessageCircle, ShieldCheck } from 'lucide-react'
import { useSiteSettings } from '../settings/SiteSettingsContext'

const base = [
  { icon: MessageCircle, t: 'Atendimento pelo WhatsApp' },
  { icon: HeartHandshake, t: 'Orientação humanizada' },
  { icon: FileText, t: 'Documentação explicada' },
  { icon: BadgeCheck, t: 'Pagamento conferido pela equipe' },
  { icon: Lock, t: 'Dados protegidos pela LGPD' },
]

export function TrustBar() {
  const { institutionReady } = useSiteSettings()
  const items = institutionReady ? [...base, { icon: ShieldCheck, t: 'Instituição autorizada' }] : base
  const row = [...items, ...items]
  return (
    <div className="relative overflow-hidden border-y border-white/10 bg-navy-900 py-5" aria-label="Diferenciais">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-navy-900 to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-navy-900 to-transparent" />
      <ul className="marquee gap-10 pr-10">
        {row.map(({ icon: Icon, t }, i) => (
          <li key={i} className="flex shrink-0 items-center gap-2.5 text-sm font-semibold uppercase tracking-wider text-white/75" aria-hidden={i >= items.length}>
            <Icon className="h-5 w-5 text-sun" /> {t}
          </li>
        ))}
      </ul>
    </div>
  )
}
