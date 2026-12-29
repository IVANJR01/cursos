import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, ChevronRight, Lock, Quote, ShieldCheck } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { usePresell } from '../catalog/PresellContext'
import { Logo } from '../components/Header'
import { WhatsAppIcon } from '../components/ui'
import { formatOfferPrice } from '../lib/checkout'
import { courseSlugFromStage } from '../lib/conversion'
import {
  CONTACT_STEP, IDADES, OBJETIVOS, PARCELAS_SEM_JUROS, PREPAROS, QUESTIONS, RECEIOS, RESULT_STEP, SITUACOES, VALORES, VALUE_STEP,
  canGoToCheckout, furthestStep, journeySource, journeyWhatsAppMessage, loadAnswers, showsValues, stageFor, stepAfter, stepBefore, storeAnswers,
  type Answers, type Caminho, type Preparo, type Receio,
} from '../lib/journey'
import { saveLead } from '../lib/leads'
import { supabaseConfigured } from '../lib/supabase'
import { trackJourneyStep, trackLead } from '../lib/tracking'
import { useTestimonials } from '../lib/useTestimonials'
import { isValidWhatsApp, maskWhatsApp } from '../lib/validators'
import { getWhatsAppLink } from '../lib/whatsapp'
import { useSiteSettings } from '../settings/SiteSettingsContext'

const CONSENT_TEXT = 'Autorizo o contato pelo WhatsApp sobre as minhas respostas e concordo com a Política de Privacidade (LGPD).'

/** Prévia da Vercel sem banco: dá para ver o percurso inteiro sem gravar ninguém. */
const TEST_BUILD = __VERCEL_PREVIEW__ && !supabaseConfigured

const heading = 'text-[1.7rem] font-extrabold leading-tight text-navy outline-none sm:text-4xl focus-visible:ring-0 focus-visible:ring-offset-0'
const card = 'rounded-3xl bg-white p-5 shadow-card sm:p-6'

function Options<T extends string>({ items, selected, onPick }: {
  items: { id: T; label: string; hint?: string }[]
  selected?: T
  onPick: (id: T) => void
}) {
  return (
    <div className="mt-6 grid gap-3">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onPick(item.id)}
          aria-pressed={selected === item.id}
          className={`flex min-h-[68px] items-center justify-between gap-3 rounded-2xl border-2 bg-white px-5 py-3.5 text-left shadow-card transition active:scale-[0.99] ${selected === item.id ? 'border-electric' : 'border-transparent hover:border-electric/40'}`}
        >
          <span>
            <span className="block text-[17px] font-bold leading-snug text-navy">{item.label}</span>
            {item.hint && <span className="mt-0.5 block text-[15px] leading-snug text-navy/65">{item.hint}</span>}
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-electric" aria-hidden />
        </button>
      ))}
    </div>
  )
}

const REASSURE: Record<Receio, { t: string; d: string }> = {
  golpe: { t: 'Você tem razão em desconfiar', d: 'Antes de pagar, peça o nome, o CNPJ e a autorização da instituição e confira nos canais oficiais.' },
  prova: { t: 'Dá para ir com calma', d: 'Antes de se matricular, você entende como é a avaliação e tira suas dúvidas com uma pessoa.' },
  tempo: { t: 'Comece pelo celular', d: 'Pergunte quanto tempo cada etapa pede e veja se cabe na sua rotina antes de decidir.' },
  dinheiro: { t: 'Preço claro antes de tudo', d: 'Você fica sabendo o valor e as formas de pagamento antes de pagar qualquer coisa.' },
}

function plan(stage: string) {
  if (stage === 'Ensino Médio') {
    return {
      title: 'seu caminho é o Ensino Médio',
      short: 'Seu caminho é o Ensino Médio',
      steps: ['Separe um documento com foto e o histórico escolar, se tiver.', 'Confira o valor, a instituição e como é a avaliação.', 'Faça sua matrícula e siga as etapas pela Área do Aluno.'],
    }
  }
  if (stage === 'Ensino Fundamental') {
    return {
      title: 'seu primeiro passo é o Ensino Fundamental',
      short: 'Seu primeiro passo é o Ensino Fundamental',
      steps: ['Procure seu histórico na última escola em que estudou.', 'Conheça as opções gratuitas: a EJA da rede pública e a prova do Encceja, do governo.', 'Com o Fundamental resolvido, siga para o Ensino Médio.'],
    }
  }
  return {
    title: 'vamos descobrir sua etapa juntos',
    short: 'A gente descobre sua etapa com você',
    steps: ['Conte o que você lembra da última escola.', 'Peça seu histórico na escola ou na Secretaria de Educação.', 'Com a série confirmada, você sabe por onde começar.'],
  }
}

