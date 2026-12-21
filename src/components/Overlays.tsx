import { useEffect, useState } from 'react'
import { Cookie, X } from 'lucide-react'
import { useSiteSettings } from '../settings/SiteSettingsContext'
import { getConsent, loadTrackers, setConsent, trackLead } from '../lib/tracking'
import { getWhatsAppLink } from '../lib/whatsapp'
import { WhatsAppIcon } from './ui'

export function FloatingWhatsApp() {
  return (
    <a
      href={getWhatsAppLink()}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => trackLead('botao-flutuante')}
      aria-label="Conversar pelo WhatsApp"
      className="fixed bottom-5 right-5 z-40 hidden h-16 w-16 sm:grid place-items-center rounded-full bg-whatsapp text-white shadow-[0_12px_30px_-6px_rgba(37,211,102,0.7)] transition hover:scale-105"
    >
      <span className="absolute inset-0 animate-pulseRing rounded-full bg-whatsapp" aria-hidden />
      <WhatsAppIcon className="relative h-8 w-8" />
    </a>
  )
}

export function MobileStickyBar() {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 500)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-navy/95 px-3 pt-3 backdrop-blur-xl transition-transform duration-300 sm:hidden ${
        show ? 'translate-y-0' : 'translate-y-full'
      }`}
      style={{ paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="flex gap-2">
        <a
          href="/cursos/ensino-medio"
          className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-sun/40 px-2 py-2 text-center leading-tight text-sun"
        >
          <span className="text-[10px] font-semibold uppercase tracking-wider text-white/60">Ensino Médio</span>
          <span className="text-sm font-extrabold">Matricule-se</span>
        </a>
        <a
          href={getWhatsAppLink()}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackLead('barra-mobile')}
          className="relative flex flex-[1.6] items-center justify-center gap-2 overflow-hidden rounded-2xl bg-whatsapp px-3 py-3.5 text-[15px] font-extrabold uppercase tracking-wide text-white shadow-[0_8px_24px_-6px_rgba(37,211,102,0.7)]"
        >
          <WhatsAppIcon className="h-5 w-5" /> Falar agora
        </a>
      </div>
    </div>
  )
}

export function CookieBanner({ forceOpen, onClose }: { forceOpen: boolean; onClose: () => void }) {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (getConsent() === null) setVisible(true)
    else loadTrackers()
  }, [])
  useEffect(() => {
    if (forceOpen) setVisible(true)
  }, [forceOpen])

  if (!visible) return null
  const choose = (v: 'accepted' | 'rejected') => {
    setConsent(v)
    setVisible(false)
    onClose()
  }
  return (
    <div role="dialog" aria-live="polite" aria-label="Aviso de cookies"
      className="fixed inset-x-3 bottom-24 z-50 sm:bottom-3 mx-auto max-w-xl rounded-2xl border border-navy/10 bg-white p-4 shadow-2xl sm:rounded-3xl sm:p-5 sm:bottom-6 sm:left-6 sm:right-auto">
      <div className="flex gap-3">
        <Cookie className="h-6 w-6 shrink-0 text-electric" />
        <p className="text-xs text-navy/75 sm:text-sm">
          Usamos cookies para medir visitas e melhorar sua experiência. A análise só é ativada com o seu consentimento.
        </p>
      </div>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => choose('rejected')} className="flex-1 rounded-xl border border-navy/15 px-4 py-2.5 text-sm font-semibold text-navy hover:bg-mist">
          Recusar
        </button>
        <button type="button" onClick={() => choose('accepted')} className="flex-1 rounded-xl bg-electric px-4 py-2.5 text-sm font-bold text-white hover:bg-electric-600">
          Aceitar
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
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-navy/70 p-0 backdrop-blur-sm sm:items-center sm:p-6" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="privacy-title" onClick={(e) => e.stopPropagation()}
        className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-6 sm:rounded-3xl sm:p-10">
        <div className="flex items-start justify-between gap-4">
          <h2 id="privacy-title" className="text-2xl font-extrabold text-navy">Política de Privacidade</h2>
          <button type="button" onClick={onClose} aria-label="Fechar" className="grid h-10 w-10 place-items-center rounded-xl bg-mist text-navy"><X className="h-5 w-5" /></button>
        </div>
        <div className="mt-6 space-y-4 text-[15px] leading-relaxed text-navy/70">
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
