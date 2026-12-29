import logo from '../assets/logo-3m-cursos.webp'

export function LogoLoading() {
  return (
    <div role="status" className="grid min-h-[60vh] place-items-center">
      <img src={logo} alt="Carregando" width={141} height={160} className="h-28 w-auto motion-safe:animate-pulse" />
    </div>
  )
}
