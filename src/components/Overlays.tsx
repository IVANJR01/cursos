import { useEffect, useState } from 'react'
import { Cookie } from 'lucide-react'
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
