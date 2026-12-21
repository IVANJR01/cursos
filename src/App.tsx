import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireStaff, RequireStudent } from './auth/guards'
import { AdminArea } from './pages/AdminArea'
import { CourseDetail } from './pages/CourseDetail'
import { Courses } from './pages/Courses'
import { Enroll } from './pages/Enroll'
import { Landing } from './pages/Landing'
import { Privacy, Terms } from './pages/Legal'
import { ResetPassword } from './pages/ResetPassword'
import { SignIn } from './pages/SignIn'
import { StudentArea } from './pages/StudentArea'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/cursos" element={<Courses />} />
      <Route path="/cursos/:slug" element={<CourseDetail />} />
      <Route path="/matricula/:slug" element={<Enroll />} />
      <Route path="/entrar" element={<SignIn />} />
      <Route path="/recuperar-senha" element={<ResetPassword />} />
      <Route path="/termos" element={<Terms />} />
      <Route path="/privacidade" element={<Privacy />} />
      <Route element={<RequireStudent />}>
        <Route path="/aluno/*" element={<StudentArea />} />
      </Route>
      <Route element={<RequireStaff />}>
        <Route path="/admin/*" element={<AdminArea />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
