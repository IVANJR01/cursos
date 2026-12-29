import { useEffect, useState } from 'react'
import { useSiteSettings } from '../../settings/SiteSettingsContext'
import { openPrivateFile } from '../../lib/privateFile'
import { safeHttpUrl } from '../../lib/safeContent'
import { certificateStatusLabel } from '../../lib/statusLabels'
import { supabase } from '../../lib/supabase'
import { StudentShell } from './StudentShell'

type Row = { id: string; certificate_status: string; certificate_code: string; certificate_url: string; course_id: string }

export function StudentCertificate() {
  const { settings, institutionReady } = useSiteSettings()
  const [rows, setRows] = useState<Row[]>([])
  const [files, setFiles] = useState<Record<string, string>>({})
  const [error, setError] = useState('')

  useEffect(() => {
    if (!supabase) return
    void supabase.from('enrollments').select('id, certificate_status, certificate_code, certificate_url, course_id').then(({ data }) => {
      setRows((data ?? []) as Row[])
    })
    void supabase.from('certificate_files').select('enrollment_id, storage_path').then(({ data }) => {
      setFiles(Object.fromEntries((data ?? []).map((row) => [row.enrollment_id, row.storage_path])))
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
      {error && <p role="alert" className="mt-4 text-sm font-semibold text-red-700">{error}</p>}
      <ul className="mt-4 grid gap-3">
        {rows.map((row) => (
          <li key={row.id} className="rounded-2xl bg-white p-4 shadow-card">
            <p className="font-bold text-navy">Status: {certificateStatusLabel(row.certificate_status)}</p>
            {row.certificate_code && <p className="text-sm text-navy/70">Código: {row.certificate_code}</p>}
            {files[row.id] && (
              <button type="button" className="btn-primary mt-3 w-full sm:w-auto" onClick={() => void openPrivateFile('certificates', files[row.id]).then((ok) => setError(ok ? '' : 'Não consegui abrir o certificado. Tente de novo.'))}>Abrir meu certificado</button>
            )}
            {!files[row.id] && safeHttpUrl(row.certificate_url) && (
              <a href={safeHttpUrl(row.certificate_url) ?? undefined} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-bold text-electric">Abrir certificado</a>
            )}
          </li>
        ))}
      </ul>
    </StudentShell>
  )
}
