import { useCallback, useEffect, useRef, useState } from 'react'
import { addProofPhoto, listProofPhotos, removeProofPhoto, setProofPhotoPublished, type ProofPhoto } from '../../lib/proofPhotos'
import { PhotoCover } from './PhotoCover'
import { Card, Notice, outline, Pill, solid } from './ui'

const check = 'flex min-h-[44px] items-center gap-3 text-sm text-navy'

export function ProofPhotos() {
  const [photos, setPhotos] = useState<ProofPhoto[]>([])
  const [file, setFile] = useState<File | null>(null)
  const [caption, setCaption] = useState('')
  const [consent, setConsent] = useState(false)
  const [clean, setClean] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [deleting, setDeleting] = useState('')
  const [canSend, setCanSend] = useState(false)
  const getImage = useRef<(() => Promise<Blob | null>) | null>(null)

  const load = useCallback(async () => {
    const result = await listProofPhotos(false)
    setPhotos(result.photos)
    if (result.error) setError(result.error)
  }, [])
  useEffect(() => { void load() }, [load])

  const reset = useCallback(() => {
    setFile(null); setCaption(''); setConsent(false); setClean(false); setCanSend(false)
    getImage.current = null
  }, [])
  const onReady = useCallback((get: () => Promise<Blob | null>) => { getImage.current = get; setCanSend(true) }, [])
  const onPhotoError = useCallback((text: string) => { reset(); setError(text) }, [reset])

  const run = async (work: () => Promise<string>, done: string) => {
    setBusy(true); setError(''); setMessage('')
    const problem = await work()
    if (problem) setError(problem)
    else { setMessage(done); await load() }
    setBusy(false)
    return !problem
  }

  const send = async (publish: boolean) => {
    const ok = await run(async () => {
      const image = await getImage.current?.()
      return image ? addProofPhoto(image, caption, publish) : 'Não consegui preparar a foto. Tente de novo.'
    }, publish ? 'Foto publicada no site.' : 'Foto guardada. Ela ainda não aparece no site.')
    if (ok) reset()
  }

  return (
    <Card title="Fotos e prints" id="fotos">
      <div className="mt-2"><Notice error={error} message={message} /></div>
      {!file ? (
        <label className={`${solid} cursor-pointer focus-within:ring-4 focus-within:ring-electric/40`}>
          Adicionar foto
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => { setError(''); setMessage(''); setCanSend(false); setFile(event.target.files?.[0] ?? null); event.target.value = '' }} />
        </label>
      ) : (
        <div className="rounded-2xl bg-mist p-3 sm:p-4">
          <PhotoCover key={`${file.name}-${file.lastModified}`} file={file} onReady={onReady} onError={onPhotoError} />
          <label className="mt-4 block text-sm font-semibold text-navy">Legenda (opcional)
            <input value={caption} maxLength={160} onChange={(event) => setCaption(event.target.value)} placeholder="Ex.: Mensagem de aluno do Ensino Médio" className="field" />
          </label>
          <label className={`${check} mt-2`}><input type="checkbox" className="h-5 w-5 shrink-0" checked={consent} onChange={(event) => setConsent(event.target.checked)} /> O aluno autorizou mostrar esta foto no site</label>
          <label className={check}><input type="checkbox" className="h-5 w-5 shrink-0" checked={clean} onChange={(event) => setClean(event.target.checked)} /> A foto não mostra certificado, documento nem dados pessoais</label>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={solid} disabled={busy || !canSend || !consent || !clean} onClick={() => void send(true)}>{busy ? 'Enviando...' : 'Publicar no site'}</button>
            <button type="button" className={outline} disabled={busy || !canSend || !consent || !clean} onClick={() => void send(false)}>Guardar sem publicar</button>
            <button type="button" className={outline} disabled={busy} onClick={reset}>Cancelar</button>
          </div>
        </div>
      )}
      {photos.length === 0 && !file && <p className="mt-3 text-sm text-navy/75">Nenhuma foto enviada por aqui ainda.</p>}
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {photos.map((photo) => (
          <li key={photo.id} className="flex flex-col rounded-2xl border border-navy/10 p-2">
            <img src={photo.url} alt={photo.caption || 'Foto de prova social'} className="h-44 w-full rounded-xl bg-mist object-contain" />
            <div className="mt-2"><Pill tone={photo.is_published ? 'good' : 'idle'}>{photo.is_published ? 'Aparece no site' : 'Escondida'}</Pill></div>
            {photo.caption && <p className="mt-1 text-sm text-navy/80">{photo.caption}</p>}
            <div className="mt-auto grid gap-2 pt-2">
              <button type="button" className={photo.is_published ? outline : solid} disabled={busy} onClick={() => void run(() => setProofPhotoPublished(photo.id, !photo.is_published), photo.is_published ? 'Foto retirada do site.' : 'Foto publicada no site.')}>{photo.is_published ? 'Esconder' : 'Publicar'}</button>
              {deleting === photo.id ? (
                <button type="button" className={`${outline} !border-red-300 !text-red-700`} disabled={busy} onClick={() => { setDeleting(''); void run(() => removeProofPhoto(photo), 'Foto apagada.') }}>Apagar de vez</button>
              ) : (
                <button type="button" className={outline} disabled={busy} onClick={() => setDeleting(photo.id)}>Apagar</button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}
