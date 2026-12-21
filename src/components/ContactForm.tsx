import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Lock, Send } from 'lucide-react'
import { saveLead } from '../lib/leads'
import { openWhatsApp } from '../lib/whatsapp'
import { SectionTitle } from './ui'

const schema = z.object({
  nome: z
    .string()
    .trim()
    .min(3, 'Digite seu nome (mínimo 3 letras).')
    .max(80, 'Nome muito longo.')
    .regex(/^[A-Za-zÀ-ÿ' ]+$/, 'Use apenas letras.'),
  telefone: z
    .string()
    .refine((v) => v.replace(/\D/g, '').length >= 10 && v.replace(/\D/g, '').length <= 11, 'Digite um WhatsApp válido com DDD.'),
  etapa: z.enum(['Ensino Fundamental', 'Ensino Médio', 'Ainda não sei'], {
    errorMap: () => ({ message: 'Escolha a etapa de interesse.' }),
  }),
  consentimento: z.literal(true, { errorMap: () => ({ message: 'É preciso autorizar o contato para continuar.' }) }),
})
type FormData = z.infer<typeof schema>

const CONSENT_TEXT =
  'Autorizo o contato pelo WhatsApp e concordo com a Política de Privacidade (LGPD).'

function maskPhone(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 2) return d.length ? `(${d}` : ''
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

const field =
  'w-full rounded-2xl border bg-white px-4 py-4 text-base text-navy placeholder:text-navy/35 outline-none transition focus:border-electric focus:ring-4 focus:ring-electric/15'

export function ContactForm({ onOpenPrivacy }: { onOpenPrivacy: () => void }) {
  const [submitError, setSubmitError] = useState('')
  const [savedWithoutWhatsApp, setSavedWithoutWhatsApp] = useState(false)
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema), mode: 'onTouched' })

  const phone = register('telefone')

  const onSubmit = async (data: FormData) => {
    setSubmitError('')
    const msg = `Olá! Meu nome é ${data.nome.trim()}. Tenho interesse em concluir meus estudos (${data.etapa}). Meu WhatsApp é ${data.telefone}. Gostaria de receber informações.`
    try {
      await saveLead({
        fullName: data.nome,
        phone: data.telefone,
        stageInterest: data.etapa,
        courseSlug: data.etapa === 'Ensino Fundamental' ? 'ensino-fundamental' : data.etapa === 'Ensino Médio' ? 'ensino-medio' : '',
        source: 'formulario',
        consentText: CONSENT_TEXT,
      })
      const opened = openWhatsApp(msg, 'formulario')
      if (!opened) setSavedWithoutWhatsApp(true)
    } catch {
      setSubmitError('Não foi possível registrar seu contato. Tente de novo em instantes.')
    }
  }

  return (
    <section id="contato" className="relative overflow-hidden bg-navy py-14 sm:py-28">
      <div className="absolute inset-0 grid-bg" aria-hidden />
      <div className="absolute left-1/2 top-0 h-80 w-[700px] -translate-x-1/2 rounded-full bg-electric/25 blur-[110px]" aria-hidden />
      <div className="container-x relative grid gap-12 lg:grid-cols-2 lg:items-center">
        <SectionTitle
          dark
          center={false}
          eyebrow="Atendimento"
          title={<>Receba orientação <span className="text-sun">sobre o seu caso</span></>}
          subtitle="Preencha em 30 segundos. O contato é registrado e, em seguida, você segue para o WhatsApp."
        />

        {savedWithoutWhatsApp ? (
          <div className="rounded-[28px] border border-white/10 bg-white p-6 text-navy shadow-2xl sm:p-8" role="status">
            <p className="text-lg font-extrabold">Atendimento registrado</p>
            <p className="mt-2 text-sm text-navy/70">Recebemos seu contato. A equipe retorna assim que o canal de atendimento estiver disponível.</p>
          </div>
        ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="reveal rounded-[28px] border border-white/10 bg-white p-6 shadow-2xl sm:p-8">
          <div className="space-y-5">
            <div>
              <label htmlFor="nome" className="mb-2 block text-sm font-semibold text-navy">Seu nome</label>
              <input id="nome" autoComplete="name" placeholder="Como podemos te chamar?" aria-invalid={!!errors.nome}
                className={`${field} ${errors.nome ? 'border-red-400' : 'border-navy/10'}`} {...register('nome')} />
              {errors.nome && <p role="alert" className="mt-1.5 text-sm text-red-600">{errors.nome.message}</p>}
            </div>

            <div>
              <label htmlFor="telefone" className="mb-2 block text-sm font-semibold text-navy">WhatsApp</label>
              <input id="telefone" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="(00) 00000-0000"
                aria-invalid={!!errors.telefone}
                className={`${field} ${errors.telefone ? 'border-red-400' : 'border-navy/10'}`}
                {...phone}
                onChange={(e) => {
                  e.target.value = maskPhone(e.target.value)
                  setValue('telefone', e.target.value, { shouldValidate: !!errors.telefone })
                  phone.onChange(e)
                }} />
              {errors.telefone && <p role="alert" className="mt-1.5 text-sm text-red-600">{errors.telefone.message}</p>}
            </div>

            <fieldset>
              <legend className="mb-2 block text-sm font-semibold text-navy">Etapa de interesse</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {(['Ensino Fundamental', 'Ensino Médio', 'Ainda não sei'] as const).map((op) => (
                  <label key={op} className="cursor-pointer">
                    <input type="radio" value={op} className="peer sr-only" {...register('etapa')} />
                    <span className="flex h-full items-center justify-center rounded-2xl border border-navy/10 px-3 py-3.5 text-center text-sm font-semibold text-navy/70 transition peer-checked:border-electric peer-checked:bg-electric/5 peer-checked:text-electric peer-focus-visible:ring-4 peer-focus-visible:ring-electric/20">
                      {op}
                    </span>
                  </label>
                ))}
              </div>
              {errors.etapa && <p role="alert" className="mt-1.5 text-sm text-red-600">{errors.etapa.message}</p>}
            </fieldset>

            <div>
              <label className="flex cursor-pointer items-start gap-3 text-sm text-navy/70">
                <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 rounded accent-electric" {...register('consentimento')} />
                <span>
                  Autorizo o contato pelo WhatsApp e concordo com a{' '}
                  <button type="button" onClick={onOpenPrivacy} className="font-semibold text-electric underline underline-offset-2">
                    Política de Privacidade
                  </button>{' '}
                  (LGPD).
                </span>
              </label>
              {errors.consentimento && <p role="alert" className="mt-1.5 text-sm text-red-600">{errors.consentimento.message}</p>}
            </div>

            {submitError && <p role="alert" className="text-sm font-medium text-red-600">{submitError}</p>}

            <button type="submit" disabled={isSubmitting}
              className="group flex w-full items-center justify-center gap-2.5 rounded-2xl bg-sun px-6 py-5 text-base font-extrabold uppercase tracking-wide text-navy shadow-glow transition hover:-translate-y-0.5 hover:bg-sun-300 disabled:opacity-60">
              Quero receber orientação <Send className="h-5 w-5 transition group-hover:translate-x-1" />
            </button>
            <p className="flex items-center justify-center gap-1.5 text-xs text-navy/45">
              <Lock className="h-3.5 w-3.5" /> O contato é gravado antes de abrir o WhatsApp.
            </p>
          </div>
        </form>
        )}
      </div>
    </section>
  )
}
