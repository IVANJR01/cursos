import { useEffect, useState } from 'react'
import { safeHttpUrl } from '../../lib/safeContent'
import { supabase } from '../../lib/supabase'
import { StudentShell } from './StudentShell'

type Enrollment = { enrollment_id: string; course_title: string }

export function StudentExam() {
  const [rows, setRows] = useState<Array<Enrollment & { available: boolean; url: string; missing: string[] }>>([])

  useEffect(() => {
    if (!supabase) return
    const client = supabase
    void (async () => {
      const { data } = await client.rpc('student_dashboard')
      const enrollments = (data ?? []) as Enrollment[]
      const next = []
      for (const enrollment of enrollments) {
        const { data: access } = await client.rpc('exam_access', { p_enrollment_id: enrollment.enrollment_id })
        next.push({
          ...enrollment,
          available: Boolean(access?.available),
          url: safeHttpUrl(String(access?.exam_access_url ?? '')) ?? '',
          missing: (access?.missing as string[]) ?? [],
        })
      }
      setRows(next)
    })()
  }, [])

  return (
    <StudentShell title="Prova">
      {rows.length === 0 && <p className="text-navy/70">Nenhuma matrícula para liberar a prova.</p>}
      <ul className="grid gap-3">
        {rows.map((row) => (
          <li key={row.enrollment_id} className="rounded-2xl bg-white p-4 shadow-card">
            <p className="font-bold text-navy">{row.course_title}</p>
            {row.available && row.url ? (
              <a href={row.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-bold text-electric">Abrir prova</a>
            ) : (
              <p className="mt-2 text-sm text-navy/70">Ainda falta: {row.missing.join(', ') || 'liberação da equipe'}.</p>
            )}
          </li>
        ))}
      </ul>
    </StudentShell>
  )
}
