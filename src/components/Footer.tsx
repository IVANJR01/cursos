import { Link } from 'react-router-dom'
import { Instagram, Mail, MapPin } from 'lucide-react'
import { useSiteSettings } from '../settings/SiteSettingsContext'
import { Logo } from './Header'

const heading = 'text-xs font-bold uppercase tracking-wider text-white sm:text-sm'
const item = 'inline-block py-2 hover:text-white'

export function Footer({ onOpenCookies }: { onOpenCookies: () => void }) {
  const { settings, institutionReady } = useSiteSettings()
  return (
    <footer className="bg-navy pb-28 pt-14 text-white/80 sm:pb-14">
      <div className="container-x flex flex-col gap-8 lg:flex-row lg:justify-between lg:gap-16">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm">Orientação para quem quer concluir o Ensino Fundamental e o Ensino Médio.</p>
          {(settings.contact_email || settings.city_uf || settings.instagram_url) && (
            <ul className="mt-3 flex flex-wrap gap-x-5 text-sm">
              {settings.contact_email && <li className="flex items-center gap-2 py-2"><Mail className="h-4 w-4 text-sun" /> {settings.contact_email}</li>}
              {settings.city_uf && <li className="flex items-center gap-2 py-2"><MapPin className="h-4 w-4 text-sun" /> {settings.city_uf}</li>}
              {settings.instagram_url && (
                <li>
                  <a href={settings.instagram_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 py-2 hover:text-white">
                    <Instagram className="h-4 w-4 text-sun" /> Instagram
                  </a>
                </li>
              )}
            </ul>
          )}
        </div>
        {/* três grupos lado a lado, também no celular */}
        <nav aria-label="Rodapé" className="grid grid-cols-[auto_auto_auto] justify-between gap-x-3 text-[13px] sm:gap-x-12 sm:text-sm lg:gap-x-20">
          <div>
            <h2 className={heading}>Estudos</h2>
            <ul className="mt-2">
              <li><Link to="/cursos" className={item}>Cursos</Link></li>
              <li><a href="/#como-funciona" className={item}>Como funciona</a></li>
              {institutionReady && <li><a href="/#credenciamento" className={item}>Credenciamento</a></li>}
              <li><a href="/#faq" className={item}>Dúvidas</a></li>
            </ul>
          </div>
          <div>
            <h2 className={heading}>Acesso</h2>
            <ul className="mt-2">
              <li><Link to="/aluno" className={item}>Área do aluno</Link></li>
              <li><Link to="/equipe" className={item}>Equipe</Link></li>
            </ul>
          </div>
          <div>
            <h2 className={heading}>Avisos</h2>
            <ul className="mt-2">
              <li><Link to="/termos" className={item}>Termos</Link></li>
              <li><Link to="/privacidade" className={item}>Privacidade</Link></li>
              <li><button type="button" onClick={onOpenCookies} className={item}>Cookies</button></li>
            </ul>
          </div>
        </nav>
      </div>
      <div className="container-x mt-8 border-t border-white/10 pt-6 text-xs text-white/45">
        © {new Date().getFullYear()} {settings.brand_name}.{' '}
        {institutionReady
          ? `Certificação: ${settings.certifying_institution_name}, CNPJ ${settings.cnpj}. ${settings.authorization_act}.`
          : 'Este site presta orientação e encaminhamento. Não emite certificados.'}
      </div>
    </footer>
  )
}