function Result({ answers }: { answers: Answers }) {
  const { courses, loading } = usePresell()
  const { settings, institutionReady } = useSiteSettings()
  const testimonials = useTestimonials()
  const stage = stageFor(answers.situacao)
  const { title, steps } = plan(stage)
  const medio = courses.find((course) => course.stage === 'medio' && course.checkoutAvailable)
  const checkout = canGoToCheckout(answers) ? medio : undefined
  const price = checkout ? formatOfferPrice(checkout.priceCents) : null
  const wa = getWhatsAppLink(journeyWhatsAppMessage(answers))
  const reassure = REASSURE[answers.receio ?? 'golpe']
  const objetivo = OBJETIVOS.find((x) => x.id === answers.objetivo)
  const proofs = [...testimonials].sort((a, b) => Number(b.etapa === stage) - Number(a.etapa === stage)).slice(0, 2)

  return (
    <div className="space-y-4">
      <div>
        <h1 tabIndex={-1} data-step-title className={heading}>{(answers.nome ?? '').trim().split(/\s+/)[0]}, {title}</h1>
        {objetivo && <p className="mt-2 text-base text-navy/70">Seu objetivo: <strong className="text-navy">{objetivo.frase}</strong>.</p>}
      </div>

      <ol className={`${card} space-y-4`}>
        {steps.map((text, i) => (
          <li key={text} className="flex gap-3 text-base leading-snug text-navy/80">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-navy text-sm font-extrabold text-sun">{i + 1}</span>
            <span className="pt-1">{text}</span>
          </li>
        ))}
      </ol>

      <div className={`${card} flex gap-3`}>
        <ShieldCheck className="h-6 w-6 shrink-0 text-electric" aria-hidden />
        <div>
          <h2 className="text-lg font-bold text-navy">{reassure.t}</h2>
          <p className="mt-1 text-base leading-snug text-navy/75">{reassure.d}</p>
          {institutionReady && stage === 'Ensino Médio' && (
            <p className="mt-2 text-sm text-navy/70">Instituição: {settings.certifying_institution_name}. CNPJ {settings.cnpj}. {settings.authorization_act}.</p>
          )}
        </div>
      </div>

      {proofs.map((item) => (
        <figure key={item.nome + item.texto} className={card}>
          <Quote className="h-6 w-6 text-electric/30" aria-hidden />
          <blockquote className="mt-2 text-base font-medium leading-relaxed text-navy/80">“{item.texto}”</blockquote>
          <figcaption className="mt-3 text-sm font-bold text-navy">{item.nome} <span className="font-medium text-navy/65">{item.etapa}</span></figcaption>
        </figure>
      ))}

      <div className="rounded-3xl bg-navy p-5 text-white sm:p-6">
        {loading ? (
          <p className="text-base text-white/80">Carregando o próximo passo…</p>
        ) : checkout ? (
          <>
            <p className="text-lg font-bold">Falta pouco: agora é a matrícula</p>
            {price && <p className="mt-1 font-display text-3xl font-extrabold text-sun">{price}</p>}
            <Link to={`/matricula/${checkout.slug}`} onClick={() => trackJourneyStep('ir-para-matricula')} className="btn-primary mt-4 w-full">
              Fazer minha matrícula <ArrowRight className="h-5 w-5" />
            </Link>
          </>
        ) : wa ? (
          <p className="text-lg font-bold">Agora é só continuar a conversa</p>
        ) : (
          <>
            <p className="flex items-center gap-2 text-lg font-bold"><Check className="h-6 w-6 text-sun" aria-hidden /> Recebemos suas respostas</p>
            <p className="mt-2 text-base text-white/80">A equipe vai chamar você no WhatsApp {answers.telefone}.</p>
            <Link to="/#como-funciona" className="btn-touch mt-4 flex items-center justify-center rounded-2xl border border-white/25 px-4 font-bold">Ver como funciona</Link>
          </>
        )}
        {!loading && wa && (
          <a href={wa} target="_blank" rel="noopener noreferrer" className={checkout
            ? 'btn-touch mt-3 flex items-center justify-center gap-2 rounded-2xl border border-white/25 px-4 font-bold'
            : 'mt-4 flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-whatsapp px-4 text-center font-extrabold text-navy'}>
            <WhatsAppIcon /> {checkout ? 'Tirar uma dúvida antes' : 'Continuar no WhatsApp'}
          </a>
        )}
      </div>
    </div>
  )
}

