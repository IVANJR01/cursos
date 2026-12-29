import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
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
  const [guideOpen, setGuideOpen] = useState(true)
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
    return <AdminShell title="Formas de pagamento"><p className="text-navy/70">Somente administrador gerencia as formas de pagamento.</p></AdminShell>
  }

  const startCreate = (type: PaymentMethodType) => {
    setDraft({
      ...emptyDraft,
      method_type: type,
      name: methodTypeLabel(type),
      provider_name: type === 'external_link' ? 'Mercado Pago Link' : type === 'mercadopago_api' ? 'Mercado Pago' : '',
      button_label: type === 'external_link' ? 'Pagar agora' : type === 'pix_manual' ? 'Já paguei, enviar comprovante' : type === 'whatsapp_manual' ? 'Falar no WhatsApp' : 'Pagar com Mercado Pago',
      instructions: type === 'external_link'
        ? 'Depois de pagar, volte a esta página. Abrir o link ou retornar dele não aprova a matrícula. A equipe confere o pagamento em Recebimentos.'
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

  return (
    <AdminShell title="Formas de pagamento">
      <p className="mb-3 rounded-2xl bg-white p-3 text-xs text-navy/70 shadow-card">
        Segredos de API, como access token e webhook, ficam só em Supabase Secrets. Esta tela não recebe nem grava essas chaves.
      </p>
      {fallback && (
        <p className="mb-3 rounded-2xl bg-sun/30 p-3 text-sm text-navy">
          Ainda não há formas cadastradas. O checkout continua usando o Pix e o Mercado Pago de Configurações, se estiverem preenchidos.
          {legacyPix ? ' Para migrar, cadastre o Pix manual aqui com a mesma chave e o mesmo recebedor.' : ''}
        </p>
      )}
      <div className="mb-4 flex flex-wrap gap-2">
        <Link to="/admin/configuracoes" className="rounded-xl border border-navy/15 px-3 py-2 text-sm font-bold">Configurações</Link>
        <Link to="/admin/financeiro" className="rounded-xl border border-navy/15 px-3 py-2 text-sm font-bold">Recebimentos</Link>
      </div>
      {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
      {message && <p className="mb-3 text-sm text-navy/70">{message}</p>}

      <div className="mb-4 rounded-2xl bg-white p-4 shadow-card">
        <button type="button" className="font-extrabold text-navy" onClick={() => setGuideOpen((open) => !open)}>Como conectar</button>
        {guideOpen && (
          <div className="mt-3 space-y-2 text-sm text-navy/80">
            <p>Link externo: o aluno abre o checkout da plataforma e a equipe aprova ou recusa em Recebimentos. Voltar do link não libera a matrícula.</p>
            <p>API automática: o Mercado Pago confirma pelo webhook. MP_ACCESS_TOKEN e MP_WEBHOOK_SECRET entram com supabase secrets set, nunca neste formulário.</p>
            <p>{CONNECT_GUIDE[draft.provider_name] ?? CONNECT_GUIDE.Outro}</p>
          </div>
        )}
      </div>

      {!editing && (
        <div className="mb-4 grid gap-2 sm:grid-cols-2">
          <button type="button" className="rounded-2xl bg-navy px-4 py-3 font-bold text-white" onClick={() => startCreate('pix_manual')}>+ Adicionar forma de pagamento · Pix Manual</button>
          <button type="button" className="rounded-2xl bg-electric px-4 py-3 font-bold text-white" onClick={() => startCreate('external_link')}>+ Adicionar forma de pagamento · Link externo</button>
          <button type="button" className="rounded-2xl border border-navy/15 px-4 py-3 font-bold" onClick={() => startCreate('mercadopago_api')}>+ Adicionar forma de pagamento · Mercado Pago API</button>
          {whatsappNumber.trim() ? (
            <button type="button" className="rounded-2xl border border-navy/15 px-4 py-3 font-bold" onClick={() => startCreate('whatsapp_manual')}>+ Adicionar forma de pagamento · WhatsApp</button>
          ) : (
            <p className="rounded-2xl bg-white px-4 py-3 text-sm text-navy/60 shadow-card">WhatsApp fica oculto enquanto o número global estiver vazio.</p>
          )}
        </div>
      )}

      {editing && (
        <form className="mb-6 grid gap-3 rounded-2xl bg-white p-4 shadow-card" onSubmit={(event) => { event.preventDefault(); void save() }}>
          <p className="font-extrabold text-navy">{draft.id ? 'Editar forma de pagamento' : 'Nova forma de pagamento'}</p>
          <p className="text-sm text-navy/70">{methodTypeLabel(draft.method_type)}</p>
          <label className="text-sm font-semibold">Nome
            <input className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2 font-normal" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </label>
          {draft.method_type === 'external_link' && (
            <>
              <label className="text-sm font-semibold">Plataforma
                <select className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2 font-normal" value={draft.provider_name} onChange={(e) => setDraft({ ...draft, provider_name: e.target.value })}>
                  {EXTERNAL_PROVIDERS.map((provider) => <option key={provider} value={provider}>{provider}</option>)}
                </select>
              </label>
              <p className="text-sm text-navy/70">{CONNECT_GUIDE[draft.provider_name] ?? CONNECT_GUIDE.Outro}</p>
              <label className="text-sm font-semibold">URL https://
                <input className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2 font-normal" value={draft.checkout_url} onChange={(e) => setDraft({ ...draft, checkout_url: e.target.value })} placeholder="https://" />
              </label>
              <label className="flex gap-2 text-sm"><input type="checkbox" checked={draft.supports_installments} onChange={(e) => setDraft({ ...draft, supports_installments: e.target.checked })} /> Parcelas só informativas</label>
              {draft.supports_installments && (
                <label className="text-sm font-semibold">Máximo de parcelas
                  <input className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2 font-normal" inputMode="numeric" value={draft.max_installments} onChange={(e) => setDraft({ ...draft, max_installments: e.target.value })} />
                </label>
              )}
            </>
          )}
          {draft.method_type === 'pix_manual' && (
            <>
              <label className="text-sm font-semibold">Tipo da chave
                <select className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2 font-normal" value={draft.pix_key_type} onChange={(e) => setDraft({ ...draft, pix_key_type: e.target.value })}>
                  {['cpf', 'cnpj', 'email', 'telefone', 'aleatoria'].map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
              <label className="text-sm font-semibold">Chave Pix
                <input className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2 font-normal" value={draft.pix_key} onChange={(e) => setDraft({ ...draft, pix_key: e.target.value })} />
              </label>
              <label className="text-sm font-semibold">Recebedor
                <input className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2 font-normal" value={draft.pix_recipient_name} onChange={(e) => setDraft({ ...draft, pix_recipient_name: e.target.value })} />
              </label>
              <label className="text-sm font-semibold">Banco
                <input className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2 font-normal" value={draft.pix_bank} onChange={(e) => setDraft({ ...draft, pix_bank: e.target.value })} />
              </label>
            </>
          )}
          {draft.method_type === 'mercadopago_api' && (
            <div className="space-y-2 text-sm text-navy/80">
              <p>Status no servidor: {mercadopagoReady ? 'pronto para ativar' : 'Requer configuração no servidor'}.</p>
              <p>MP_ACCESS_TOKEN e MP_WEBHOOK_SECRET entram só com supabase secrets set. Não cole essas chaves aqui.</p>
              <label className="block font-semibold text-navy">Ambiente
                <select className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2 font-normal" value={draft.environment} onChange={(e) => setDraft({ ...draft, environment: e.target.value })}>
                  <option value="test">test</option>
                  <option value="production">production</option>
                </select>
              </label>
            </div>
          )}
          {draft.method_type === 'whatsapp_manual' && (
            <label className="text-sm font-semibold">Mensagem opcional
              <textarea className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2 font-normal" rows={3} value={draft.custom_message} onChange={(e) => setDraft({ ...draft, custom_message: e.target.value })} />
            </label>
          )}
          <label className="text-sm font-semibold">Texto do botão
            <input className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2 font-normal" value={draft.button_label} onChange={(e) => setDraft({ ...draft, button_label: e.target.value })} />
          </label>
          <label className="text-sm font-semibold">Instruções para o aluno
            <textarea className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2 font-normal" rows={3} value={draft.instructions} onChange={(e) => setDraft({ ...draft, instructions: e.target.value })} />
          </label>
          <label className="text-sm font-semibold">Curso
            <select className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2 font-normal" value={draft.course_id} onChange={(e) => setDraft({ ...draft, course_id: e.target.value })}>
              <option value="">Todos os cursos</option>
              {courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
            </select>
          </label>
          <label className="flex gap-2 text-sm">
            <input
              type="checkbox"
              checked={draft.is_active}
              disabled={draft.method_type === 'mercadopago_api' && !mercadopagoReady}
              onChange={(e) => setDraft({ ...draft, is_active: e.target.checked })}
            />
            Ativa no checkout
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="rounded-2xl bg-navy px-4 py-2 font-bold text-white">Salvar</button>
            <button type="button" className="rounded-2xl border border-navy/15 px-4 py-2 font-bold" onClick={() => setEditing(false)}>Cancelar</button>
          </div>
        </form>
      )}

      {methods.length === 0 && <p className="text-navy/70">Nenhuma forma de pagamento cadastrada.</p>}
      <ul className="grid gap-3">
        {methods.map((method, index) => (
          <li key={method.id ?? `${method.method_type}-${index}`} className="rounded-2xl bg-white p-4 shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-extrabold text-navy">{method.name}</p>
                <p className="text-sm text-navy/70">{methodTypeLabel(method.method_type)}{method.provider_name ? ` · ${method.provider_name}` : ''}</p>
                <p className="text-sm text-navy/60">{method.course_id ? courseName[method.course_id] ?? 'Curso' : 'Todos os cursos'} · ordem {method.sort_order}</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${method.status_badge === 'ativa' ? 'bg-electric/10 text-electric' : method.status_badge === 'requer_configuracao' ? 'bg-sun/40 text-navy' : 'bg-mist text-navy/70'}`}>
                {statusBadgeLabel(method.status_badge)}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="rounded-xl bg-navy px-3 py-2 text-sm font-bold text-white" onClick={() => void toggle(method)}>{method.is_active ? 'Pausar' : 'Ativar'}</button>
              <button type="button" className="rounded-xl border border-navy/15 px-3 py-2 text-sm font-bold" disabled={index === 0} onClick={() => void move(index, -1)}>Subir</button>
              <button type="button" className="rounded-xl border border-navy/15 px-3 py-2 text-sm font-bold" disabled={index === methods.length - 1} onClick={() => void move(index, 1)}>Descer</button>
              <button type="button" className="rounded-xl border border-navy/15 px-3 py-2 text-sm font-bold" onClick={() => { setDraft(draftFrom(method)); setEditing(true); setError(''); setMessage('') }}>Editar</button>
              <button type="button" className="rounded-xl border border-navy/15 px-3 py-2 text-sm font-bold" onClick={() => void remove(method)}>Excluir</button>
            </div>
          </li>
        ))}
      </ul>
    </AdminShell>
  )
}
