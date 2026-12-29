import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './auth/AuthContext'
import { RequireStaff, RequireStudent } from './auth/guards'
import { CourseDetail } from './pages/CourseDetail'
import { Courses } from './pages/Courses'
import { Enroll } from './pages/Enroll'
import { Journey } from './pages/Journey'
import { Landing } from './pages/Landing'
import { Privacy, Terms } from './pages/Legal'
import { NotFound } from './pages/NotFound'
import { ResetPassword } from './pages/ResetPassword'
import { SignIn } from './pages/SignIn'

const AdminArea = lazy(() => import('./pages/AdminArea').then((module) => ({ default: module.AdminArea })))
const StudentArea = lazy(() => import('./pages/StudentArea').then((module) => ({ default: module.StudentArea })))

function AreaFallback() {
  return <p className="p-10 text-center text-navy/60">Carregando…</p>
}

export default function App() {
  const { recovery } = useAuth()
  const { pathname } = useLocation()

  // Se o e-mail abrir o site em outra página, o aluno ainda precisa criar a senha nova.
  if (recovery === 'valid' && pathname !== '/recuperar-senha') return <Navigate to="/recuperar-senha" replace />

  return (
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
        <Route path="/aluno/*" element={<Suspense fallback={<AreaFallback />}><StudentArea /></Suspense>} />
      </Route>
      <Route element={<RequireStaff />}>
        <Route path="/admin/*" element={<Suspense fallback={<AreaFallback />}><AdminArea /></Suspense>} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
