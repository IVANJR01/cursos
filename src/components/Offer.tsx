import { BadgeCheck, FileSearch, LifeBuoy, ShieldCheck } from 'lucide-react'
import { useExpressLead } from '../conversion/ExpressLeadContext'
import { OFERTA_MEDIO } from '../config/site'
import { useSiteSettings } from '../settings/SiteSettingsContext'

const uses = ['Faculdade', 'Curso técnico', 'Concursos', 'Emprego', 'Promoção']

export function Offer() {
  const { settings, institutionReady } = useSiteSettings()
  const { openLead } = useExpressLead()
  return (
    <section id="ensino-medio-online" className="relative overflow-hidden bg-navy py-14 sm:py-28">
      <div className="absolute inset-0 grid-bg" aria-hidden />
      <div className="absolute -left-40 top-20 h-96 w-96 rounded-full bg-electric/30 blur-[120px]" aria-hidden />
      <div className="absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-sun/20 blur-[120px]" aria-hidden />

      <div className="container-x relative">
        <div className="reveal mx-auto max-w-3xl text-center">
          <span className="eyebrow border-sun/40 bg-sun text-navy">{institutionReady ? 'Ensino Médio · Prova online' : 'Ensino Médio'}</span>
          <h2 className="mt-5 text-[1.9rem] font-extrabold leading-[1.05] text-white sm:text-5xl lg:text-6xl">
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
            { n: institutionReady ? String(OFERTA_MEDIO.prazoDiasUteis) : '4', l: institutionReady ? 'dias úteis é o prazo informado para o certificado' : 'passos, do contato ao certificado' },
          ].map((x) => (
            <div key={x.l} className="rounded-2xl border border-white/10 bg-white/[0.04] px-2 py-4 sm:rounded-3xl text-center backdrop-blur sm:p-8">
              <p className="font-display text-[1.15rem] min-[360px]:text-[1.5rem] font-extrabold leading-none text-sun min-[400px]:text-[1.75rem] sm:text-5xl">{x.n}</p>
              <p className="mt-2 text-xs font-medium leading-snug text-white/70 sm:text-base">{x.l}</p>
            </div>
          ))}
        </div>

        {/* validade + envio + consulta */}
        <div className="mx-auto mt-3 grid max-w-4xl gap-3 sm:mt-6 sm:gap-6 lg:grid-cols-2">
          <div className="reveal rounded-3xl border border-sun/30 bg-sun/10 p-4 sm:p-8">
            <div className="flex items-center gap-3">
              <BadgeCheck className="h-7 w-7 text-sun" />
              <h3 className="text-xl font-extrabold text-white">{institutionReady ? 'Certificado' : 'Onde o Ensino Médio é pedido'}</h3>
            </div>
            {institutionReady && (
              <p className="mt-2 text-sm text-white/75 sm:mt-3 sm:text-[15px]">
                {`${settings.certifying_institution_name}. ${settings.authorization_act}. Modalidade: ${settings.authorization_modality}.`}
              </p>
            )}
            <ul className="mt-3 flex flex-wrap gap-1.5 sm:mt-4 sm:gap-2" aria-label="Onde o Ensino Médio é pedido">
              {uses.map((u) => (
                <li key={u} className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-white sm:px-3.5 sm:py-1.5 sm:text-sm">{u}</li>
              ))}
            </ul>
          </div>

          <div className="reveal flex gap-3 rounded-3xl border border-white/10 bg-white/[0.04] p-4 sm:gap-4 sm:p-6">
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
        </div>

        <div className="reveal mx-auto mt-3 flex max-w-5xl flex-col items-center gap-3 sm:mt-6 sm:gap-5">
          <button
            type="button"
            onClick={() => openLead({ stage: 'Ensino Médio', courseSlug: 'ensino-medio', source: 'apoio-prova' })}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 text-center text-[15px] font-semibold text-white underline decoration-sun decoration-2 underline-offset-4 transition hover:text-sun"
          >
            <LifeBuoy className="h-5 w-5 shrink-0 text-sun" /> Com medo da prova? Fale com a gente
          </button>
          <p className="flex items-center gap-2 text-center text-xs text-white/70">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            Requisitos: ter {OFERTA_MEDIO.idadeMinima} anos ou mais e o Ensino Fundamental concluído.
          </p>
        </div>
      </div>
    </section>
  )
}
