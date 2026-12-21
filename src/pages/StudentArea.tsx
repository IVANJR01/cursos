import { Navigate, Route, Routes } from 'react-router-dom'
import { StudentCertificate } from './student/StudentCertificate'
import { StudentCourse } from './student/StudentCourse'
import { StudentDocuments } from './student/StudentDocuments'
import { StudentExam } from './student/StudentExam'
import { StudentFinance } from './student/StudentFinance'
import { StudentHome } from './student/StudentHome'
import { StudentQuizzes } from './student/StudentQuizzes'
import { StudentSupport } from './student/StudentSupport'

export function StudentArea() {
  return (
    <Routes>
      <Route index element={<StudentHome />} />
      <Route path="cursos/:enrollmentId" element={<StudentCourse />} />
      <Route path="documentos" element={<StudentDocuments />} />
      <Route path="simulados" element={<StudentQuizzes />} />
      <Route path="prova" element={<StudentExam />} />
      <Route path="certificado" element={<StudentCertificate />} />
      <Route path="financeiro" element={<StudentFinance />} />
      <Route path="suporte" element={<StudentSupport />} />
      <Route path="*" element={<Navigate to="/aluno" replace />} />
    </Routes>
  )
}
