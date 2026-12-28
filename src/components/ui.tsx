import { useEffect, type ReactNode } from 'react'
import { getWhatsAppLink } from '../lib/whatsapp'
import { trackLead } from '../lib/tracking'

type Variant = 'primary' | 'secondary' | 'blue' | 'outline-dark'

const styles: Record<Variant, string> = {
  primary:
    'bg-sun text-navy shadow-glow hover:bg-sun-300 hover:-translate-y-0.5',
  secondary:
    'border border-white/25 bg-white/5 text-white backdrop-blur hover:bg-white/10 hover:border-white/40',
  blue: 'bg-electric text-white shadow-blue hover:bg-electric-400 hover:-translate-y-0.5',
  'outline-dark':
    'border-2 border-navy/15 text-navy hover:border-electric hover:text-electric',
}

/** Aparência única dos botões da página, seja link, rota ou botão. */
export function ctaClass(variant: Variant = 'primary', size: 'md' | 'lg' = 'md') {
  const sz = size === 'lg' ? 'min-h-[60px] px-7 py-4 text-base sm:text-lg' : 'min-h-[52px] px-6 py-3 text-sm sm:text-[15px]'
  return `group inline-flex items-center justify-center gap-2.5 rounded-2xl text-center font-bold uppercase leading-tight tracking-wide transition-all duration-300 [&>svg]:shrink-0 ${sz} ${styles[variant]}`
}

/** Botão que abre o WhatsApp. */
export function CTAButton({
  children,
  variant = 'primary',
  message,
  source,
  size = 'md',
  className = '',
  icon,
  href,
}: {
  children: ReactNode
  variant?: Variant
  message?: string
  source: string
  size?: 'md' | 'lg'
  className?: string
  icon?: ReactNode
  /** Quando informado, o botão vai para este link em vez do WhatsApp */
  href?: string
}) {
  return (
    <a
      href={href ?? getWhatsAppLink(message) ?? '/#contato'}
      target={!href && getWhatsAppLink(message) ? '_blank' : undefined}
      rel={!href && getWhatsAppLink(message) ? 'noopener noreferrer' : undefined}
      onClick={() => trackLead(source)}
      className={`${ctaClass(variant, size)} ${className}`}
    >
      {children}
      {icon}
    </a>
  )
}

export function SectionTitle({
  eyebrow,
  title,
  subtitle,
  dark = false,
  center = true,
}: {
  eyebrow?: string
  title: ReactNode
  subtitle?: string
  dark?: boolean
  center?: boolean
}) {
  return (
    <div className={`reveal mb-8 max-w-3xl sm:mb-12 ${center ? 'mx-auto text-center' : ''}`}>
      {eyebrow && (
        <span
          className={`eyebrow mb-4 ${dark ? 'border-sun/30 bg-sun/10 text-sun' : 'border-electric/20 bg-electric/5 text-electric'}`}
        >
          {eyebrow}
        </span>
      )}
      <h2 className={`text-[1.9rem] font-extrabold leading-[1.1] sm:text-4xl lg:text-5xl ${dark ? 'text-white' : 'text-navy'}`}>
        {title}
      </h2>
      {subtitle && (
        <p className={`mt-3 text-[15px] sm:mt-4 sm:text-lg ${dark ? 'text-white/70' : 'text-navy/65'}`}>{subtitle}</p>
      )}
    </div>
  )
}

/** Ativa a animação de entrada (.reveal), inclusive no que é carregado depois da página abrir. */
export function useReveal() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-visible')
            io.unobserve(e.target)
          }
        }),
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    )
    const observe = () => document.querySelectorAll('.reveal:not(.is-visible)').forEach((e) => io.observe(e))
    observe()
    const added = new MutationObserver(observe)
    added.observe(document.body, { childList: true, subtree: true })
    return () => {
      io.disconnect()
      added.disconnect()
    }
  }, [])
}

export function WhatsAppIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.79h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.88 9.88m8.41-18.3A11.81 11.81 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.16-3.48-8.41" />
    </svg>
  )
}
