import { ArrowRight, BadgeCheck, LifeBuoy, Zap, CalendarClock, FileSearch, Laptop, ListChecks, Mail, ShieldCheck, Trophy } from 'lucide-react'
import { OFERTA_MEDIO } from '../config/site'
import { useSiteSettings } from '../settings/SiteSettingsContext'
import { trackLead } from '../lib/tracking'

const stepsReady = [
  { icon: Laptop, t: 'Faça a prova online', d: `${OFERTA_MEDIO.questoes} questões de múltipla escolha, pelo celular ou computador.` },
  { icon: Trophy, t: 'Seja aprovado', d: 'A aprovação segue as regras da instituição cadastrada.' },
  { icon: Mail, t: 'Receba o certificado', d: 'O envio segue o prazo informado pela instituição cadastrada.' },
]

const stepsNeutral = [
  { icon: Laptop, t: 'Conte sua situação', d: 'A equipe registra o contato e orienta os requisitos.' },
  { icon: Trophy, t: 'Confira as regras', d: 'Modalidade, documentos e avaliação só são descritos com dados oficiais.' },
  { icon: Mail, t: 'Siga o encaminhamento', d: 'Nenhuma promessa de certificado é exibida enquanto a instituição não estiver cadastrada.' },
]

const uses = ['Faculdade', 'Curso técnico', 'Concursos', 'Emprego', 'Promoção']

