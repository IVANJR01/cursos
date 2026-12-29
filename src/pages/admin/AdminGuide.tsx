import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AdminShell } from './AdminShell'

type Step = { title: string; student: string; team: string; money: string; to?: string; action?: string }

const steps: Step[] = [
  { title: 'Contato', student: 'Vê o site, responde às perguntas e deixa nome e WhatsApp.', team: 'Abre Contatos e chama a pessoa no WhatsApp.', money: 'O gasto aqui é o anúncio, se você anunciar.', to: '/admin/leads', action: 'Abrir Contatos' },
  { title: 'Conta', student: 'Cria a conta de aluno e confirma pelo link do e-mail.', team: 'Nada. A conta nova sempre nasce como aluno, nunca como equipe.', money: 'Sem custo por conta criada.' },
  { title: 'Matrícula e pagamento', student: 'Escolhe o curso, paga e envia o comprovante, no caso do Pix.', team: 'Confere e confirma em Pagamentos. Se o Mercado Pago estiver configurado, a confirmação é automática.', money: 'Entra o valor da venda, menos a taxa do pagamento.', to: '/admin/financeiro', action: 'Abrir Pagamentos' },
  { title: 'Documentos', student: 'Envia RG (frente e verso), CPF, comprovante de endereço e histórico escolar.', team: 'Aprova ou recusa cada um na ficha do aluno, com o motivo.', money: 'Sem custo do sistema por documento analisado.', to: '/admin/matriculas?filtro=documentos', action: 'Abrir Alunos' },
  { title: 'Estudos', student: 'Assiste às aulas e faz os simulados que você publicou.', team: 'Cadastra e publica as aulas em Cursos e preço.', money: 'O custo é produzir o conteúdo.', to: '/admin/cursos', action: 'Abrir Cursos' },
  { title: 'Prova', student: 'O botão da prova aparece com o pagamento confirmado, a matrícula ativa e os documentos aprovados.', team: 'Cadastra o link da prova em Cursos e preço ou na ficha do aluno.', money: 'Veja se a instituição cobra por prova.', to: '/admin/matriculas', action: 'Abrir Alunos' },
  { title: 'Certificado', student: 'Acompanha a situação e abre o documento quando existir.', team: 'Anexa na ficha do aluno o arquivo que a instituição mandou. Quem certifica é a instituição, não o site.', money: 'Veja se a instituição cobra por emissão.', to: '/admin/matriculas', action: 'Abrir Alunos' },
]

export function AdminGuide() {
  const [index, setIndex] = useState(0)
  const step = steps[index]
  return (
    <AdminShell title="Ajuda: como funciona">
      <p className="max-w-2xl text-navy/75">Este é o caminho do aluno, do primeiro contato ao certificado. Toque em uma etapa para ver o que cada lado faz.</p>
      <ol className="mt-6 flex gap-2 overflow-x-auto pb-2">
        {steps.map((item, i) => (
          <li key={item.title} className="shrink-0">
            <button type="button" aria-current={i === index ? 'step' : undefined} onClick={() => setIndex(i)} className={`btn-touch rounded-2xl px-4 text-sm font-bold ${i === index ? 'bg-navy text-white' : 'bg-white text-navy shadow-card'}`}>
              {i + 1}. {item.title}
            </button>
          </li>
        ))}
      </ol>
      <section className="mt-4 rounded-3xl bg-white p-5 shadow-card sm:p-7" aria-live="polite">
        <h2 className="text-xl font-extrabold text-navy">{step.title}</h2>
        <dl className="mt-5 grid gap-6 md:grid-cols-3">
          <div><dt className="font-bold text-electric">O aluno</dt><dd className="mt-1 text-navy/80">{step.student}</dd></div>
          <div><dt className="font-bold text-electric">A equipe</dt><dd className="mt-1 text-navy/80">{step.team}</dd></div>
          <div><dt className="font-bold text-electric">O dinheiro</dt><dd className="mt-1 text-navy/80">{step.money}</dd></div>
        </dl>
        <div className="mt-6 flex flex-wrap gap-3">
          {index < steps.length - 1 && <button type="button" className="btn-dark" onClick={() => setIndex(index + 1)}>Próxima etapa</button>}
          {step.to && <Link to={step.to} className="btn-touch inline-flex items-center rounded-2xl border border-navy/15 px-5 font-bold text-navy">{step.action}</Link>}
        </div>
      </section>
      <section className="mt-8">
        <h2 className="text-xl font-extrabold text-navy">Quem acessa o quê</h2>
        <div className="mt-3 overflow-x-auto rounded-2xl bg-white shadow-card">
          <table className="w-full min-w-[30rem] text-left text-sm text-navy/80">
            <thead><tr className="border-b border-navy/10 text-navy"><th className="p-4" /><th className="p-4">Aluno</th><th className="p-4">Equipe</th></tr></thead>
            <tbody>
              <tr className="border-b border-navy/10"><th className="p-4 text-navy">Entrada</th><td className="p-4">/entrar</td><td className="p-4">/equipe</td></tr>
              <tr className="border-b border-navy/10"><th className="p-4 text-navy">Pagamentos</th><td className="p-4">Só os próprios</td><td className="p-4">De todos os alunos</td></tr>
              <tr className="border-b border-navy/10"><th className="p-4 text-navy">Documentos</th><td className="p-4">Só os próprios</td><td className="p-4">De todos, para analisar</td></tr>
              <tr><th className="p-4 text-navy">Preço e dados do site</th><td className="p-4">Não acessa</td><td className="p-4">Só administrador</td></tr>
            </tbody>
          </table>
        </div>
      </section>
      <p className="mt-6 text-navy/75">Para saber quanto sobra em cada venda, use o <Link to="/admin/simulador" className="font-bold text-electric">Simulador</Link>.</p>
    </AdminShell>
  )
}
