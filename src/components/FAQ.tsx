import { useState } from 'react'
import { Plus } from 'lucide-react'
import { SectionTitle } from './ui'
import { OFERTA_MEDIO } from '../config/site'
import { useSiteSettings } from '../settings/SiteSettingsContext'

export function FAQ() {
  const { institutionReady, settings } = useSiteSettings()
  const [open, setOpen] = useState<number | null>(0)
  const faqs = [
    {
      q: 'Como funciona a conclusão dos estudos?',
      a: 'Você entra em contato, conta sua situação escolar e a equipe explica os requisitos. Qualquer processo formal depende das regras da instituição responsável, quando esses dados estiverem publicados.',
    },
    {
      q: 'Posso concluir o Ensino Fundamental?',
      a: 'Existem caminhos na Educação de Jovens e Adultos, conforme a legislação e a idade mínima. O seu caso é analisado no atendimento antes de qualquer etapa.',
    },
    {
      q: 'Posso concluir o Ensino Médio?',
      a: institutionReady
        ? `Com ${OFERTA_MEDIO.idadeMinima} anos ou mais e o Ensino Fundamental concluído, a modalidade cadastrada é ${settings.authorization_modality}.`
        : `Com ${OFERTA_MEDIO.idadeMinima} anos ou mais, a equipe orienta sobre os requisitos. Este site não promete aprovação nem certificado enquanto a instituição não estiver cadastrada.`,
    },
    {
      q: 'Quais documentos são necessários?',
      a: 'A lista depende da modalidade e da instituição. Ela é informada no atendimento.',
    },
    {
      q: 'Como funciona o atendimento?',
      a: 'O formulário registra o contato e, em seguida, você pode seguir a conversa pelo WhatsApp.',
    },
    {
      q: 'Qual o prazo?',
      a: institutionReady
        ? 'O prazo é o informado pela instituição cadastrada, depois da conclusão das etapas exigidas.'
        : 'O prazo só será informado quando os dados oficiais da instituição estiverem cadastrados.',
    },
    {
      q: 'O certificado possui validade nacional?',
      a: institutionReady
        ? `A instituição cadastrada é ${settings.certifying_institution_name}, CNPJ ${settings.cnpj}, ato ${settings.authorization_act}. Confira a autorização nos canais oficiais antes de decidir.`
        : 'Este site não afirma validade nacional nem autorização enquanto nome, CNPJ e ato da instituição não estiverem cadastrados. Peça orientação e consulte os canais oficiais.',
    },
  ]

  return (
    <section id="faq" className="bg-mist py-14 sm:py-20">
      <div className="container-x max-w-3xl">
        <SectionTitle eyebrow="Dúvidas" title="Perguntas frequentes" />
        <div className="space-y-3">
          {faqs.map((f, i) => {
            const isOpen = open === i
            return (
              <div key={f.q} className={`reveal overflow-hidden rounded-2xl border bg-white transition-shadow ${isOpen ? 'border-electric/30 shadow-card' : 'border-navy/5'}`}>
                <h3>
                  <button
                    type="button"
                    id={`faq-q-${i}`}
                    aria-expanded={isOpen}
                    aria-controls={`faq-a-${i}`}
                    onClick={() => setOpen(isOpen ? null : i)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-5 text-left font-display text-base font-bold text-navy sm:px-6 sm:text-lg"
                  >
                    {f.q}
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl transition ${isOpen ? 'rotate-45 bg-electric text-white' : 'bg-mist text-navy'}`}>
                      <Plus className="h-5 w-5" />
                    </span>
                  </button>
                </h3>
                <div id={`faq-a-${i}`} role="region" aria-labelledby={`faq-q-${i}`} className={`grid transition-all duration-300 ${isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                  <div className="overflow-hidden">
                    <p className="px-5 pb-6 text-[15px] leading-relaxed text-navy/65 sm:px-6">{f.a}</p>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
