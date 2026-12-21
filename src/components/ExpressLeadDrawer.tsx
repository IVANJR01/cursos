import { useEffect, useId, useState } from 'react'
import { X } from 'lucide-react'
import { useExpressLead } from '../conversion/ExpressLeadContext'
import { EXPRESS_STAGES, courseSlugFromStage, expressLeadWhatsAppMessage, type ExpressStage } from '../lib/conversion'
import { saveLead } from '../lib/leads'
import { trackLead } from '../lib/tracking'
import { isValidWhatsApp, maskWhatsApp } from '../lib/validators'
import { getWhatsAppLink, getWhatsAppNumber } from '../lib/whatsapp'
import { useSiteSettings } from '../settings/SiteSettingsContext'

const CONSENT_TEXT = 'Autorizo o contato pelo WhatsApp e concordo com a Política de Privacidade (LGPD).'

const field =
  'btn-touch w-full rounded-2xl border bg-white px-4 py-3 text-base text-navy placeholder:text-navy/40 outline-none transition focus:border-electric focus:ring-4 focus:ring-electric/15'

export function ExpressLeadDrawer() {
  const { open, stage, courseSlug, source, closeLead } = useExpressLead()
  const { settings } = useSiteSettings()
  const titleId = useId()
  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [etapa, setEtapa] = useState<ExpressStage | ''>('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!open) return
    setEtapa(stage)
    setError('')
    setDone(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeLead()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, stage, closeLead])

  if (!open) return null

  const submit = async () => {
    const name = nome.trim()
    if (name.length < 3) {
      setError('Digite seu nome completo.')
      return
    }
    if (!isValidWhatsApp(telefone)) {
      setError('Digite um WhatsApp no formato (DD) 9XXXX-XXXX.')
      return
    }
    if (etapa !== 'Ensino Fundamental' && etapa !== 'Ensino Médio') {
      setError('Escolha Ensino Fundamental ou Ensino Médio.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await saveLead({
        fullName: name,
        phone: telefone,
        stageInterest: etapa,
        courseSlug: courseSlug || courseSlugFromStage(etapa),
        source: source.slice(0, 40) || 'drawer',
        consentText: CONSENT_TEXT,
      })
      trackLead(source)
      setDone(true)
    } catch {
      setError('Não foi possível registrar seu contato. Tente de novo em instantes.')
    } finally {
      setBusy(false)
    }
  }

  const waMessage = expressLeadWhatsAppMessage(nome, etapa || 'a etapa escolhida')
  const waLink = getWhatsAppNumber() ? getWhatsAppLink(waMessage) : null

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-navy/60 p-0 sm:items-center sm:p-6" onClick={closeLead}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-card sm:rounded-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-xl font-extrabold text-navy">
            {done ? 'Pedido registrado' : 'Atendimento rápido'}
          </h2>
          <button type="button" onClick={closeLead} aria-label="Fechar" className="grid h-12 w-12 place-items-center rounded-2xl bg-mist text-navy">
            <X className="h-5 w-5" />
          </button>
        </div>

        {done ? (
          <div className="mt-4 space-y-4" role="status">
            {waLink ? (
              <>
                <p className="text-sm text-navy/75">Seu contato foi salvo. Você pode seguir a conversa no WhatsApp.</p>
                <a
                  href={waLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-touch inline-flex w-full items-center justify-center rounded-2xl bg-sun px-5 font-extrabold text-navy"
                >
                  Continuar no WhatsApp
                </a>
              </>
            ) : (
              <p className="text-sm text-navy/75">Recebemos seu pedido. A equipe retorna assim que o canal de atendimento estiver disponível.</p>
            )}
            <button type="button" onClick={closeLead} className="btn-touch w-full rounded-2xl border border-navy/15 font-bold text-navy">
              Fechar
            </button>
          </div>
        ) : (
          <form
            className="mt-4 space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              void submit()
            }}
          >
            <p className="text-sm text-navy/70">Informe só o essencial. O contato é gravado antes de qualquer conversa.</p>
            <label className="block text-sm font-semibold text-navy">
              Nome completo
              <input className={`${field} mt-1 border-navy/10`} autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} required />
            </label>
            <label className="block text-sm font-semibold text-navy">
              WhatsApp
              <input
                className={`${field} mt-1 border-navy/10`}
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="(DD) 9XXXX-XXXX"
                value={telefone}
                onChange={(e) => setTelefone(maskWhatsApp(e.target.value))}
                required
              />
            </label>
            <fieldset>
              <legend className="text-sm font-semibold text-navy">Etapa desejada</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {EXPRESS_STAGES.map((op) => (
                  <label key={op} className="cursor-pointer">
                    <input type="radio" name="etapa-express" className="peer sr-only" checked={etapa === op} onChange={() => setEtapa(op)} />
                    <span className="btn-touch flex items-center justify-center rounded-2xl border border-navy/10 px-3 text-sm font-semibold text-navy/80 peer-checked:border-electric peer-checked:bg-electric/5 peer-checked:text-electric">
                      {op}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="text-xs text-navy/60">{CONSENT_TEXT} {settings.brand_name} usa esses dados só para o atendimento.</p>
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            <button type="submit" disabled={busy} className="btn-touch w-full rounded-2xl bg-sun px-5 font-extrabold text-navy disabled:opacity-60">
              {busy ? 'Salvando…' : 'Salvar e continuar'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