const VALUE_TEXT: Record<Caminho, { t: string; d: string }> = {
  pronto: { t: 'Fazer a prova', d: 'Você se matricula e faz a prova da instituição.' },
  estudar: { t: 'Ajuda para passar na prova', d: 'Você se prepara primeiro e faz a prova da instituição quando se sentir pronto.' },
}

function installments(cents: number): string | null {
  const each = formatOfferPrice(cents / PARCELAS_SEM_JUROS)
  return each && `ou ${PARCELAS_SEM_JUROS}x de ${each} sem juros`
}

/** Para quem ainda não sabe: os dois valores lado a lado, e pode seguir sem decidir. */
function Compare({ onPick, onNext }: { onPick: (id: Caminho) => void; onNext: () => void }) {
  return (
    <>
      <h1 tabIndex={-1} data-step-title className={heading}>Compare os dois caminhos</h1>
      <div className="mt-6 grid grid-cols-2 gap-3">
        {(['pronto', 'estudar'] as const).map((id) => (
          <button key={id} type="button" onClick={() => onPick(id)} className="flex flex-col rounded-3xl bg-navy p-4 text-left text-white shadow-card sm:p-5">
            <span className="text-base font-bold leading-snug">{VALUE_TEXT[id].t}</span>
            <span className="mt-2 whitespace-nowrap font-display text-base font-extrabold text-sun min-[360px]:text-xl sm:text-3xl">{formatOfferPrice(VALORES[id]) ?? 'Valor a definir'}</span>
            <span className="mt-1 text-sm font-semibold leading-snug text-white">{installments(VALORES[id])}</span>
            <span className="mt-2 text-sm leading-snug text-white/80">{VALUE_TEXT[id].d}</span>
            <span className="mt-auto flex items-center gap-1 pt-4 text-base font-bold text-sun">Escolher <ArrowRight className="h-4 w-4" /></span>
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-navy/70">O certificado é emitido pela instituição, depois da sua aprovação.</p>
      <button type="button" onClick={onNext} className="btn-touch mt-2 w-full rounded-2xl px-4 text-base font-semibold text-electric underline underline-offset-4">Decidir depois</button>
    </>
  )
}

/** Mostra o valor do caminho escolhido e deixa trocar. Os dois caminhos têm prova. */
function Values({ preparo, onSwap, onNext }: { preparo: Preparo; onSwap: (id: Caminho) => void; onNext: () => void }) {
  if (preparo === 'nao-sei') return <Compare onPick={(id) => { onSwap(id); onNext() }} onNext={onNext} />
  const other: Caminho = preparo === 'pronto' ? 'estudar' : 'pronto'
  const price = formatOfferPrice(VALORES[preparo])
  return (
    <>
      <h1 tabIndex={-1} data-step-title className={heading}>O valor do caminho que você escolheu</h1>
      <div className="mt-6 rounded-3xl bg-navy p-5 text-white shadow-card sm:p-6" aria-live="polite">
        <p className="text-lg font-bold">{VALUE_TEXT[preparo].t}</p>
        <p className="mt-1 font-display text-4xl font-extrabold text-sun">{price ?? 'Valor a definir'}</p>
        <p className="mt-1 text-base font-semibold text-white">{installments(VALORES[preparo])}</p>
        <p className="mt-3 text-base leading-snug text-white/80">{VALUE_TEXT[preparo].d} O certificado é emitido por ela, depois da sua aprovação.</p>
        <button type="button" onClick={onNext} className="btn-primary mt-5 w-full">Continuar <ArrowRight className="h-5 w-5" /></button>
      </div>
      <button type="button" onClick={() => onSwap(other)} className="btn-touch mt-3 w-full rounded-2xl px-4 text-base font-semibold text-electric underline underline-offset-4">
        Ver o valor de: {VALUE_TEXT[other].t.toLowerCase()}
      </button>
    </>
  )
}

function Underage() {
  return (
    <>
      <h1 tabIndex={-1} data-step-title className={heading}>Este atendimento é para maiores de 18 anos</h1>
      <div className={`${card} mt-6 space-y-3 text-base leading-relaxed text-navy/80`}>
        <p>Você ainda pode voltar a estudar. Peça a um responsável para procurar a escola pública mais perto ou a Secretaria de Educação da sua cidade.</p>
        <p>Não pedimos seu nome nem seu telefone.</p>
      </div>
      <Link to="/" className="btn-dark mt-6 w-full">Voltar ao início</Link>
    </>
  )
}

export function Journey() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [answers, setAnswers] = useState<Answers>(loadAnswers)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const main = useRef<HTMLElement>(null)

  const asked = Math.max(1, Math.floor(Number(params.get('p')) || 1))
  // Na versão de teste a tela aparece mesmo sem valores, para poder ser vista.
  const values = showsValues(answers) || (TEST_BUILD && canGoToCheckout(answers))
  const reached = Math.min(asked, furthestStep(answers))
  const step = reached === VALUE_STEP && !values ? stepAfter(QUESTIONS, answers, false) : reached
  const underage = asked > 2 && answers.idade === 'menor'
  const view = underage ? 'menor-de-idade' : step === RESULT_STEP ? 'resultado' : step === CONTACT_STEP ? 'contato' : step === VALUE_STEP ? 'valores' : `pergunta-${step}`

  useEffect(() => {
    trackJourneyStep(view)
    window.scrollTo(0, 0)
    main.current?.querySelector<HTMLElement>('[data-step-title]')?.focus({ preventScroll: true })
  }, [view])

  const update = (patch: Partial<Answers>) => {
    const next = { ...answers, ...patch }
    setAnswers(next)
    storeAnswers(next)
    return next
  }
  const go = (n: number) => navigate(`/comecar?p=${n}`)
  const pick = (patch: Partial<Answers>) => {
    const next = update(patch)
    go(stepAfter(step, next, showsValues(next) || (TEST_BUILD && canGoToCheckout(next))))
  }

  const stage = stageFor(answers.situacao)

  const submit = async () => {
    const nome = (answers.nome ?? '').trim()
    if (nome.length < 3) return setError('Digite seu nome, com pelo menos 3 letras.')
    if (!isValidWhatsApp(answers.telefone ?? '')) return setError('Confira o número. Ele precisa do DDD e do 9 na frente.')
    setBusy(true)
    setError('')
    try {
      if (!TEST_BUILD) await saveLead({
        fullName: nome,
        phone: answers.telefone ?? '',
        stageInterest: stage || 'Não lembra a etapa',
        courseSlug: courseSlugFromStage(stage),
        source: journeySource(answers),
        consentText: CONSENT_TEXT,
      })
      if (!TEST_BUILD) trackLead('percurso')
      update({ nome, salvo: true })
      navigate(`/comecar?p=${RESULT_STEP}`, { replace: true })
    } catch {
      setError('Não conseguimos salvar agora. Confira sua internet e toque de novo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-mist">
      <header className="bg-navy">
        <div className="mx-auto flex h-16 w-full max-w-xl items-center justify-between px-4">
          <Logo />
          {step < RESULT_STEP && !underage && <p className="text-sm font-semibold text-white/80">{step <= QUESTIONS ? `${step} de ${QUESTIONS}` : step === VALUE_STEP ? 'Seu valor' : 'Última etapa'}</p>}
        </div>
        <div className="h-1.5 bg-white/10" aria-hidden>
          <div className="h-full bg-sun transition-all duration-300" style={{ width: `${underage ? 100 : ((step - 1) / (RESULT_STEP - 1)) * 100}%` }} />
        </div>
      </header>

      {TEST_BUILD && <p className="bg-sun px-4 py-2 text-center text-sm font-bold text-navy">Versão de teste: nenhum contato é gravado.</p>}

      <main ref={main} className="mx-auto w-full max-w-xl flex-1 px-4 pb-10 pt-4">
        {step < RESULT_STEP && (
          <button type="button" onClick={() => (underage ? go(2) : step === 1 ? navigate('/') : go(stepBefore(step, values)))} className="btn-touch -ml-1 mb-1 flex items-center gap-1.5 px-1 text-[15px] font-semibold text-navy/70">
            <ArrowLeft className="h-4 w-4" aria-hidden /> Voltar
          </button>
        )}

        {underage ? <Underage /> : (
          <>
            {step === 1 && (
              <>
                <h1 tabIndex={-1} data-step-title className={heading}>Até onde você estudou?</h1>
                <p className="mt-2 text-base text-navy/70">Toque na opção mais parecida com a sua história.</p>
                <Options items={SITUACOES} selected={answers.situacao} onPick={(situacao) => pick({ situacao })} />
              </>
            )}
            {step === 2 && (
              <>
                <h1 tabIndex={-1} data-step-title className={heading}>Você já tem 18 anos?</h1>
                <Options items={IDADES} selected={answers.idade} onPick={(idade) => pick({ idade })} />
              </>
            )}
            {step === 3 && (
              <>
                <h1 tabIndex={-1} data-step-title className={heading}>O que você quer conquistar com os estudos?</h1>
                <Options items={OBJETIVOS} selected={answers.objetivo} onPick={(objetivo) => pick({ objetivo })} />
              </>
            )}
            {step === 4 && (
              <>
                <h1 tabIndex={-1} data-step-title className={heading}>O que mais preocupa você hoje?</h1>
                <p className="mt-2 text-base text-navy/70">Pode ser sincero. Isso ajuda a equipe a atender você melhor.</p>
                <Options items={RECEIOS} selected={answers.receio} onPick={(receio) => pick({ receio })} />
              </>
            )}
            {step === QUESTIONS && (
              <>
                <h1 tabIndex={-1} data-step-title className={heading}>Você já se sente pronto para a prova?</h1>
                <Options items={PREPAROS} selected={answers.preparo} onPick={(preparo) => pick({ preparo })} />
              </>
            )}
            {step === VALUE_STEP && answers.preparo && (
              <Values preparo={answers.preparo} onSwap={(preparo) => update({ preparo })} onNext={() => go(stepAfter(VALUE_STEP, answers, true))} />
            )}
            {step === CONTACT_STEP && (
              <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); void submit() }}>
                <div>
                  <h1 tabIndex={-1} data-step-title className={heading}>{plan(stage).short}</h1>
                  <p className="mt-2 text-base text-navy/70">Diga com quem estamos falando para ver o passo a passo.</p>
                </div>
                <div className={`${card} space-y-4`}>
                  <label className="block text-base font-semibold text-navy">
                    Seu nome
                    <input className="field" autoComplete="name" maxLength={80} value={answers.nome ?? ''} onChange={(e) => { setError(''); update({ nome: e.target.value }) }} />
                  </label>
                  <label className="block text-base font-semibold text-navy">
                    Seu WhatsApp
                    <input className="field" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="(DD) 9XXXX-XXXX" value={answers.telefone ?? ''} onChange={(e) => { setError(''); update({ telefone: maskWhatsApp(e.target.value) }) }} />
                  </label>
                  {error && <p role="alert" className="text-base font-semibold text-red-700">{error}</p>}
                  <button type="submit" disabled={busy} className="btn-primary w-full">{busy ? 'Salvando…' : 'Ver meu passo a passo'}</button>
                  <p className="flex gap-2 text-sm leading-snug text-navy/70">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                    <span>Ao continuar: {CONSENT_TEXT} <Link to="/privacidade" className="font-semibold text-electric underline">Ler a política</Link></span>
                  </p>
                </div>
              </form>
            )}
            {step === RESULT_STEP && <Result answers={answers} />}
          </>
        )}
      </main>
    </div>
  )
}
