import { useEffect, useState } from 'react'
import { useSiteSettings } from '../../settings/SiteSettingsContext'
import { safeHttpUrl } from '../../lib/safeContent'
import { certificateStatusLabel } from '../../lib/statusLabels'
import { supabase } from '../../lib/supabase'
import { StudentShell } from './StudentShell'

type Row = { id: string; certificate_status: string; certificate_code: string; certificate_url: string; course_id: string }

export function StudentCertificate() {
  const { settings, institutionReady } = useSiteSettings()
  const [rows, setRows] = useState<Row[]>([])

  useEffect(() => {
    if (!supabase) return
    void supabase.from('enrollments').select('id, certificate_status, certificate_code, certificate_url, course_id').then(({ data }) => {
      setRows((data ?? []) as Row[])
    })
  }, [])

  return (
    <StudentShell title="Certificado">
      <p className="text-sm text-navy/70">
        {institutionReady
          ? `A emissão e a validade dependem da instituição ${settings.certifying_institution_name}.`
          : 'A emissão e a validade dependem da instituição certificadora.'}
      </p>
      {rows.length === 0 && <p className="mt-4 text-navy/70">Nenhuma matrícula com certificado.</p>}
      <ul className="mt-4 grid gap-3">
        {rows.map((row) => (
          <li key={row.id} className="rounded-2xl bg-white p-4 shadow-card">
            <p className="font-bold text-navy">Status: {certificateStatusLabel(row.certificate_status)}</p>
            {row.certificate_code && <p className="text-sm text-navy/70">Código: {row.certificate_code}</p>}
            {safeHttpUrl(row.certificate_url) && (
              <a href={safeHttpUrl(row.certificate_url) ?? undefined} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-bold text-electric">Abrir certificado</a>
            )}
          </li>
        ))}
      </ul>
    </StudentShell>
  )
}
