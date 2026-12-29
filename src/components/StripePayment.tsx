import { useEffect, useRef, useState } from 'react'
import { safeCheckoutUrl } from '../lib/safeContent'
import { supabase } from '../lib/supabase'

type Actions = { confirm: () => Promise<{ type: string; error?: { message?: string } }> }
type Element = { mount: (node: HTMLElement) => void; on: (event: 'ready' | 'loaderror', done: (event?: unknown) => void) => void; destroy: () => void }
type Checkout = {
  createPaymentElement: (options: unknown) => Element
  loadActions: () => Promise<{ type: string; actions?: Actions; error?: unknown }>
}
type StripeJs = { initCheckoutElementsSdk: (options: unknown) => Checkout }

declare global {
  interface Window { Stripe?: (key: string, options?: { locale?: string }) => StripeJs }
}

const APPEARANCE = {
  theme: 'stripe',
  variables: { colorPrimary: '#1769FF', colorText: '#071426', colorDanger: '#dc2626', borderRadius: '12px', fontFamily: 'Inter, system-ui, sans-serif', fontSizeBase: '16px' },
}

let script: Promise<void> | null = null

/** A Stripe exige que este arquivo venha sempre do endereço dela. Só carrega na hora de pagar. */
function loadStripeJs() {
  script ??= new Promise<void>((resolve, reject) => {
    const tag = document.createElement('script')
    tag.src = 'https://js.stripe.com/endive/stripe.js'
    tag.onload = () => resolve()
    tag.onerror = () => {
      tag.remove()
      script = null
      reject(new Error('stripe.js'))
    }
    document.head.appendChild(tag)
  })
  return script
}

async function openPayment(enrollmentId: string, onSite: boolean) {
  if (!supabase) return null
  const { data, error } = await supabase.functions.invoke('create-stripe-checkout', { body: { enrollment_id: enrollmentId, on_site: onSite } })
  return error ? null : data as { client_secret?: string; publishable_key?: string; checkout_url?: string }
}

/** Tirar quando a apostila e os simulados estiverem na área do aluno. */
export function MaterialNotice() {
  return <p className="mt-3 text-center text-xs text-navy/70">Material em preparação: avisamos você quando for liberado.</p>
}

/** Formulário da Stripe dentro do site. Se ele não abrir, o botão leva para a página da Stripe. */
export function StripePayment({ enrollmentId, title, price }: { enrollmentId: string; title: string; price: string }) {
  const box = useRef<HTMLDivElement>(null)
  const actions = useRef<Actions | null>(null)
  const [state, setState] = useState<'loading' | 'form' | 'page'>('loading')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    let element: Element | null = null
    // O motivo vai para o console do navegador: sem ele, a troca para a página da Stripe parece normal.
    const toStripePage = (reason: unknown) => {
      if (!active) return
      console.warn('Formulário da Stripe não abriu', reason)
      setState('page')
    }
    void (async () => {
      try {
        const [data] = await Promise.all([openPayment(enrollmentId, true), loadStripeJs()])
        if (!active) return
        if (!data?.client_secret || !data.publishable_key || !window.Stripe || !box.current) return toStripePage('sem dados do formulário')
        const checkout = window.Stripe(data.publishable_key, { locale: 'pt-BR' })
          .initCheckoutElementsSdk({ clientSecret: data.client_secret, elementsOptions: { appearance: APPEARANCE } })
        const loaded = await checkout.loadActions()
        if (!active) return
        if (loaded.type !== 'success' || !loaded.actions) return toStripePage(loaded.error)
        actions.current = loaded.actions
        element = checkout.createPaymentElement({ layout: { type: 'accordion', defaultCollapsed: false, radios: 'always', spacedAccordionItems: false } })
        element.on('ready', () => { if (active) setState('form') })
        element.on('loaderror', toStripePage)
        element.mount(box.current)
      } catch (reason) {
        toStripePage(reason)
      }
    })()
    return () => {
      active = false
      actions.current = null
      element?.destroy()
    }
  }, [enrollmentId])

  const pay = async () => {
    setBusy(true)
    setError('')
    if (state === 'form' && actions.current) {
      try {
        // Deu certo: a própria Stripe leva o aluno para a tela de confirmação.
        const result = await actions.current.confirm()
        if (result.type === 'error') setError(result.error?.message || 'O pagamento não foi concluído. Confira os dados e tente de novo.')
      } catch {
        setError('O pagamento não foi concluído. Confira a internet antes de tentar de novo.')
      }
      setBusy(false)
      return
    }
    const url = safeCheckoutUrl(String((await openPayment(enrollmentId, false))?.checkout_url ?? ''))
    if (url) {
      window.location.href = url
      return
    }
    setBusy(false)
    setError('Não foi possível abrir o pagamento. Se você já pagou, aguarde a confirmação em Meus pagamentos.')
  }

  return (
    <div className="rounded-2xl bg-white p-4 shadow-card sm:p-6">
      <p className="text-sm text-navy/70">{title}</p>
      <p className="text-3xl font-extrabold text-navy">{price}</p>

      {state === 'loading' && (
        <div className="mt-4 space-y-3" role="status" aria-label="Carregando o pagamento">
          <div className="h-14 animate-pulse rounded-xl bg-navy/10" />
          <div className="h-14 animate-pulse rounded-xl bg-navy/10" />
        </div>
      )}
      <div ref={box} className={state === 'form' ? 'mt-4' : state === 'page' ? 'hidden' : 'h-0 overflow-hidden'} />

      {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
      <button type="button" disabled={busy || state === 'loading'} onClick={() => void pay()} className="btn-primary mt-4 w-full disabled:opacity-60">
        {busy ? 'Aguarde…' : state === 'page' ? 'Pagar agora' : `Pagar ${price}`}
      </button>
      <MaterialNotice />
      <p className="mt-1 text-center text-xs text-navy/70">Pagamento processado pela Stripe. A confirmação é automática.</p>
    </div>
  )
}
