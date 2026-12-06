import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../lib/auth'

export function Loading() {
  return <div className="p-8 text-center text-sm text-slate-500">Carregando…</div>
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Loading />
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <>{children}</>
}

// O banco já bloqueia escrita de não-admins (RLS); isto só esconde as telas.
export function RequireAdmin() {
  const { profile, loading } = useAuth()
  if (loading || !profile) return <Loading />
  if (!profile.is_admin || !profile.is_active) return <Navigate to="/" replace />
  return <Outlet />
}
