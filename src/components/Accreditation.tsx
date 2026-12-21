import { useEffect, useState } from 'react'
import { Building2, ExternalLink, ShieldCheck } from 'lucide-react'
import {
  institutionalProofPublicUrl,
  listPublishedInstitutionalProofs,
  type InstitutionalProof,
} from '../lib/institutionalProofs'
import { safeHttpUrl } from '../lib/safeContent'
import { useSiteSettings } from '../settings/SiteSettingsContext'
import { SectionTitle } from './ui'

export function Accreditation() {
  const { settings, institutionReady } = useSiteSettings()
  const [proofs, setProofs] = useState<InstitutionalProof[]>([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    void listPublishedInstitutionalProofs().then((rows) => {
      setProofs(rows)
      setLoaded(true)
    })
  }, [])

  if (!institutionReady) return null

  const consultUrl = safeHttpUrl(settings.authorization_consult_url)
  const certificateUrl = safeHttpUrl(settings.certificate_consult_url)
  const intro = settings.transparency_intro.trim()
    || 'Dados da instituição certificadora autorizada cadastrados no painel. Não inventamos selos, números ou autorizações.'

  return (
    <section
      id="credenciamento"
      className="relative overflow-hidden bg-gradient-to-b from-mist via-white to-mist py-14 sm:py-24"
      aria-labelledby="credenciamento-title"
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(ellipse_at_top,_rgba(23,105,255,0.12),_transparent_70%)]"
        aria-hidden
      />
      <div className="container-x relative">
        <SectionTitle
          eyebrow="Credenciamento e Transparência"
          title={<span id="credenciamento-title">Instituição certificadora autorizada</span>}
          subtitle={intro}
        />

        <div className="reveal mx-auto max-w-4xl overflow-hidden rounded-[28px] border border-navy/10 bg-white/90 shadow-[0_18px_50px_-28px_rgba(7,20,38,0.45)]">
          <div className="grid gap-0 md:grid-cols-[1.1fr_0.9fr]">
            <div className="space-y-5 p-6 sm:p-8">
              <div className="flex items-start gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-electric/10 text-electric">
                  <Building2 className="h-5 w-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-electric">Razão social</p>
                  <p className="mt-1 break-words text-lg font-extrabold text-navy sm:text-xl">
                    {settings.certifying_institution_name}
                  </p>
                </div>
              </div>

              <dl className="grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/45">CNPJ</dt>
                  <dd className="mt-1 break-words font-bold text-navy">{settings.cnpj}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/45">Modalidade</dt>
                  <dd className="mt-1 break-words font-bold text-navy">{settings.authorization_modality}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/45">Ato / portaria ou referência pública</dt>
                  <dd className="mt-1 break-words font-bold text-navy">{settings.authorization_act}</dd>
                </div>
              </dl>

              {(consultUrl || certificateUrl) && (
                <div className="flex flex-wrap gap-3 pt-1">
                  {consultUrl && (
                    <a
                      href={consultUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-navy px-4 py-2 text-sm font-bold text-white"
                    >
                      Consultar autorização <ExternalLink className="h-4 w-4" aria-hidden />
                    </a>
                  )}
                  {certificateUrl && (
                    <a
                      href={certificateUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-navy/15 px-4 py-2 text-sm font-bold text-navy"
                    >
                      Consultar certificado <ExternalLink className="h-4 w-4" aria-hidden />
                    </a>
                  )}
                </div>
              )}
            </div>

            <aside className="border-t border-navy/10 bg-navy p-6 text-white sm:p-8 md:border-l md:border-t-0">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-sun" aria-hidden />
                <div>
                  <p className="font-extrabold">Privacidade e LGPD</p>
                  <p className="mt-2 text-sm leading-relaxed text-white/75">
                    Comprovantes públicos só entram na galeria depois de anonimização. Não publicamos CPF, RG, telefone, e-mail, endereço ou dados bancários.
                  </p>
                </div>
              </div>
              <p className="mt-6 rounded-2xl bg-white/5 px-4 py-3 text-sm text-white/70">
                Confira sempre a autorização nos canais oficiais antes de decidir. Este bloco só mostra o que foi cadastrado no painel.
              </p>
            </aside>
          </div>
        </div>

        {loaded && proofs.length > 0 && (
          <div className="reveal mt-10 sm:mt-12">
            <div className="mb-5 max-w-2xl">
              <h3 className="text-xl font-extrabold text-navy sm:text-2xl">Comprovantes institucionais</h3>
              <p className="mt-2 text-sm text-navy/65 sm:text-base">
                Imagens já tratadas pela equipe. Dados sensíveis de alunos e terceiros permanecem ocultos.
              </p>
            </div>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {proofs.map((proof) => {
                const src = institutionalProofPublicUrl(proof.storage_path)
                if (!src) return null
                return (
                  <li key={proof.id} className="min-w-0 overflow-hidden rounded-[24px] border border-navy/10 bg-white">
                    <figure>
                      <div className="aspect-[4/5] overflow-hidden bg-mist">
                        <img
                          src={src}
                          alt={proof.title}
                          className="h-full w-full object-cover"
                          loading="lazy"
                          decoding="async"
                        />
                      </div>
                      <figcaption className="space-y-1 p-4">
                        <p className="font-bold text-navy">{proof.title}</p>
                        {proof.caption && <p className="text-sm text-navy/65">{proof.caption}</p>}
                        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-electric">Anonimizado</p>
                      </figcaption>
                    </figure>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}
