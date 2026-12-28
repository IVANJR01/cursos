import { SectionTitle } from './ui'

const items = [
  { q: 'O pagamento libera a matrícula na hora?', a: 'Não. Pix e link externo ficam pendentes até a conferência da equipe. Voltar de um link de pagamento não aprova a matrícula.' },
  { q: 'Como fico sabendo o valor?', a: 'Quando o curso não mostra o preço no site, peça atendimento. A equipe informa o valor e as condições antes de qualquer pagamento.' },
  { q: 'O certificado sai em prazo fixo?', a: 'Não. O prazo depende da conclusão das etapas exigidas e da instituição que emite o documento. Desconfie de quem promete certificado sem avaliação.' },
  { q: 'Posso começar pelo celular?', a: 'Sim. O cadastro, a matrícula e o envio de comprovante foram pensados para telas pequenas, com botões grandes e campos legíveis.' },
]

export function Objections() {
  return (
    <section id="objecoes" className="bg-white py-14 sm:py-20">
      <div className="container-x">
        <SectionTitle eyebrow="Antes de decidir" title="Dúvidas comuns, respostas diretas" subtitle="O que este processo faz e o que ele não promete." />
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <article key={item.q} className="rounded-2xl bg-mist p-5 shadow-card">
              <h3 className="text-lg font-extrabold text-navy">{item.q}</h3>
              <p className="mt-2 text-[15px] text-navy/75">{item.a}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
