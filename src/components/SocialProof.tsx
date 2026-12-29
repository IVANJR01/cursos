import { usePublishedProofPhotos } from '../lib/proofPhotos'
import { SectionTitle } from './ui'

/** Recortes reais de um mesmo aluno, sem nome, foto nem certificado. Autorização confirmada pelo responsável do site em 28/12/2026. */
const MESSAGES = [
  { src: '/provas/mensagem-1.webp', w: 620, h: 261, alt: 'Mensagens do aluno no WhatsApp: "Show" e "Muito obrigado".' },
  { src: '/provas/mensagem-2.webp', w: 620, h: 256, alt: 'Mensagens do aluno no WhatsApp: "Deu certo" e "Muito obrigado".' },
]

function FirstMessages() {
  return (
    <div className="space-y-3 overflow-hidden rounded-3xl bg-[#0b0b0b] p-3 shadow-card">
      {MESSAGES.map((m) => (
        <img key={m.src} src={m.src} width={m.w} height={m.h} alt={m.alt} className="h-auto w-full rounded-2xl" />
      ))}
    </div>
  )
}

/** Mostra as fotos publicadas no painel e, junto, as primeiras mensagens recebidas. */
export function SocialProof() {
  const photos = usePublishedProofPhotos()
  const many = photos.length > 0
  return (
    <section id="provas" className="bg-mist py-12 sm:py-24">
      <div className="container-x">
        <SectionTitle
          eyebrow={many ? 'Provas reais' : 'Conversa real'}
          title={many ? <>O que <span className="text-electric">nos escreveram</span></> : <>O que um aluno <span className="text-electric">nos escreveu</span></>}
          subtitle={many ? 'Mensagens reais, publicadas com autorização.' : 'Mensagens recebidas pelo WhatsApp, sem o nome para proteger o aluno.'}
        />
        {many ? (
          <ul tabIndex={0} aria-label="Fotos de mensagens" className="-mx-4 flex snap-x snap-mandatory items-center gap-3 overflow-x-auto px-4 pb-4 sm:mx-0 sm:gap-5 sm:px-0">
            {photos.map((photo) => (
              <li key={photo.id} className="w-[72%] max-w-[300px] shrink-0 snap-center first:sm:ml-auto">
                <figure>
                  <img src={photo.url} alt={photo.caption || 'Print de mensagem recebida'} loading="lazy" className="mx-auto h-auto max-h-[480px] w-auto max-w-full rounded-3xl shadow-card" />
                  {photo.caption && <figcaption className="mt-2 text-center text-sm text-navy/75">{photo.caption}</figcaption>}
                </figure>
              </li>
            ))}
            <li className="w-[72%] max-w-[300px] shrink-0 snap-center sm:mr-auto"><FirstMessages /></li>
          </ul>
        ) : (
          <div className="mx-auto max-w-md"><FirstMessages /></div>
        )}
      </div>
    </section>
  )
}
