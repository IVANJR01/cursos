import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import {
  EXTERNAL_PROVIDERS,
  methodTypeLabel,
  parseCheckoutMethods,
  statusBadgeLabel,
  validatePaymentMethodDraft,
  type CheckoutPaymentMethod,
  type PaymentMethodType,
} from '../../lib/paymentMethods'
import { safeCheckoutUrl } from '../../lib/safeContent'
import { supabase } from '../../lib/supabase'
import { AdminShell } from './AdminShell'
import { Notice, outline } from './ui'

type Course = { id: string; title: string }
type ListPayload = {
  methods?: unknown
  fallback_active?: boolean
  whatsapp_number?: string
  mercadopago_ready?: boolean
  legacy_pix_configured?: boolean
}

const emptyDraft = {
  id: '',
  name: '',
  method_type: 'pix_manual' as PaymentMethodType,
  provider_name: '',
  description: '',
  instructions: '',
  button_label: '',
  pix_key_type: 'email',
  pix_key: '',
  pix_recipient_name: '',
  pix_bank: '',
  checkout_url: '',
  environment: 'test',
  custom_message: '',
  supports_installments: false,
  max_installments: '',
  course_id: '',
  is_active: false,
  sort_order: 0,
}

const PIX_KEYS = { cpf: 'CPF', cnpj: 'CNPJ', email: 'E-mail', telefone: 'Telefone', aleatoria: 'Chave aleatória' }

const CONNECT_GUIDE: Record<string, string> = {
  'Mercado Pago Link': 'No Mercado Pago, abra Seu negócio → Link de pagamento, copie o endereço https:// e cole aqui. Isso não usa a API.',
  PagBank: 'No PagBank, abra Vendas online → Link de pagamento, copie o checkout https:// e cole aqui.',
  InfinitePay: 'Na InfinitePay, abra Links de pagamento, copie o endereço https:// da cobrança e cole aqui.',
  Asaas: 'No Asaas, abra Cobranças ou Link de pagamento, copie a URL https:// da fatura e cole aqui.',
  'Stripe Payment Link': 'No Stripe, abra Payment Links, copie o endereço https://buy.stripe.com/... e cole aqui.',
  Kiwify: 'Na Kiwify, abra o produto, copie o link de checkout https:// e cole aqui.',
  Hotmart: 'Na Hotmart, abra o produto, copie o link de pagamento https://pay.hotmart.com/... e cole aqui.',
  Cakto: 'Na Cakto, abra o checkout do produto, copie o link https:// e cole aqui.',
  Outro: 'Copie somente o endereço https:// da página de pagamento. Links http:// ou javascript: são recusados.',
}

function draftFrom(method: CheckoutPaymentMethod) {
  const config = method.public_config ?? {}
  return {
    ...emptyDraft,
    id: method.id ?? '',
    name: method.name,
    method_type: method.method_type,
    provider_name: method.provider_name ?? '',
    description: method.description ?? '',
    instructions: method.instructions ?? '',
    button_label: method.button_label ?? '',
    pix_key_type: String(config.pix_key_type ?? 'email'),
    pix_key: String(config.pix_key ?? ''),
    pix_recipient_name: String(config.pix_recipient_name ?? ''),
    pix_bank: String(config.pix_bank ?? ''),
    checkout_url: String(config.checkout_url ?? ''),
    environment: String(config.environment ?? 'test'),
    custom_message: String(config.custom_message ?? ''),
    supports_installments: Boolean(method.supports_installments),
    max_installments: method.max_installments ? String(method.max_installments) : '',
    course_id: method.course_id ?? '',
    is_active: Boolean(method.is_active),
    sort_order: method.sort_order,
  }
}

function publicConfigFrom(draft: typeof emptyDraft) {
  if (draft.method_type === 'pix_manual') {
    return {
      pix_key_type: draft.pix_key_type,
      pix_key: draft.pix_key.trim(),
      pix_recipient_name: draft.pix_recipient_name.trim(),
      pix_bank: draft.pix_bank.trim(),
    }
  }
  if (draft.method_type === 'external_link') {
    return { checkout_url: draft.checkout_url.trim() }
  }
  if (draft.method_type === 'mercadopago_api') {
    return { environment: draft.environment, readiness: false }
  }
  return { custom_message: draft.custom_message.trim() }
}

