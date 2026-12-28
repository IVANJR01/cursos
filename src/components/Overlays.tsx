import { useEffect, useState } from 'react'
import { Cookie, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useExpressLead } from '../conversion/ExpressLeadContext'
import { getConsent, loadTrackers, setConsent, trackLead } from '../lib/tracking'
import { useSiteSettings } from '../settings/SiteSettingsContext'
import { WhatsAppIcon } from './ui'

export function FloatingWhatsApp() {
  const { openLead } = useExpressLead()
  return (
    <button
      type="button"
      onClick={() => {
        trackLead('botao-flutuante')
        openLead({ source: 'botao-flutuante' })
      }}
      aria-label="Pedir atendimento"
      className={`fixed right-4 z-40 h-14 w-14 place-items-center rounded-full bg-whatsapp text-white shadow-card transition hover:scale-105 hidden bottom-5 sm:grid`}
    >
      <span className="absolute inset-0 animate-pulseRing rounded-full bg-whatsapp" aria-hidden />
      <WhatsAppIcon className="relative h-7 w-7" />
    </button>
  )
}

export function MobileStickyBar({ afterHero }: { afterHero: boolean }) {
  const { openLead } = useExpressLead()

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-navy/95 px-3 pt-3 backdrop-blur-xl transition-transform duration-300 sm:hidden ${
        afterHero ? 'translate-y-0' : 'translate-y-full'
      }`}
      style={{ paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="flex gap-2">
        <Link to="/comecar" className="flex min-h-[56px] flex-1 items-center justify-center rounded-2xl bg-sun px-3 text-center text-[15px] font-extrabold uppercase tracking-wide text-navy">
          Ver meu caminho
        </Link>
        <button
          type="button"
          onClick={() => openLead({ source: 'barra-mobile' })}
          aria-label="Falar com um consultor"
          className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-whatsapp text-navy"
        >
          <WhatsAppIcon className="h-6 w-6" />
        </button>
      </div>
    </div>
  )
}

export function CookieBanner({ forceOpen, onClose }: { forceOpen: boolean; onClose: () => void }) {
  const { settings } = useSiteSettings()
  const [visible, setVisible] = useState(false)
  const [analytics, setAnalytics] = useState(false)
  const [marketing, setMarketing] = useState(false)
  const [choosing, setChoosing] = useState(false)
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
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-xl rounded-2xl border border-navy/10 bg-white p-4 shadow-2xl sm:bottom-6 sm:left-6 sm:right-auto sm:mx-0 sm:rounded-3xl sm:p-5">
      <div className="flex gap-3">
        <Cookie className="h-6 w-6 shrink-0 text-electric" />
        <p className="text-xs text-navy/80 sm:text-sm">
          {settings.cookie_banner_text || 'Cookies essenciais mantêm o site funcionando. Os de medição e anúncios só são ativados com a sua escolha.'}{' '}
          <Link to="/privacidade" className="font-semibold text-electric underline">Privacidade</Link>
          {' · '}
          <Link to="/termos" className="font-semibold text-electric underline">Termos</Link>
          {!choosing && (
            <>
              {' · '}
              <button type="button" onClick={() => setChoosing(true)} className="font-semibold text-electric underline">Escolher</button>
            </>
          )}
        </p>
      </div>
      {choosing && (
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-navy/75">
          <label className="flex items-center gap-2"><input type="checkbox" className="accent-electric" checked disabled /> Essenciais</label>
          <label className="flex items-center gap-2"><input type="checkbox" className="accent-electric" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} /> Medição de visitas</label>
          <label className="flex items-center gap-2"><input type="checkbox" className="accent-electric" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} /> Anúncios</label>
        </div>
      )}
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => void save({ analytics: false, marketing: false })} className="min-h-[44px] flex-1 rounded-xl border border-navy/15 px-3 text-sm font-semibold text-navy hover:bg-mist">
          Só essenciais
        </button>
        <button type="button" onClick={() => void save(choosing ? { analytics, marketing } : { analytics: true, marketing: true })} className="min-h-[44px] flex-1 rounded-xl bg-electric px-3 text-sm font-bold text-white hover:bg-electric-600">
          {choosing ? 'Salvar escolhas' : 'Aceitar'}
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
