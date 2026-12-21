import { useEffect, useState } from 'react'
import { Cookie, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { usePresell } from '../catalog/PresellContext'
import { useExpressLead } from '../conversion/ExpressLeadContext'
import { formatOfferPrice } from '../lib/checkout'
import { getConsent, loadTrackers, setConsent, trackLead } from '../lib/tracking'
import { useSiteSettings } from '../settings/SiteSettingsContext'
import { WhatsAppIcon } from './ui'

export function FloatingWhatsApp({ lift = false }: { lift?: boolean }) {
  const { openLead } = useExpressLead()
  return (
    <button
      type="button"
      onClick={() => {
        trackLead('botao-flutuante')
        openLead({ source: 'botao-flutuante' })
      }}
      aria-label="Pedir atendimento"
      className={`fixed right-4 z-40 h-14 w-14 place-items-center rounded-full bg-whatsapp text-white shadow-card transition hover:scale-105 ${
        lift ? 'grid bottom-[calc(5.75rem+env(safe-area-inset-bottom,0px))] sm:bottom-5' : 'hidden sm:grid bottom-5'
      }`}
    >
      <WhatsAppIcon className="relative h-7 w-7" />
    </button>
  )
}

export function MobileStickyBar({ afterHero }: { afterHero: boolean }) {
  const { courses } = usePresell()
  const { openLead } = useExpressLead()
  const priced = courses.find((course) => course.checkoutAvailable)
  const price = priced ? formatOfferPrice(priced.priceCents) : null

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-navy px-3 pt-3 transition-transform sm:hidden ${
        afterHero ? 'translate-y-0' : 'translate-y-full'
      }`}
      style={{ paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="flex items-center gap-3">
        {price && <p className="shrink-0 text-sm font-extrabold text-sun">{price}</p>}
        {priced ? (
          <a href={`/matricula/${priced.slug}`} className="btn-touch flex flex-1 items-center justify-center rounded-2xl bg-sun px-3 font-extrabold text-navy">
            Quero me matricular
          </a>
        ) : (
          <button
            type="button"
            onClick={() => openLead({ source: 'barra-mobile' })}
            className="btn-touch flex flex-1 items-center justify-center rounded-2xl bg-sun px-3 font-extrabold text-navy"
          >
            Pedir atendimento
          </button>
        )}
      </div>
    </div>
  )
}

export function CookieBanner({ forceOpen, onClose, belowHeader = false }: { forceOpen: boolean; onClose: () => void; belowHeader?: boolean }) {
  const { settings } = useSiteSettings()
  const [visible, setVisible] = useState(false)
  const [analytics, setAnalytics] = useState(false)
  const [marketing, setMarketing] = useState(false)
  useEffect(() => {
    if (getConsent() === null) setVisible(true)
    else loadTrackers()
  }, [])
  useEffect(() => {
    if (forceOpen) setVisible(true)
  }, [forceOpen])

  if (!visible || settings.cookie_banner_enabled === false) return null

  const save = async (next: { analytics: boolean; marketing: boolean }) => {
    setConsent(next)
    setVisible(false)
    onClose()
    const { supabase } = await import('../lib/supabase')
    if (!supabase) return
    await supabase.rpc('record_cookie_consent', {
      p_analytics: next.analytics,
      p_marketing: next.marketing,
      p_text: `analytics=${next.analytics}; marketing=${next.marketing}`,
      p_page_path: window.location.pathname,
    })
  }

  return (
    <div role="dialog" aria-live="polite" aria-label="Aviso de cookies"
      className={`relative z-30 mx-auto max-w-xl rounded-2xl border border-navy/10 bg-mist p-4 shadow-card sm:bg-white sm:p-5 ${belowHeader ? 'mt-[72px]' : 'mt-4'}`}>
      <div className="flex gap-3">
        <Cookie className="h-6 w-6 shrink-0 text-electric" />
        <p className="text-xs text-navy/80 sm:text-sm">
          {settings.cookie_banner_text || 'Cookies essenciais mantêm o site funcionando. Analytics e marketing só são ativados com a sua escolha.'}{' '}
          <Link to="/privacidade" className="font-semibold text-electric underline">Privacidade</Link>
          {' · '}
          <Link to="/termos" className="font-semibold text-electric underline">Termos</Link>
        </p>
      </div>
      <label className="mt-3 flex items-center gap-2 text-xs text-navy/70">
        <input type="checkbox" checked disabled /> Essenciais
      </label>
      <label className="mt-2 flex items-center gap-2 text-xs text-navy/70">
        <input type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} /> Analytics
      </label>
      <label className="mt-2 flex items-center gap-2 text-xs text-navy/70">
        <input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} /> Marketing
      </label>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => void save({ analytics: false, marketing: false })} className="btn-touch flex-1 rounded-xl border border-navy/15 px-4 text-sm font-semibold text-navy hover:bg-mist">
          Só essenciais
        </button>
        <button type="button" onClick={() => void save({ analytics, marketing })} className="btn-touch flex-1 rounded-xl bg-electric px-4 text-sm font-bold text-white hover:bg-electric-600">
          Salvar escolhas
        </button>
      </div>
    </div>
  )
}

export function PrivacyModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { settings } = useSiteSettings()
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-navy/70 p-0 sm:items-center sm:p-6" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="privacy-title" onClick={(e) => e.stopPropagation()}
        className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-white p-6 sm:rounded-2xl sm:p-10">
        <div className="flex items-start justify-between gap-4">
          <h2 id="privacy-title" className="text-2xl font-extrabold text-navy">Política de Privacidade</h2>
          <button type="button" onClick={onClose} aria-label="Fechar" className="grid h-12 w-12 place-items-center rounded-xl bg-mist text-navy"><X className="h-5 w-5" /></button>
        </div>
        <div className="mt-6 space-y-4 text-[15px] leading-relaxed text-navy/75">
          <p>Esta política explica como {settings.brand_name} trata os dados pessoais de quem visita este site, conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).</p>
          <p><strong className="text-navy">Dados coletados:</strong> nome, número de WhatsApp e etapa de interesse informados voluntariamente no formulário, além de dados de navegação (cookies), apenas com o seu consentimento.</p>
          <p><strong className="text-navy">Finalidade:</strong> entrar em contato para prestar orientação sobre a conclusão dos estudos e medir o desempenho do site.</p>
          <p><strong className="text-navy">Compartilhamento:</strong> não vendemos dados. Informações podem ser compartilhadas com a instituição de ensino responsável pela certificação somente quando necessário para o seu atendimento e com sua ciência.</p>
          <p><strong className="text-navy">Seus direitos:</strong> você pode pedir acesso, correção ou exclusão dos seus dados a qualquer momento{settings.contact_email ? ` pelo e-mail ${settings.contact_email}` : ''} ou pelo WhatsApp.</p>
          <p><strong className="text-navy">Cookies:</strong> ferramentas como Google Analytics e Meta Pixel só são carregadas se você aceitar. Você pode mudar sua escolha em “Preferências de cookies”, no rodapé.</p>
        </div>
      </div>
    </div>
  )
}
