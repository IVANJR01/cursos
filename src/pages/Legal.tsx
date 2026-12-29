import { PublicShell } from './PublicShell'

export function Terms() {
  return (
    <PublicShell title="Termos de uso">
      <p className="rounded-3xl bg-white p-6 leading-relaxed text-navy/75 shadow-card sm:p-8">
        Este site presta orientação sobre conclusão de estudos. Condições de matrícula, avaliação e certificação dependem da instituição responsável e são informadas antes da contratação. O certificado é emitido por essa instituição, e não por este site, somente depois da aprovação e da entrega dos documentos exigidos.
      </p>
    </PublicShell>
  )
}

export function Privacy() {
  return (
    <PublicShell title="Privacidade">
      <p className="rounded-3xl bg-white p-6 leading-relaxed text-navy/75 shadow-card sm:p-8">
        Coletamos nome, WhatsApp e etapa de interesse quando você envia o formulário, com o seu consentimento, para retornar o contato. Dados de matrícula, quando existirem, ficam restritos à sua conta e à equipe autorizada.
      </p>
    </PublicShell>
  )
}
