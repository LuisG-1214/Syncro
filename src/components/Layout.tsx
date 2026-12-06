import { NavLink, Outlet } from 'react-router'
import { useAuth } from '../lib/auth'

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-2 text-sm font-medium ${isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`

export default function Layout() {
  const { profile, signOut } = useAuth()
  const isAdmin = profile?.is_admin && profile.is_active

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-2 px-4 py-3">
          <span className="mr-4 text-lg font-bold text-indigo-700">Syncro</span>
          <nav className="flex flex-1 flex-wrap gap-1">
            <NavLink to="/" end className={linkClass}>Minhas escalas</NavLink>
            <NavLink to="/indisponibilidades" className={linkClass}>Indisponibilidades</NavLink>
            {isAdmin && (
              <>
                <NavLink to="/admin/eventos" className={linkClass}>Eventos</NavLink>
                <NavLink to="/admin/equipe" className={linkClass}>Equipe</NavLink>
                <NavLink to="/admin/funcoes" className={linkClass}>Funções</NavLink>
              </>
            )}
          </nav>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-slate-600">{profile?.name}</span>
            <button className="btn btn-secondary" onClick={signOut}>Sair</button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  )
}
