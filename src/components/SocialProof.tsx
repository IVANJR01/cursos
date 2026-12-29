import { SectionTitle } from './ui'

/** Recortes reais de um mesmo aluno, sem nome, foto nem certificado. Autorização confirmada pelo responsável do site em 28/12/2026. */
const MESSAGES = [
  { src: '/provas/mensagem-1.webp', w: 620, h: 261, alt: 'Mensagens do aluno no WhatsApp: "Show" e "Muito obrigado".' },
  { src: '/provas/mensagem-2.webp', w: 620, h: 256, alt: 'Mensagens do aluno no WhatsApp: "Deu certo" e "Muito obrigado".' },
]

export function SocialProof() {
  return (
    <section id="provas" className="bg-mist py-12 sm:py-24">
      <div className="container-x">
        <SectionTitle
          eyebrow="Conversa real"
          title={<>O que um aluno <span className="text-electric">nos escreveu</span></>}
          subtitle="Mensagens recebidas pelo WhatsApp, sem o nome para proteger o aluno."
        />
        <div className="mx-auto max-w-md space-y-3 overflow-hidden rounded-3xl bg-[#0b0b0b] p-3 shadow-card">
          {MESSAGES.map((m) => (
            <img key={m.src} src={m.src} width={m.w} height={m.h} alt={m.alt} className="h-auto w-full rounded-2xl" />
          ))}
        </div>
      </div>
    </section>
  )
}