export function AdminPayments() {
  const { profile } = useAuth()
  const [methods, setMethods] = useState<CheckoutPaymentMethod[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [fallback, setFallback] = useState(false)
  const [legacyPix, setLegacyPix] = useState(false)
  const [whatsappNumber, setWhatsappNumber] = useState('')
  const [mercadopagoReady, setMercadopagoReady] = useState(false)
  const [draft, setDraft] = useState(emptyDraft)
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const load = async () => {
    if (!supabase) return
    const [{ data }, { data: courseRows }] = await Promise.all([
      supabase.rpc('admin_list_payment_methods'),
      supabase.from('courses').select('id, title').order('sort_order'),
    ])
    const payload = (data ?? {}) as ListPayload
    setMethods(parseCheckoutMethods(payload))
    setFallback(Boolean(payload.fallback_active))
    setLegacyPix(Boolean(payload.legacy_pix_configured))
    setWhatsappNumber(String(payload.whatsapp_number ?? ''))
    setMercadopagoReady(Boolean(payload.mercadopago_ready))
    setCourses((courseRows ?? []) as Course[])
  }

  useEffect(() => { void load() }, [])

  const courseName = useMemo(() => Object.fromEntries(courses.map((course) => [course.id, course.title])), [courses])

  if (profile?.role !== 'admin') {
    return <AdminShell title="Como recebo"><p className="text-navy/75">Só o administrador muda as formas de pagamento.</p></AdminShell>
  }

  const startCreate = (type: PaymentMethodType) => {
    setDraft({
      ...emptyDraft,
      method_type: type,
      name: methodTypeLabel(type),
      provider_name: type === 'external_link' ? 'Mercado Pago Link' : type === 'mercadopago_api' ? 'Mercado Pago' : '',
      button_label: type === 'external_link' ? 'Pagar agora' : type === 'pix_manual' ? 'Já paguei, enviar comprovante' : type === 'whatsapp_manual' ? 'Falar no WhatsApp' : 'Pagar com Mercado Pago',
      instructions: type === 'external_link'
        ? 'Depois de pagar, volte a esta página. Abrir o link ou retornar dele não aprova a matrícula. A equipe confere o pagamento antes de liberar a matrícula.'
        : type === 'pix_manual'
          ? 'Pague o valor da oferta e envie o comprovante. A matrícula só é liberada depois da conferência.'
          : '',
    })
    setEditing(true)
    setError('')
    setMessage('')
  }

  const save = async () => {
    if (!supabase) return
    const public_config = publicConfigFrom(draft)
    const problem = validatePaymentMethodDraft({
      name: draft.name,
      method_type: draft.method_type,
      public_config,
      is_active: draft.is_active,
      mercadopagoReady,
      whatsappNumber,
    })
    if (problem) {
      setError(problem)
      return
    }
    if (draft.method_type === 'external_link' && !safeCheckoutUrl(draft.checkout_url)) {
      setError('O link de pagamento precisa começar com https://.')
      return
    }
    const { error: rpcError } = await supabase.rpc('admin_save_payment_method', {
      p_method: {
        id: draft.id || null,
        name: draft.name,
        method_type: draft.method_type,
        provider_name: draft.provider_name,
        description: draft.description,
        instructions: draft.instructions,
        button_label: draft.button_label,
        public_config,
        supports_installments: draft.supports_installments,
        max_installments: draft.supports_installments && draft.max_installments ? Number(draft.max_installments) : null,
        course_id: draft.course_id || null,
        is_active: draft.is_active,
        sort_order: draft.sort_order,
      },
    })
    if (rpcError) {
      setError(rpcError.message)
      return
    }
    setError('')
    setMessage('Forma de pagamento salva.')
    setEditing(false)
    await load()
  }

  const toggle = async (method: CheckoutPaymentMethod) => {
    if (!supabase || !method.id) return
    const { error: rpcError } = await supabase.rpc('admin_toggle_payment_method', {
      p_payment_method_id: method.id,
      p_is_active: !method.is_active,
    })
    if (rpcError) setError(rpcError.message)
    else {
      setError('')
      await load()
    }
  }

  const move = async (index: number, direction: -1 | 1) => {
    if (!supabase) return
    const target = methods[index + direction]
    const current = methods[index]
    if (!target?.id || !current?.id) return
    const currentDraft = draftFrom(current)
    const targetDraft = draftFrom(target)
    const first = await supabase.rpc('admin_save_payment_method', {
      p_method: { ...currentDraft, id: current.id, public_config: publicConfigFrom(currentDraft), sort_order: target.sort_order, course_id: current.course_id },
    })
    const second = await supabase.rpc('admin_save_payment_method', {
      p_method: { ...targetDraft, id: target.id, public_config: publicConfigFrom(targetDraft), sort_order: current.sort_order, course_id: target.course_id },
    })
    if (first.error || second.error) setError(first.error?.message || second.error?.message || 'Não foi possível reordenar.')
    else {
      setError('')
      await load()
    }
  }

  const remove = async (method: CheckoutPaymentMethod) => {
    if (!supabase || !method.id) return
    if (!window.confirm(`Excluir ${method.name}? Esta ação não pode ser desfeita.`)) return
    const { error: rpcError } = await supabase.rpc('admin_delete_payment_method', { p_payment_method_id: method.id })
    if (rpcError) setError(rpcError.message)
    else {
      setError('')
      await load()
    }
  }

  const advanced = methods.some((method) => method.method_type === 'mercadopago_api')

  return (
    <AdminShell title="Como recebo">
      <p className="mb-4 max-w-2xl text-navy/75">Escolha como o aluno paga. Nunca coloque senha de banco aqui: basta a chave Pix ou o link de pagamento.</p>
      <Notice error={error} message={message} />
      {fallback && legacyPix && (
        <p className="mb-4 rounded-2xl bg-sun/30 p-4 text-sm text-navy">O site está usando a chave Pix cadastrada antes. Ao salvar uma forma aqui, vale só o que estiver nesta tela.</p>
      )}

      {!editing && (
        <div className="mb-5 grid gap-3 sm:grid-cols-2">
          <button type="button" className="rounded-2xl bg-white p-4 text-left shadow-card hover:ring-2 hover:ring-electric/40" onClick={() => startCreate('pix_manual')}>
            <strong className="block text-navy">Adicionar Pix</strong>
            <span className="text-sm text-navy/75">O aluno paga e manda o comprovante. Você confere e confirma.</span>
          </button>
          <button type="button" className="rounded-2xl bg-white p-4 text-left shadow-card hover:ring-2 hover:ring-electric/40" onClick={() => startCreate('external_link')}>
            <strong className="block text-navy">Adicionar link de pagamento</strong>
            <span className="text-sm text-navy/75">Para cartão, boleto ou Pix pelo Mercado Pago, PagBank, InfinitePay e outros.</span>
          </button>
        </div>
      )}

      {editing && (
        <form className="mb-6 grid gap-3 rounded-2xl bg-white p-4 shadow-card" onSubmit={(event) => { event.preventDefault(); void save() }}>
          <h2 className="!text-lg font-extrabold text-navy">{draft.id ? 'Editar' : 'Adicionar'}: {methodTypeLabel(draft.method_type)}</h2>
          <label className="text-sm font-semibold">Nome que o aluno vê
            <input className="field" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </label>
          {draft.method_type === 'external_link' && (
            <>
              <label className="text-sm font-semibold">Plataforma
                <select className="field" value={draft.provider_name} onChange={(e) => setDraft({ ...draft, provider_name: e.target.value })}>
                  {EXTERNAL_PROVIDERS.map((provider) => <option key={provider} value={provider}>{provider}</option>)}
                </select>
              </label>
              <p className="text-sm text-navy/70">{CONNECT_GUIDE[draft.provider_name] ?? CONNECT_GUIDE.Outro}</p>
              <label className="text-sm font-semibold">Link de pagamento
                <input className="field" value={draft.checkout_url} onChange={(e) => setDraft({ ...draft, checkout_url: e.target.value })} placeholder="https://" />
              </label>
              <label className="flex gap-2 text-sm"><input type="checkbox" checked={draft.supports_installments} onChange={(e) => setDraft({ ...draft, supports_installments: e.target.checked })} /> Informar que aceita parcelar</label>
              {draft.supports_installments && (
                <label className="text-sm font-semibold">Máximo de parcelas
                  <input className="field" inputMode="numeric" value={draft.max_installments} onChange={(e) => setDraft({ ...draft, max_installments: e.target.value })} />
                </label>
              )}
            </>
          )}
          {draft.method_type === 'pix_manual' && (
            <>
              <label className="text-sm font-semibold">Tipo da chave
                <select className="field" value={draft.pix_key_type} onChange={(e) => setDraft({ ...draft, pix_key_type: e.target.value })}>
                  {Object.entries(PIX_KEYS).map(([id, text]) => <option key={id} value={id}>{text}</option>)}
                </select>
              </label>
              <label className="text-sm font-semibold">Chave Pix
                <input className="field" value={draft.pix_key} onChange={(e) => setDraft({ ...draft, pix_key: e.target.value })} />
              </label>
              <label className="text-sm font-semibold">Nome de quem recebe
                <input className="field" value={draft.pix_recipient_name} onChange={(e) => setDraft({ ...draft, pix_recipient_name: e.target.value })} />
              </label>
              <label className="text-sm font-semibold">Banco
                <input className="field" value={draft.pix_bank} onChange={(e) => setDraft({ ...draft, pix_bank: e.target.value })} />
              </label>
            </>
          )}
          {draft.method_type === 'mercadopago_api' && (
            <div className="space-y-2 text-sm text-navy/80">
              <p>{mercadopagoReady ? 'Pronto para ativar.' : 'Ainda não pode ser ativado: falta a configuração técnica no servidor.'}</p>
              <p>MP_ACCESS_TOKEN e MP_WEBHOOK_SECRET entram só com supabase secrets set. Não cole essas chaves aqui.</p>
              <label className="block font-semibold text-navy">Ambiente
                <select className="field" value={draft.environment} onChange={(e) => setDraft({ ...draft, environment: e.target.value })}>
                  <option value="test">Teste</option>
                  <option value="production">Valendo</option>
                </select>
              </label>
            </div>
          )}
          {draft.method_type === 'whatsapp_manual' && (
            <label className="text-sm font-semibold">Mensagem opcional
              <textarea className="field" rows={3} value={draft.custom_message} onChange={(e) => setDraft({ ...draft, custom_message: e.target.value })} />
            </label>
          )}
          <details>
            <summary className="cursor-pointer py-2 text-sm font-bold text-electric">Mais opções</summary>
            <div className="grid gap-3">
          <label className="text-sm font-semibold">Texto do botão
            <input className="field" value={draft.button_label} onChange={(e) => setDraft({ ...draft, button_label: e.target.value })} />
          </label>
          <label className="text-sm font-semibold">Instruções para o aluno
            <textarea className="field" rows={3} value={draft.instructions} onChange={(e) => setDraft({ ...draft, instructions: e.target.value })} />
          </label>
          <label className="text-sm font-semibold">Curso
            <select className="field" value={draft.course_id} onChange={(e) => setDraft({ ...draft, course_id: e.target.value })}>
              <option value="">Todos os cursos</option>
              {courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
            </select>
          </label>
            </div>
          </details>
          <label className="flex gap-2 text-sm">
            <input
              type="checkbox"
              checked={draft.is_active}
              disabled={draft.method_type === 'mercadopago_api' && !mercadopagoReady}
              onChange={(e) => setDraft({ ...draft, is_active: e.target.checked })}
            />
            Mostrar para o aluno
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="rounded-2xl bg-navy px-4 py-2 font-bold text-white">Salvar</button>
            <button type="button" className="rounded-2xl border border-navy/15 px-4 py-2 font-bold" onClick={() => setEditing(false)}>Cancelar</button>
          </div>
        </form>
      )}

      {methods.length === 0 && !editing && <p className="rounded-2xl bg-white p-5 text-navy/75 shadow-card">Nenhuma forma de pagamento cadastrada. Enquanto isso, a matrícula no site fica fechada.</p>}
      <ul className="grid gap-3">
        {methods.map((method, index) => (
          <li key={method.id ?? `${method.method_type}-${index}`} className="rounded-2xl bg-white p-4 shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-extrabold text-navy">{method.name}</p>
                <p className="text-sm text-navy/70">{methodTypeLabel(method.method_type)}{method.provider_name ? ` · ${method.provider_name}` : ''}</p>
                <p className="text-sm text-navy/60">{method.course_id ? courseName[method.course_id] ?? 'Curso' : 'Todos os cursos'} </p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${method.status_badge === 'ativa' ? 'bg-electric/10 text-electric' : method.status_badge === 'requer_configuracao' ? 'bg-sun/40 text-navy' : 'bg-mist text-navy/70'}`}>
                {statusBadgeLabel(method.status_badge)}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="min-h-[44px] rounded-xl bg-navy px-4 text-sm font-bold text-white" onClick={() => void toggle(method)}>{method.is_active ? 'Pausar' : 'Ativar'}</button>
              {methods.length > 1 && <>
              <button type="button" className="min-h-[44px] rounded-xl border border-navy/20 px-3 text-sm font-bold disabled:opacity-40" disabled={index === 0} onClick={() => void move(index, -1)}>Subir</button>
              <button type="button" className="min-h-[44px] rounded-xl border border-navy/20 px-3 text-sm font-bold disabled:opacity-40" disabled={index === methods.length - 1} onClick={() => void move(index, 1)}>Descer</button>
              </>}
              <button type="button" className="min-h-[44px] rounded-xl border border-navy/20 px-3 text-sm font-bold disabled:opacity-40" onClick={() => { setDraft(draftFrom(method)); setEditing(true); setError(''); setMessage('') }}>Editar</button>
              <button type="button" className="min-h-[44px] rounded-xl border border-navy/20 px-3 text-sm font-bold disabled:opacity-40" onClick={() => void remove(method)}>Excluir</button>
            </div>
          </li>
        ))}
      </ul>
      {!editing && (
        <details className="mt-6" open={advanced || undefined}>
          <summary className="cursor-pointer py-2 text-sm font-bold text-navy/75">Outras formas</summary>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={outline} onClick={() => startCreate('mercadopago_api')}>Mercado Pago automático</button>
            {whatsappNumber.trim() && <button type="button" className={outline} onClick={() => startCreate('whatsapp_manual')}>Combinar pelo WhatsApp</button>}
          </div>
          <p className="mt-2 text-sm text-navy/75">O Mercado Pago automático confirma o pagamento sozinho, mas precisa de configuração técnica no servidor antes.</p>
        </details>
      )}
    </AdminShell>
  )
}
