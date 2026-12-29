import { CheckCheck, ChevronLeft, Phone, Video } from 'lucide-react'
import logo from '../assets/logo-3m-cursos.webp'
import { useSiteSettings } from '../settings/SiteSettingsContext'

type Msg = { from: 'me' | 'them'; text: string; time: string }

const chat: Msg[] = [
  { from: 'me', text: 'Olá! Parei no 1º ano do Ensino Médio. Ainda dá pra concluir? 🙏', time: '09:12' },
  { from: 'them', text: 'Olá! Dá sim, vamos analisar o seu caso. Qual a sua idade e até que série você estudou?', time: '09:13' },
  { from: 'me', text: 'Tenho 34 anos e terminei o 9º ano.', time: '09:14' },
  { from: 'them', text: 'Perfeito! Vou te explicar a modalidade, os documentos e cada etapa. 📚', time: '09:14' },
]

/** Celular simulando um atendimento pelo WhatsApp (exemplo ilustrativo). */
export function PhoneChat() {
  const { settings } = useSiteSettings()
  return (
    <div className="relative mx-auto w-[262px] sm:w-[320px]">
      <div className="relative rounded-[46px] border border-white/15 bg-gradient-to-b from-[#1b2a44] to-[#0a1527] p-[10px] shadow-[0_40px_80px_-20px_rgba(0,0,0,0.7)]">
        <div className="absolute left-1/2 top-[18px] z-20 h-[22px] w-[90px] -translate-x-1/2 rounded-full bg-black" />
        <div className="overflow-hidden rounded-[38px] bg-[#0B141A]">
          {/* topo do WhatsApp */}
          <div className="flex items-center gap-2 bg-[#1F2C34] px-3 pb-3 pt-11 text-white">
            <ChevronLeft className="h-5 w-5 text-white/70" />
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-navy">
              <img src={logo} alt="" className="h-7 w-auto" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{settings.brand_name}</p>
              <p className="text-[11px] text-whatsapp">online</p>
            </div>
            <Video className="h-5 w-5 text-white/70" />
            <Phone className="h-4 w-4 text-white/70" />
          </div>
          {/* conversa */}
          <div
            className="flex min-h-[340px] sm:min-h-[380px] flex-col gap-2 px-3 py-4"
            style={{
              backgroundColor: '#0B141A',
              backgroundImage:
                'radial-gradient(rgba(255,255,255,0.035) 1px, transparent 1px)',
              backgroundSize: '14px 14px',
            }}
          >
            <span className="mx-auto mb-1 rounded-md bg-[#1F2C34] px-2 py-0.5 text-[10px] uppercase tracking-wide text-white/55">Hoje</span>
            {chat.map((m, i) => (
              <div
                key={i}
                className={`chat-in max-w-[82%] rounded-xl px-3 py-2 text-[13px] leading-snug text-white shadow ${
                  m.from === 'me' ? 'self-end rounded-tr-sm bg-[#005C4B]' : 'self-start rounded-tl-sm bg-[#1F2C34]'
                }`}
                style={{ animationDelay: `${0.3 + i * 0.7}s` }}
              >
                {m.text}
                <span className="ml-2 inline-flex translate-y-0.5 items-center gap-0.5 text-[10px] text-white/50">
                  {m.time}
                  {m.from === 'me' && <CheckCheck className="h-3.5 w-3.5 text-sky-400" />}
                </span>
              </div>
            ))}
            <div className="chat-in self-start rounded-xl rounded-tl-sm bg-[#1F2C34] px-4 py-3" style={{ animationDelay: '3.2s' }}>
              <span className="typing flex gap-1">
                <i /><i /><i />
              </span>
            </div>
          </div>
        </div>
      </div>
      <p className="mt-3 text-center text-[11px] text-white/40">Simulação ilustrativa de atendimento</p>
    </div>
  )
}
