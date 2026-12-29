import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { outline } from './ui'

type Box = { x: number; y: number; w: number; h: number }
// Na página a foto aparece com até 300 px de largura; 720 já fica nítido e pesa bem menos.
const MAX_WIDTH = 720
const MAX_HEIGHT = 1600

const between = (a: { x: number; y: number }, b: { x: number; y: number }): Box => ({
  x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y),
})

/**
 * Cobre partes da foto com tarja cheia. A tarja é desenhada na própria imagem, no aparelho,
 * então o que está embaixo dela não é enviado.
 */
export function PhotoCover({ file, onReady, onError }: { file: File; onReady: (getImage: () => Promise<Blob | null>) => void; onError: (text: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const image = useRef<HTMLImageElement | null>(null)
  const start = useRef<{ x: number; y: number } | null>(null)
  const [boxes, setBoxes] = useState<Box[]>([])
  const [draft, setDraft] = useState<Box | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    let alive = true
    img.onload = () => {
      if (!alive || !canvas.current) return
      const scale = Math.min(1, MAX_WIDTH / img.naturalWidth, MAX_HEIGHT / img.naturalHeight)
      canvas.current.width = Math.round(img.naturalWidth * scale)
      canvas.current.height = Math.round(img.naturalHeight * scale)
      image.current = img
      setReady(true)
    }
    img.onerror = () => { if (alive) onError('Não consegui abrir esta foto. Envie o print em JPG ou PNG.') }
    img.src = url
    return () => { alive = false; URL.revokeObjectURL(url) }
  }, [file, onError])

  const paint = useCallback((list: Box[]) => {
    const target = canvas.current
    const context = target?.getContext('2d')
    if (!target || !context || !image.current) return
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, target.width, target.height)
    context.drawImage(image.current, 0, 0, target.width, target.height)
    context.fillStyle = '#8b95a1'
    for (const box of list) context.fillRect(box.x, box.y, box.w, box.h)
  }, [])

  useEffect(() => { if (ready) paint(draft ? [...boxes, draft] : boxes) }, [ready, boxes, draft, paint])

  useEffect(() => {
    if (!ready) return
    onReady(() => {
      paint(boxes)
      return new Promise((resolve) => {
        if (canvas.current) canvas.current.toBlob(resolve, 'image/jpeg', 0.8)
        else resolve(null)
      })
    })
  }, [ready, boxes, onReady, paint])

  const point = (event: PointerEvent<HTMLCanvasElement>) => {
    const area = event.currentTarget.getBoundingClientRect()
    return {
      x: ((event.clientX - area.left) / area.width) * event.currentTarget.width,
      y: ((event.clientY - area.top) / area.height) * event.currentTarget.height,
    }
  }
  const finish = () => {
    if (draft && draft.w > 6 && draft.h > 6) setBoxes((list) => [...list, draft])
    start.current = null
    setDraft(null)
  }

  return (
    <div>
      <p className="text-sm text-navy/80">Passe o dedo ou o mouse por cima do que quer esconder, como nome, foto de perfil e telefone.</p>
      <canvas
        ref={canvas}
        aria-label="Foto para cobrir dados"
        className="mx-auto mt-3 block max-h-[60vh] max-w-full cursor-crosshair touch-none rounded-xl border border-navy/15"
        onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); start.current = point(event) }}
        onPointerMove={(event) => { if (start.current) setDraft(between(start.current, point(event))) }}
        onPointerUp={finish}
        onPointerCancel={() => { start.current = null; setDraft(null) }}
      />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className={outline} disabled={boxes.length === 0} onClick={() => setBoxes((list) => list.slice(0, -1))}>Desfazer</button>
        <span className="text-sm text-navy/75">{boxes.length === 0 ? 'Nada coberto ainda' : `${boxes.length} ${boxes.length === 1 ? 'parte coberta' : 'partes cobertas'}`}</span>
      </div>
    </div>
  )
}
