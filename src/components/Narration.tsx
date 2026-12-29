import { useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import audioUrl from '../assets/narracao-teste-elevenlabs.io.mp3'

/** Igual ao áudio, para quem está sem som ou não ouve. Mudou o áudio, mude aqui. */
const TEXT = 'Oi! Parou de estudar e quer voltar? Você não está sozinho. Aqui você responde quatro perguntas rápidas, só tocando na tela. Depois, deixa seu nome e seu WhatsApp, e a nossa equipe explica o que você precisa e tira suas dúvidas. Toque no botão amarelo e comece agora.'

/** Explicação em áudio. Nada é baixado nem tocado antes do toque da pessoa. */
export default function Narration() {
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [opened, setOpened] = useState(false)
  const [progress, setProgress] = useState(0)
  const [failed, setFailed] = useState(false)

  const toggle = () => {
    const el = audio.current
    if (!el) return
    setOpened(true)
    if (!el.paused) {
      el.pause()
      return
    }
    setFailed(false)
    // Pausar durante o carregamento também rejeita o play(); isso não é falha.
    el.play().catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === 'AbortError')) setFailed(true)
    })
  }

  return (
    <div className="mt-5 max-w-xl">
      <button
        type="button"
        onClick={toggle}
        className="relative flex min-h-[60px] w-full items-center gap-3 overflow-hidden rounded-2xl border border-white/20 bg-white/[0.07] px-3 py-2 text-left text-white transition hover:bg-white/[0.12]"
      >
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-electric" aria-hidden>
          {playing ? <Pause className="h-5 w-5" /> : <Play className="ml-0.5 h-5 w-5" />}
        </span>
        <span>
          <span className="block text-base font-bold">{playing ? 'Pausar explicação' : 'Ouvir explicação'}</span>
          <span className="block text-sm text-white/75">20 segundos · voz gerada por IA</span>
        </span>
        <span className="absolute bottom-0 left-0 h-1 bg-electric" style={{ width: `${progress}%` }} aria-hidden />
      </button>
      {failed && <p role="alert" className="mt-2 text-sm font-semibold text-sun">O áudio não abriu. Leia a explicação abaixo.</p>}
      {opened && <p className="mt-2 text-sm leading-relaxed text-white/80">{TEXT}</p>}
      <audio
        ref={audio}
        src={audioUrl}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setProgress((e.currentTarget.currentTime / e.currentTarget.duration) * 100 || 0)}
        onEnded={() => { setPlaying(false); setProgress(0) }}
      />
    </div>
  )
}
