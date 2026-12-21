import { useState } from 'react'
import { EXPRESS_STAGES, courseSlugFromStage, expressLeadWhatsAppMessage, type ExpressStage } from '../lib/conversion'
import { saveLead } from '../lib/leads'
import { isValidWhatsApp, maskWhatsApp } from '../lib/validators'
import { getWhatsAppLink, getWhatsAppNumber } from '../lib/whatsapp'

const CONSENT_TEXT = 'Autorizo o contato pelo WhatsApp e concordo com a Política de Privacidade (LGPD).'

export function ExpressLeadForm({
  defaultStage = '',
  courseSlug = '',
  source = 'formulario',
}: {
  defaultStage?: ExpressStage | ''
  courseSlug?: string
  source?: string
}) {
  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [etapa, setEtapa] = useState<ExpressStage | ''>(defaultStage)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  const submit = async () => {
    if (nome.trim().length < 3) {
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
        fullName: nome,
        phone: telefone,
        stageInterest: etapa,
        courseSlug: courseSlug || courseSlugFromStage(etapa),
        source: source.slice(0, 40),
        consentText: CONSENT_TEXT,
      })
      setDone(true)
    } catch {
      setError('Não foi possível registrar seu contato. Tente de novo em instantes.')
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    const wa = getWhatsAppNumber() ? getWhatsAppLink(expressLeadWhatsAppMessage(nome, etapa || 'a etapa escolhida')) : null
    return (
      <div role="status" className="space-y-3">
        {wa ? (
          <>
            <p className="text-sm text-navy/75">Seu contato foi salvo. Você pode seguir a conversa no WhatsApp.</p>
            <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-touch inline-flex w-full items-center justify-center rounded-2xl bg-sun px-5 font-extrabold text-navy">
              Continuar no WhatsApp
            </a>
          </>
        ) : (
          <p className="text-sm text-navy/75">Recebemos seu pedido. A equipe retorna assim que o canal de atendimento estiver disponível.</p>
        )}
      </div>
    )
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <label className="block text-sm font-semibold text-navy">Nome completo
        <input className="btn-touch mt-1 w-full rounded-2xl border border-navy/10 px-4 text-base" value={nome} onChange={(e) => setNome(e.target.value)} required autoComplete="name" />
      </label>
      <label className="block text-sm font-semibold text-navy">WhatsApp
        <input className="btn-touch mt-1 w-full rounded-2xl border border-navy/10 px-4 text-base" type="tel" inputMode="numeric" placeholder="(DD) 9XXXX-XXXX" value={telefone} onChange={(e) => setTelefone(maskWhatsApp(e.target.value))} required />
      </label>
      <fieldset>
        <legend className="text-sm font-semibold text-navy">Etapa desejada</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {EXPRESS_STAGES.map((op) => (
            <label key={op} className="cursor-pointer">
              <input type="radio" className="peer sr-only" checked={etapa === op} onChange={() => setEtapa(op)} />
              <span className="btn-touch flex items-center justify-center rounded-2xl border border-navy/10 px-3 text-sm font-semibold peer-checked:border-electric peer-checked:text-electric">{op}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="text-xs text-navy/60">{CONSENT_TEXT}</p>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={busy} className="btn-touch w-full rounded-2xl bg-sun px-5 font-extrabold text-navy disabled:opacity-60">
        {busy ? 'Salvando…' : 'Salvar e continuar'}
      </button>
    </form>
  )
}
