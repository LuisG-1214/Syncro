import { Navigate, Route, Routes } from 'react-router'
import { RequireAuth, RequireAdmin } from './components/Guards'
import Layout from './components/Layout'
import Login from './pages/Login'
import MySchedules from './pages/MySchedules'
import Unavailabilities from './pages/Unavailabilities'
import AdminEvents from './pages/admin/AdminEvents'
import AdminEventDetail from './pages/admin/AdminEventDetail'
import AdminTeam from './pages/admin/AdminTeam'
import AdminRoles from './pages/admin/AdminRoles'
import AdminLayout from './pages/admin/AdminLayout'
import Account from './pages/Account'
import EventPage from './pages/EventPage'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RequireAuth><Layout /></RequireAuth>}>
        <Route index element={<MySchedules />} />
        <Route path="indisponibilidades" element={<Unavailabilities />} />
        <Route path="conta" element={<Account />} />
        <Route path="eventos/:id" element={<EventPage />} />
        <Route path="admin" element={<RequireAdmin />}>
          <Route element={<AdminLayout />}>
            <Route index element={<Navigate to="eventos" replace />} />
            <Route path="eventos" element={<AdminEvents />} />
            <Route path="equipe" element={<AdminTeam />} />
            <Route path="funcoes" element={<AdminRoles />} />
          </Route>
          <Route path="eventos/:id" element={<AdminEventDetail />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
