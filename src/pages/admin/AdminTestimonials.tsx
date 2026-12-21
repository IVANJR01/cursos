import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { AdminShell } from './AdminShell'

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
    await supabase.from('testimonials').update({
      consent_granted: item.consent_granted,
      is_published: item.is_published,
      author_name: item.author_name,
      stage_label: item.stage_label,
      body: item.body,
    }).eq('id', item.id)
    await load()
  }

  return (
    <AdminShell title="Depoimentos">
      <div className="rounded-2xl bg-white p-4 shadow-card">
        <input value={form.author_name} onChange={(e) => setForm({ ...form, author_name: e.target.value })} placeholder="Nome" className="w-full rounded-xl border border-navy/10 px-3 py-2" />
        <input value={form.stage_label} onChange={(e) => setForm({ ...form, stage_label: e.target.value })} placeholder="Etapa" className="mt-2 w-full rounded-xl border border-navy/10 px-3 py-2" />
        <textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder="Texto" className="mt-2 w-full rounded-xl border border-navy/10 px-3 py-2" />
        <label className="mt-2 flex gap-2 text-sm"><input type="checkbox" checked={form.consent_granted} onChange={(e) => setForm({ ...form, consent_granted: e.target.checked })} /> Consentimento</label>
        <label className="mt-2 flex gap-2 text-sm"><input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} /> Publicado</label>
        <button type="button" className="mt-3 rounded-2xl bg-navy px-4 py-2 font-bold text-white" onClick={() => void save()}>Adicionar</button>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      </div>
      {rows.length === 0 && <p className="mt-4 text-navy/70">Nenhum depoimento cadastrado.</p>}
      <ul className="mt-4 grid gap-3">
        {rows.map((row) => (
          <li key={row.id} className="rounded-2xl bg-white p-4 shadow-card">
            <p className="font-bold text-navy">{row.author_name}</p>
            <p className="text-sm text-navy/70">{row.body}</p>
            <label className="mt-2 flex gap-2 text-sm"><input type="checkbox" checked={row.consent_granted} onChange={(e) => void update({ ...row, consent_granted: e.target.checked, is_published: e.target.checked ? row.is_published : false })} /> Consentimento</label>
            <label className="mt-2 flex gap-2 text-sm"><input type="checkbox" checked={row.is_published} onChange={(e) => void update({ ...row, is_published: e.target.checked })} /> Publicado</label>
          </li>
        ))}
      </ul>
    </AdminShell>
  )
}
