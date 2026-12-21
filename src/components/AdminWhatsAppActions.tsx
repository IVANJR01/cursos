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
}: {
  phone: string
  name: string
  stage?: string
  courseTitle?: string
  enrollmentId?: string
  rejectionReason?: string
}) {
  const [copied, setCopied] = useState('')
  if (!phoneLooksValid(phone)) {
    return <p className="mt-2 text-sm text-navy/60">Telefone ausente ou inválido. As mensagens de WhatsApp ficam ocultas.</p>
  }
  const messages = adminWhatsAppMessages({ name, stage, courseTitle, enrollmentId, rejectionReason })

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
              <button type="button" className="rounded-xl border border-navy/15 px-3 py-2 text-xs font-bold text-navy" onClick={() => void copy(item.id, item.text)}>
                {copied === item.id ? 'Copiado' : 'Copiar'}
              </button>
              {href && (
                <a href={href} target="_blank" rel="noopener noreferrer" className="rounded-xl bg-navy px-3 py-2 text-xs font-bold text-white">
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
