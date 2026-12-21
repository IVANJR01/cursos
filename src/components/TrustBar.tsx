import { FileCheck2, MessageCircle, ShieldCheck } from 'lucide-react'
import { useSiteSettings } from '../settings/SiteSettingsContext'

export function TrustBar() {
  const { settings, institutionReady } = useSiteSettings()
  const items = [
    settings.whatsapp_number.trim() ? { icon: MessageCircle, t: 'Atendimento pelo WhatsApp após o cadastro do contato' } : null,
    { icon: FileCheck2, t: 'Pagamento conferido pela equipe antes da liberação' },
    { icon: ShieldCheck, t: 'Dados usados só para o atendimento, conforme a LGPD' },
    institutionReady ? { icon: ShieldCheck, t: `Instituição certificadora: ${settings.certifying_institution_name}` } : null,
  ].filter((item): item is { icon: typeof MessageCircle; t: string } => Boolean(item))

  if (items.length === 0) return null

  return (
    <section className="border-y border-navy/5 bg-white py-5" aria-label="Informações confirmadas">
      <ul className="container-x grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.map(({ icon: Icon, t }) => (
          <li key={t} className="flex items-start gap-2.5 text-sm font-semibold text-navy">
            <Icon className="mt-0.5 h-5 w-5 shrink-0 text-electric" /> {t}
          </li>
        ))}
      </ul>
    </section>
  )
}
