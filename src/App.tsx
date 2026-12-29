import { lazy, Suspense, useEffect } from 'react'
import { LogoLoading } from './components/LogoLoading'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './auth/AuthContext'
import { RequireStaff, RequireStudent } from './auth/guards'
import { Landing } from './pages/Landing'
import { NotFound } from './pages/NotFound'

// A página inicial vem pronta; as outras só são baixadas quando a pessoa abre.
const CourseDetail = lazy(() => import('./pages/CourseDetail').then((module) => ({ default: module.CourseDetail })))
const Courses = lazy(() => import('./pages/Courses').then((module) => ({ default: module.Courses })))
const Enroll = lazy(() => import('./pages/Enroll').then((module) => ({ default: module.Enroll })))
const loadJourney = () => import('./pages/Journey').then((module) => ({ default: module.Journey }))
const Journey = lazy(loadJourney)
const ResetPassword = lazy(() => import('./pages/ResetPassword').then((module) => ({ default: module.ResetPassword })))
const SignIn = lazy(() => import('./pages/SignIn').then((module) => ({ default: module.SignIn })))
const Privacy = lazy(() => import('./pages/Legal').then((module) => ({ default: module.Privacy })))
const Terms = lazy(() => import('./pages/Legal').then((module) => ({ default: module.Terms })))
const AdminArea = lazy(() => import('./pages/AdminArea').then((module) => ({ default: module.AdminArea })))
const StudentArea = lazy(() => import('./pages/StudentArea').then((module) => ({ default: module.StudentArea })))

function AreaFallback() {
  return <LogoLoading />
}

export default function App() {
  const { recovery } = useAuth()
  const { pathname } = useLocation()

  // O botão principal leva a /comecar: deixa essa página baixada enquanto a pessoa lê a inicial.
  useEffect(() => {
    if (pathname !== '/') return
    const timer = window.setTimeout(() => { loadJourney().catch(() => undefined) }, 3000)
    return () => window.clearTimeout(timer)
  }, [pathname])

  // Se o e-mail abrir o site em outra página, o aluno ainda precisa criar a senha nova.
  if (recovery === 'valid' && pathname !== '/recuperar-senha') return <Navigate to="/recuperar-senha" replace />

  return (
    <Suspense fallback={<AreaFallback />}>
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/comecar" element={<Journey />} />
      <Route path="/cursos" element={<Courses />} />
      <Route path="/cursos/:slug" element={<CourseDetail />} />
      <Route path="/matricula/:slug" element={<Enroll />} />
      <Route path="/entrar" element={<SignIn key="aluno" area="aluno" />} />
      <Route path="/equipe" element={<SignIn key="equipe" area="equipe" />} />
      <Route path="/recuperar-senha" element={<ResetPassword />} />
      <Route path="/termos" element={<Terms />} />
      <Route path="/privacidade" element={<Privacy />} />
      <Route element={<RequireStudent />}>
        <Route path="/aluno/*" element={<StudentArea />} />
      </Route>
      <Route element={<RequireStaff />}>
        <Route path="/admin/*" element={<AdminArea />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
    </Suspense>
  )
}
