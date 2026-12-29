import { useState } from 'react'
import { adminWhatsAppMessages, phoneLooksValid } from '../lib/conversion'
import { whatsappHref } from '../lib/csv'

export function AdminWhatsAppActions({
  phone,
  name,
  stage,
  courseTitle,
  enrollmentId,
  rejectionReason,
  only,
  welcome,
}: {
  phone: string
  name: string
  stage?: string
  courseTitle?: string
  enrollmentId?: string
  rejectionReason?: string
  /** Mostra só as mensagens que fazem sentido na tela. */
  only?: string[]
  welcome?: string
}) {
  const [copied, setCopied] = useState('')
  if (!phoneLooksValid(phone)) {
    return <p className="mt-2 text-sm text-navy/60">Sem telefone válido para chamar no WhatsApp.</p>
  }
  const messages = adminWhatsAppMessages({ name, stage, courseTitle, enrollmentId, rejectionReason, welcome }).filter((item) => !only || only.includes(item.id))

  const copy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(id)
    } catch {
      setCopied('')
    }
  }

  return (
    <div className="mt-3 space-y-2">
      <p className="text-xs font-bold uppercase tracking-wider text-navy/55">Mensagens prontas</p>
      {messages.map((item) => {
        const href = whatsappHref(phone, item.text)
        return (
          <div key={item.id} className="rounded-xl bg-mist p-3">
            <p className="text-sm font-bold text-navy">{item.label}</p>
            <p className="mt-1 text-xs text-navy/70">{item.text}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className="rounded-xl border border-navy/15 min-h-[44px] px-3 py-2 text-xs font-bold text-navy" onClick={() => void copy(item.id, item.text)}>
                {copied === item.id ? 'Copiado' : 'Copiar'}
              </button>
              {href && (
                <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center rounded-xl bg-navy min-h-[44px] px-3 py-2 text-xs font-bold text-white">
                  Abrir WhatsApp
                </a>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