export function Offer() {
  const { settings, institutionReady } = useSiteSettings()
  const steps = institutionReady ? stepsReady : stepsNeutral
  return (
    <section id="ensino-medio-online" className="relative overflow-hidden bg-navy py-14 sm:py-28">
      <div className="absolute inset-0 grid-bg" aria-hidden />
      <div className="absolute -left-40 top-20 h-96 w-96 rounded-full bg-electric/30 blur-[120px]" aria-hidden />
      <div className="absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-sun/20 blur-[120px]" aria-hidden />

      <div className="container-x relative">
        <div className="reveal mx-auto max-w-3xl text-center">
          <span className="eyebrow border-sun/40 bg-sun text-navy">{institutionReady ? 'Ensino Médio · Prova online' : 'Ensino Médio'}</span>
          <h2 className="mt-5 text-[2.2rem] font-extrabold leading-[1.05] text-white sm:text-5xl lg:text-6xl">
            {institutionReady
              ? <>Termine o Ensino Médio com <span className="text-gradient-sun animate-shine">uma prova online</span></>
              : <>Termine o Ensino Médio com <span className="text-gradient-sun animate-shine">orientação clara</span></>}
          </h2>
          <p className="mt-4 text-base text-white/70 sm:mt-5 sm:text-xl">
            {institutionReady
              ? <>São {OFERTA_MEDIO.questoes} questões de múltipla escolha. Passou na prova, o certificado segue o prazo informado pela instituição.</>
              : <>Orientação sobre conclusão do Ensino Médio. Os dados da instituição certificadora serão publicados quando estiverem cadastrados.</>}
          </p>
        </div>

        {/* números grandes */}
        <div className="reveal mx-auto mt-8 grid max-w-4xl grid-cols-3 gap-3 sm:gap-6">
          {[
            { n: institutionReady ? String(OFERTA_MEDIO.questoes) : '—', l: institutionReady ? 'questões de múltipla escolha' : 'avaliação descrita após o cadastro institucional' },
            { n: institutionReady ? 'Web' : 'Chat', l: institutionReady ? 'de onde você estiver' : 'orientação antes de qualquer etapa' },
            { n: institutionReady ? String(OFERTA_MEDIO.prazoDiasUteis) : '—', l: institutionReady ? 'prazo informado pela instituição' : 'prazo publicado após o cadastro institucional' },
          ].map((x) => (
            <div key={x.l} className="rounded-2xl border border-white/10 bg-white/[0.04] px-2 py-4 sm:rounded-3xl text-center backdrop-blur sm:p-8">
              <p className="break-words font-display text-[1.65rem] font-extrabold leading-none text-sun sm:text-6xl">{x.n}</p>
              <p className="mt-2 text-xs font-medium leading-snug text-white/70 sm:text-base">{x.l}</p>
            </div>
          ))}
        </div>

        {/* passo a passo */}
        <ol className="mx-auto mt-6 grid max-w-4xl gap-3 sm:grid-cols-3 sm:gap-6">
          {steps.map(({ icon: Icon, t, d }, i) => (
            <li key={t} className="reveal relative flex items-start gap-4 rounded-2xl bg-white p-4 shadow-card sm:block sm:rounded-3xl sm:p-6" style={{ transitionDelay: `${i * 90}ms` }}>
              <div className="flex shrink-0 items-center gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-electric to-electric-600 text-white shadow-blue">
                  <Icon className="h-6 w-6" />
                </span>
                <span className="hidden font-display text-sm font-extrabold uppercase tracking-wider text-electric sm:inline">Passo {i + 1}</span>
              </div>
              <div>
                <p className="font-display text-[11px] font-extrabold uppercase tracking-wider text-electric sm:hidden">Passo {i + 1}</p>
                <h3 className="text-base font-bold text-navy sm:mt-4 sm:text-lg">{t}</h3>
                <p className="mt-0.5 text-sm text-navy/60 sm:mt-1 sm:text-[15px]">{d}</p>
              </div>
            </li>
          ))}
        </ol>

        {/* validade + envio + consulta */}
        <div className="mx-auto mt-6 grid max-w-4xl gap-3 sm:gap-6 lg:grid-cols-2">
          <div className="reveal rounded-3xl border border-sun/30 bg-sun/10 p-5 sm:p-8">
            <div className="flex items-center gap-3">
              <BadgeCheck className="h-7 w-7 text-sun" />
              <h3 className="text-xl font-extrabold text-white">{institutionReady ? 'Certificado' : 'Orientação sobre certificação'}</h3>
            </div>
            <p className="mt-3 text-[15px] text-white/75">
              {institutionReady
                ? `${settings.certifying_institution_name}. ${settings.authorization_act}. Modalidade: ${settings.authorization_modality}.`
                : 'Enquanto nome, CNPJ e ato de autorização não estiverem cadastrados, este site não afirma validade, prazo ou garantia de certificado. A equipe orienta e encaminha a consulta oficial.'}
            </p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {uses.map((u) => (
                <li key={u} className="rounded-full bg-white/10 px-3.5 py-1.5 text-sm font-semibold text-white">{u}</li>
              ))}
            </ul>
          </div>

          <div className="reveal grid gap-3 sm:gap-6">
            <div className="flex gap-4 rounded-3xl border border-white/10 bg-white/[0.04] p-5 sm:p-6">
              <FileSearch className="h-7 w-7 shrink-0 text-electric-400" />
              <div>
                <h3 className="font-bold text-white">Consulta pública do certificado</h3>
                <p className="mt-1 text-sm text-white/65">
                  {institutionReady
                    ? 'A consulta de autenticidade fica no canal informado pela instituição cadastrada.'
                    : 'A consulta oficial só será indicada quando os dados da instituição estiverem cadastrados.'}
                </p>
                {institutionReady && settings.certificate_consult_url && (
                  <a href={settings.certificate_consult_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm font-semibold text-sun underline underline-offset-2">
                    Consultar certificado
                  </a>
                )}
              </div>
            </div>
            <div className="flex gap-4 rounded-3xl border border-white/10 bg-white/[0.04] p-5 sm:p-6">
              <CalendarClock className="h-7 w-7 shrink-0 text-electric-400" />
              <div>
                <h3 className="font-bold text-white">Envio digital</h3>
                <p className="mt-1 text-sm text-white/65">
                  {institutionReady
                    ? 'O envio segue o prazo e o canal informados pela instituição cadastrada.'
                    : 'Nenhum prazo de envio é prometido enquanto a instituição não estiver cadastrada.'}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="reveal mx-auto mt-10 flex max-w-5xl flex-col items-center gap-5">
          <div className="grid w-full gap-4 sm:gap-6 lg:grid-cols-2">
            {/* Opção 1: pagar e fazer a prova */}
            <div className="relative overflow-hidden rounded-[32px] bg-sun p-7 text-navy shadow-glow sm:p-9">
              <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/40 blur-2xl" aria-hidden />
              <span className="relative inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-sun">
                <Zap className="h-3.5 w-3.5" /> Mais rápido
              </span>
              <h3 className="relative mt-4 text-2xl font-extrabold leading-tight sm:text-3xl">Veja o Ensino Médio</h3>
              <p className="relative mt-2 text-[15px] font-medium text-navy/75">
                O pagamento direto só aparece quando houver preço e meio de pagamento configurados. Caso contrário, o caminho é o atendimento.
              </p>
              <a
                href="/cursos/ensino-medio"
                onClick={() => trackLead('pagar-prova')}
                className="group relative mt-6 flex w-full items-center justify-center gap-2.5 rounded-2xl bg-navy px-6 py-5 text-base font-extrabold uppercase tracking-wide text-white transition hover:-translate-y-0.5 hover:bg-navy-800"
              >
                Ver o curso <ArrowRight className="h-5 w-5 text-sun transition group-hover:translate-x-1" />
              </a>
            </div>

            {/* Opção 2: não se sente pronto */}
            <div className="relative overflow-hidden rounded-[32px] border border-electric/40 bg-gradient-to-br from-electric to-electric-600 p-7 text-white shadow-blue sm:p-9">
              <div className="absolute -bottom-12 -right-12 h-44 w-44 rounded-full bg-white/15 blur-2xl" aria-hidden />
              <span className="relative inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white">
                <LifeBuoy className="h-3.5 w-3.5" /> Medo da prova?
              </span>
              <h3 className="relative mt-4 text-2xl font-extrabold leading-tight sm:text-3xl">
                Não se sente pronto para a prova? <span className="text-sun">Temos a solução para você!</span>
              </h3>
              <a
                href="/#contato"
                onClick={() => trackLead('apoio-prova')}
                className="group relative mt-6 flex w-full items-center justify-center gap-2.5 rounded-2xl bg-white px-6 py-5 text-base font-extrabold uppercase tracking-wide text-electric transition hover:-translate-y-0.5"
              >
                Clique aqui e conheça <ArrowRight className="h-5 w-5 transition group-hover:translate-x-1" />
              </a>
            </div>
          </div>
          <p className="flex items-center gap-2 text-center text-xs text-white/50">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            Requisitos: ter {OFERTA_MEDIO.idadeMinima} anos ou mais e o Ensino Fundamental concluído.
          </p>
          <p className="flex items-center gap-2 text-center text-xs text-white/40">
            <ListChecks className="h-4 w-4 shrink-0" />
            {institutionReady
              ? 'O certificado depende das regras e da documentação exigidas pela instituição cadastrada.'
              : 'Qualquer etapa de certificação só será descrita depois que os dados oficiais da instituição forem cadastrados.'}
          </p>
        </div>
      </div>
    </section>
  )
}
