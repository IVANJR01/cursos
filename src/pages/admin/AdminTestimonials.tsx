import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { AdminShell } from './AdminShell'
import { ProofPhotos } from './ProofPhotos'
import { Card, Notice, outline, Pill, solid } from './ui'

type Item = {
  id: string
  author_name: string
  stage_label: string
  body: string
  consent_granted: boolean
  is_published: boolean
}

const empty = { author_name: '', stage_label: '', body: '', consent_granted: false, is_published: false }

export function AdminTestimonials() {
  const [rows, setRows] = useState<Item[]>([])
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')

  const load = async () => {
    if (!supabase) return
    const { data } = await supabase.from('testimonials').select('id, author_name, stage_label, body, consent_granted, is_published').order('created_at', { ascending: false })
    setRows((data ?? []) as Item[])
  }

  useEffect(() => { void load() }, [])

  const save = async () => {
    if (!supabase) return
    if (form.is_published && !form.consent_granted) {
      setError('Só publique depoimento com consentimento.')
      return
    }
    const { error: saveError } = await supabase.from('testimonials').insert(form)
    if (saveError) setError(saveError.message)
    else {
      setForm(empty)
      setError('')
      await load()
    }
  }

  const update = async (item: Item) => {
    if (!supabase) return
    if (item.is_published && !item.consent_granted) {
      setError('Só publique depoimento com consentimento.')
      return
    }
    const { error: saveError } = await supabase.from('testimonials').update({
      consent_granted: item.consent_granted,
      is_published: item.is_published,
      author_name: item.author_name,
      stage_label: item.stage_label,
      body: item.body,
    }).eq('id', item.id)
    setError(saveError?.message ?? '')
    await load()
  }

  return (
    <AdminShell title="Provas sociais">
      <Notice error={error} />
      <div className="grid gap-5">
        <ProofPhotos />
        <Card title="Frases de alunos">
          {rows.length === 0 && <p className="mt-2 text-navy/75">Nenhuma frase cadastrada.</p>}
          <ul className="mt-2 divide-y divide-navy/10">
            {rows.map((row) => (
              <li key={row.id} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-navy">{row.author_name}</p>
                  <Pill tone={row.is_published ? 'good' : 'idle'}>{row.is_published ? 'Aparece no site' : 'Escondido'}</Pill>
                </div>
                <p className="mt-1 text-sm text-navy/80">{row.body}</p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <button type="button" className={row.is_published ? outline : solid} disabled={!row.is_published && !row.consent_granted} onClick={() => void update({ ...row, is_published: !row.is_published })}>{row.is_published ? 'Esconder' : 'Mostrar no site'}</button>
                  <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={row.consent_granted} onChange={(e) => void update({ ...row, consent_granted: e.target.checked, is_published: e.target.checked ? row.is_published : false })} /> A pessoa autorizou</label>
                </div>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Nova frase">
          <p className="mt-1 text-sm text-navy/75">Use só depoimento real, de quem autorizou a publicação.</p>
          <form className="mt-3 grid gap-3" onSubmit={(event) => { event.preventDefault(); void save() }}>
            <label className="text-sm font-semibold text-navy">Nome de quem falou
              <input required value={form.author_name} onChange={(e) => setForm({ ...form, author_name: e.target.value })} className="field" />
            </label>
            <label className="text-sm font-semibold text-navy">Curso
              <input value={form.stage_label} onChange={(e) => setForm({ ...form, stage_label: e.target.value })} placeholder="Ex.: Ensino Médio" className="field" />
            </label>
            <label className="text-sm font-semibold text-navy">O que a pessoa disse
              <textarea required rows={3} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className="field" />
            </label>
            <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={form.consent_granted} onChange={(e) => setForm({ ...form, consent_granted: e.target.checked, is_published: e.target.checked && form.is_published })} /> A pessoa autorizou a publicação</label>
            <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" disabled={!form.consent_granted} checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} /> Mostrar no site agora</label>
            <button type="submit" className={`${solid} sm:justify-self-start`}>Adicionar</button>
          </form>
        </Card>
      </div>
    </AdminShell>
  )
}
