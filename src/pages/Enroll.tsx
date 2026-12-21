import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { supabase } from '../lib/supabase'
import { PublicShell } from './PublicShell'

type Checkout = {
  checkout_available: boolean
  price_cents: number
  pix_key?: string
  pix_holder_name?: string
  mercadopago_checkout_url?: string
}

export function Enroll() {
  const { slug = '' } = useParams()
  const { session, profile } = useAuth()
  const navigate = useNavigate()
  const [message, setMessage] = useState('Carregando…')
  const [pay, setPay] = useState<Checkout | null>(null)

  useEffect(() => {
    if (!session) {
      navigate('/entrar', { replace: true, state: { from: `/matricula/${slug}` } })
      return
    }
    if (!supabase || !profile) return
    if (profile.role !== 'aluno') {
      setMessage('A matrícula é feita com uma conta de aluno.')
      return
    }

    void (async () => {
      const client = supabase
      if (!client) return
      const { data: course } = await client.from('courses').select('id, title').eq('slug', slug).eq('published', true).maybeSingle()
      if (!course) {
        setMessage('Curso não encontrado.')
        return
      }
      const { data: offer } = await client.from('offers').select('id, slug, price_cents').eq('course_id', course.id).eq('active', true).maybeSingle()
      if (!offer) {
        setMessage('Não há oferta ativa para este curso.')
        return
      }
      const { data: status } = await client.rpc('checkout_status', { p_offer_slug: offer.slug })
      const available = Boolean(status?.checkout_available) && Number(status?.price_cents ?? 0) > 0
      if (!available) {
        setPay({ checkout_available: false, price_cents: Number(offer.price_cents ?? 0) })
        setMessage('O checkout direto está oculto porque o preço ou o meio de pagamento ainda não foi configurado. Use o atendimento para seguir.')
        return
      }

      const { data: existing } = await client
        .from('enrollments')
        .select('id')
        .eq('profile_id', profile.id)
        .eq('course_id', course.id)
        .maybeSingle()

      let enrollmentId = existing?.id as string | undefined
      if (!enrollmentId) {
        const { data: created, error } = await client
          .from('enrollments')
          .insert({
            profile_id: profile.id,
            course_id: course.id,
            offer_id: offer.id,
            status: 'aguardando_pagamento',
          })
          .select('id')
          .single()
        if (error || !created) {
          setMessage('Não foi possível iniciar a matrícula.')
          return
        }
        enrollmentId = created.id
      }

      const { data: instructions, error: payError } = await client.rpc('checkout_instructions', { p_enrollment_id: enrollmentId })
      if (payError || !instructions?.checkout_available) {
        setMessage('O checkout não está disponível agora. Fale com o atendimento.')
        return
      }
      setPay(instructions as Checkout)
      setMessage(`Matrícula de ${course.title}. Conclua o pagamento para seguir.`)
    })()
  }, [session, profile, slug, navigate])

  return (
    <PublicShell title="Matrícula">
      <p className="text-navy/70">{message}</p>
      {pay?.checkout_available && (
        <div className="mt-4 space-y-3 rounded-2xl bg-white p-4 shadow-card">
          <p className="font-bold text-navy">
            Valor: {(pay.price_cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
          </p>
          {pay.pix_key && (
            <p className="text-sm text-navy/70">
              Pix{pay.pix_holder_name ? ` · ${pay.pix_holder_name}` : ''}: <code>{pay.pix_key}</code>
            </p>
          )}
          {pay.mercadopago_checkout_url && (
            <a href={pay.mercadopago_checkout_url} target="_blank" rel="noopener noreferrer" className="font-bold text-electric">
              Pagar com cartão
            </a>
          )}
        </div>
      )}
      {!pay?.checkout_available && message !== 'Carregando…' && (
        <Link to="/#contato" className="mt-4 inline-block font-bold text-electric">Falar com o atendimento</Link>
      )}
    </PublicShell>
  )
}
