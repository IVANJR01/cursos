import { usePublishedProofPhotos } from '../lib/proofPhotos'
import { SectionTitle } from './ui'

/** Mostra as fotos publicadas no painel. Sem foto publicada, a seção não aparece. */
export function SocialProof() {
  const photos = usePublishedProofPhotos()
  if (photos.length === 0) return null
  return (
    <section id="provas" className="bg-mist py-12 sm:py-24">
      <div className="container-x">
        <SectionTitle
          eyebrow="Provas reais"
          title={<>O que <span className="text-electric">nos escreveram</span></>}
          subtitle="Mensagens reais, publicadas com autorização."
        />
        <ul tabIndex={0} aria-label="Fotos de mensagens" className="-mx-4 flex snap-x snap-mandatory items-center gap-3 overflow-x-auto px-4 pb-4 sm:mx-0 sm:gap-5 sm:px-0">
          {photos.map((photo) => (
            <li key={photo.id} className="w-[72%] max-w-[300px] shrink-0 snap-center sm:first:ml-auto sm:last:mr-auto">
              <figure>
                <img src={photo.url} alt={photo.caption || 'Print de mensagem recebida'} loading="lazy" className="mx-auto h-auto max-h-[480px] w-auto max-w-full rounded-3xl shadow-card" />
                {photo.caption && <figcaption className="mt-2 text-center text-sm text-navy/75">{photo.caption}</figcaption>}
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
