import { useEffect, useState } from 'react'
import { getWhatsAppLink } from '../../lib/whatsapp'
import { supabase } from '../../lib/supabase'
import { STATUS_LABEL, StudentShell } from './StudentShell'

export function StudentSupport() {
  const [message, setMessage] = useState('Olá! Sou aluno e preciso de ajuda.')
  const link = getWhatsAppLink(message)

  useEffect(() => {
    if (!supabase) return
    void supabase.rpc('student_dashboard').then(({ data }) => {
      const first = Array.isArray(data) ? data[0] : null
      if (!first) return
      const stage = STATUS_LABEL[String(first.display_status)] ?? String(first.display_status)
      setMessage(`Olá! Sou aluno. Matrícula ${String(first.enrollment_id).slice(0, 8)}. Etapa atual: ${stage}.`)
    })
  }, [])

  return (
    <StudentShell title="Suporte">
      {link ? (
        <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-2xl bg-whatsapp px-5 py-3 font-bold text-white">Falar no WhatsApp</a>
      ) : (
        <p className="text-navy/70">O WhatsApp de atendimento ainda não foi cadastrado. Seu pedido pode ser feito pelo formulário da página inicial.</p>
      )}
    </StudentShell>
  )
}
