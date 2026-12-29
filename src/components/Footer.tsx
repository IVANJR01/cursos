import { Link } from 'react-router-dom'
import { Instagram, Mail, MapPin } from 'lucide-react'
import { useSiteSettings } from '../settings/SiteSettingsContext'
import { Logo } from './Header'

export function Footer({ onOpenPrivacy, onOpenCookies }: { onOpenPrivacy: () => void; onOpenCookies: () => void }) {
  const { settings, institutionReady } = useSiteSettings()
  return (
    <footer className="bg-navy pb-28 pt-14 text-white/80 sm:pb-14">
      <div className="container-x grid gap-10 md:grid-cols-3">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm">Orientação para quem quer concluir o Ensino Fundamental e o Ensino Médio.</p>
        </div>
        {(settings.contact_email || settings.city_uf || settings.instagram_url) && (
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-white">Contato</h2>
          <ul className="mt-4 space-y-3 text-sm">
            {settings.contact_email && <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-sun" /> {settings.contact_email}</li>}
            {settings.city_uf && <li className="flex items-center gap-2"><MapPin className="h-4 w-4 text-sun" /> {settings.city_uf}</li>}
            {settings.instagram_url && (
              <li>
                <a href={settings.instagram_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:text-white">
                  <Instagram className="h-4 w-4 text-sun" /> Instagram
                </a>
              </li>
            )}
          </ul>
        </div>
        )}
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-white">Links</h2>
          <ul className="mt-4 space-y-3 text-sm">
            <li><Link to="/cursos" className="hover:text-white">Cursos</Link></li>
            <li><Link to="/aluno" className="hover:text-white">Área do aluno</Link></li>
            <li><Link to="/equipe" className="hover:text-white">Acesso da equipe</Link></li>
            <li><a href="/#como-funciona" className="hover:text-white">Como funciona</a></li>
            {institutionReady && <li><a href="/#credenciamento" className="hover:text-white">Credenciamento</a></li>}
            <li><a href="/#faq" className="hover:text-white">Perguntas frequentes</a></li>
            <li><Link to="/termos" className="hover:text-white">Termos</Link></li>
            <li><Link to="/privacidade" className="hover:text-white">Privacidade</Link></li>
            <li><button type="button" onClick={onOpenPrivacy} className="hover:text-white">Política de Privacidade</button></li>
            <li><button type="button" onClick={onOpenCookies} className="hover:text-white">Preferências de cookies</button></li>
          </ul>
        </div>
      </div>
      <div className="container-x mt-12 border-t border-white/10 pt-6 text-xs text-white/45">
        © {new Date().getFullYear()} {settings.brand_name}.{' '}
        {institutionReady
          ? `Certificação: ${settings.certifying_institution_name}, CNPJ ${settings.cnpj}. ${settings.authorization_act}.`
          : 'Este site presta orientação e encaminhamento. Não emite certificados.'}
      </div>
    </footer>
  )
}
