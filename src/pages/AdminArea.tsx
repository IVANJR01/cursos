import { Navigate, Route, Routes } from 'react-router-dom'
import { AdminAudit } from './admin/AdminAudit'
import { AdminCourses } from './admin/AdminCourses'
import { AdminDashboard } from './admin/AdminDashboard'
import { AdminDocuments } from './admin/AdminDocuments'
import { AdminEnrollments } from './admin/AdminEnrollments'
import { AdminFinance } from './admin/AdminFinance'
import { AdminGuide } from './admin/AdminGuide'
import { AdminLeads } from './admin/AdminLeads'
import { AdminPayments } from './admin/AdminPayments'
import { AdminSettings } from './admin/AdminSettings'
import { AdminSimulator } from './admin/AdminSimulator'
import { AdminTeam } from './admin/AdminTeam'
import { AdminTestimonials } from './admin/AdminTestimonials'

export function AdminArea() {
  return (
    <Routes>
      <Route index element={<AdminDashboard />} />
      <Route path="guia" element={<AdminGuide />} />
      <Route path="simulador" element={<AdminSimulator />} />
      <Route path="leads" element={<AdminLeads />} />
      <Route path="matriculas" element={<AdminEnrollments />} />
      <Route path="financeiro" element={<AdminFinance />} />
      <Route path="pagamentos" element={<AdminPayments />} />
      <Route path="documentos" element={<AdminDocuments />} />
      <Route path="cursos" element={<AdminCourses />} />
      <Route path="depoimentos" element={<AdminTestimonials />} />
      <Route path="configuracoes" element={<AdminSettings />} />
      <Route path="equipe" element={<AdminTeam />} />
      <Route path="auditoria" element={<AdminAudit />} />
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  )
}
