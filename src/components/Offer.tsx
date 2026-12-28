import { ArrowRight, BadgeCheck, LifeBuoy, Zap, CalendarClock, FileSearch, Laptop, ListChecks, Mail, ShieldCheck, Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { usePresell } from '../catalog/PresellContext'
import { useExpressLead } from '../conversion/ExpressLeadContext'
import { OFERTA_MEDIO } from '../config/site'
import { useSiteSettings } from '../settings/SiteSettingsContext'
import { trackLead } from '../lib/tracking'

const stepsReady = [
  { icon: Laptop, t: 'Faça a prova online', d: `${OFERTA_MEDIO.questoes} questões de múltipla escolha, pelo celular ou computador.` },
  { icon: Trophy, t: 'Seja aprovado', d: 'A aprovação segue as regras da instituição responsável.' },
  { icon: Mail, t: 'Receba o certificado', d: 'O envio segue o prazo informado pela instituição.' },
]

const stepsNeutral = [
  { icon: Laptop, t: 'Conte sua situação', d: 'Diga até que série você estudou. A equipe analisa o seu caso.' },
  { icon: Trophy, t: 'Conheça os requisitos', d: 'Você recebe a lista de documentos e entende como é a avaliação.' },
  { icon: Mail, t: 'Faça sua matrícula', d: 'Comece só depois de tirar suas dúvidas e saber todas as condições.' },
]

const uses = ['Faculdade', 'Curso técnico', 'Concursos', 'Emprego', 'Promoção']

export function Offer() {
  const { settings, institutionReady } = useSiteSettings()
  const { courses } = usePresell()
  const { openLead } = useExpressLead()
  const medio = courses.find((course) => course.stage === 'medio')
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
              : <>Entenda os requisitos, os documentos e a avaliação antes de se matricular. Sem letras miúdas.</>}
          </p>
        </div>

        {/* números grandes */}
        <div className="reveal mx-auto mt-8 grid max-w-4xl grid-cols-3 gap-3 sm:gap-6">
          {[
            { n: institutionReady ? String(OFERTA_MEDIO.questoes) : `${OFERTA_MEDIO.idadeMinima}+`, l: institutionReady ? 'questões de múltipla escolha' : 'anos é a idade mínima' },
            { n: 'Online', l: institutionReady ? 'de onde você estiver' : 'atendimento de onde você estiver' },
            { n: institutionReady ? String(OFERTA_MEDIO.prazoDiasUteis) : '3', l: institutionReady ? 'dias úteis é o prazo informado para o certificado' : 'passos para começar' },
          ].map((x) => (
            <div key={x.l} className="rounded-2xl border border-white/10 bg-white/[0.04] px-2 py-4 sm:rounded-3xl text-center backdrop-blur sm:p-8">
              <p className="break-words font-display text-[1.5rem] font-extrabold leading-none text-sun min-[400px]:text-[1.75rem] sm:text-5xl">{x.n}</p>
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
              <h3 className="text-xl font-extrabold text-white">{institutionReady ? 'Certificado' : 'Certificação sem surpresa'}</h3>
            </div>
            <p className="mt-3 text-[15px] text-white/75">
              {institutionReady
                ? `${settings.certifying_institution_name}. ${settings.authorization_act}. Modalidade: ${settings.authorization_modality}.`
                : 'O certificado é emitido pela instituição de ensino, depois da aprovação. Antes de pagar, peça o nome, o CNPJ e o ato de autorização. Concluir o Ensino Médio abre portas para:'}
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
                <h3 className="font-bold text-white">{institutionReady ? 'Consulta pública do certificado' : 'Consulta nos canais oficiais'}</h3>
                <p className="mt-1 text-sm text-white/65">
                  {institutionReady
                    ? 'A autenticidade é conferida no canal informado pela instituição.'
                    : 'Mostramos onde conferir a autorização da instituição nos canais oficiais.'}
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
                <h3 className="font-bold text-white">{institutionReady ? 'Envio digital' : 'Tudo pelo celular'}</h3>
                <p className="mt-1 text-sm text-white/65">
                  {institutionReady
                    ? 'O envio segue o prazo e o canal informados pela instituição.'
                    : 'Documentos e comprovantes são enviados pela Área do Aluno, pelo celular.'}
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
                <Zap className="h-3.5 w-3.5" /> {medio?.checkoutAvailable ? 'Matrícula aberta' : 'Comece por aqui'}
              </span>
              <h3 className="relative mt-4 text-2xl font-extrabold leading-tight sm:text-3xl">{medio?.checkoutAvailable ? 'Faça sua matrícula agora!' : 'Dê o primeiro passo agora!'}</h3>
              <p className="relative mt-2 text-[15px] font-medium text-navy/75">
                {medio?.checkoutAvailable
                  ? 'Preencha seus dados, escolha a forma de pagamento e envie o comprovante. A equipe confere e libera o seu acesso.'
                  : 'Deixe seu nome e WhatsApp. A equipe explica os requisitos, os valores e como começar.'}
              </p>
              <Link
                to={medio?.checkoutAvailable ? `/matricula/${medio.slug}` : '/cursos/ensino-medio'}
                onClick={() => trackLead('pagar-prova')}
                className="group relative mt-6 flex w-full items-center justify-center gap-2.5 rounded-2xl bg-navy px-6 py-5 text-base font-extrabold uppercase tracking-wide text-white transition hover:-translate-y-0.5 hover:bg-navy-800"
              >
                {medio?.checkoutAvailable ? 'Quero me matricular' : 'Conhecer o Ensino Médio'} <ArrowRight className="h-5 w-5 text-sun transition group-hover:translate-x-1" />
              </Link>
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
              <button
                type="button"
                onClick={() => openLead({ stage: 'Ensino Médio', courseSlug: 'ensino-medio', source: 'apoio-prova' })}
                className="group relative mt-6 flex w-full items-center justify-center gap-2.5 rounded-2xl bg-white px-6 py-5 text-base font-extrabold uppercase tracking-wide text-electric transition hover:-translate-y-0.5"
              >
                Clique aqui e conheça <ArrowRight className="h-5 w-5 transition group-hover:translate-x-1" />
              </button>
            </div>
          </div>
          <p className="flex items-center gap-2 text-center text-xs text-white/50">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            Requisitos: ter {OFERTA_MEDIO.idadeMinima} anos ou mais e o Ensino Fundamental concluído.
          </p>
          <p className="flex items-center gap-2 text-center text-xs text-white/40">
            <ListChecks className="h-4 w-4 shrink-0" />
            {institutionReady
              ? 'O certificado depende das regras e da documentação exigidas pela instituição.'
              : 'O certificado depende da aprovação e da documentação exigida pela instituição.'}
          </p>
        </div>
      </div>
    </section>
  )
}
