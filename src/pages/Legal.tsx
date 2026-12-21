import { PublicShell } from './PublicShell'

export function Terms() {
  return (
    <PublicShell title="Termos de uso">
      <p className="text-navy/70">
        Este site presta orientação sobre conclusão de estudos. Condições de matrícula, avaliação e certificação dependem da instituição e só são apresentadas quando os dados oficiais estiverem cadastrados.
      </p>
    </PublicShell>
  )
}

export function Privacy() {
  return (
    <PublicShell title="Privacidade">
      <p className="text-navy/70">
        Coletamos nome, WhatsApp e etapa de interesse quando você envia o formulário, com o seu consentimento, para retornar o contato. Dados de matrícula, quando existirem, ficam restritos à sua conta e à equipe autorizada.
      </p>
    </PublicShell>
  )
}
