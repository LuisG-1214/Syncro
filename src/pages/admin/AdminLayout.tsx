import { NavLink, Outlet } from 'react-router'

const tabs = [
  { to: '/admin/eventos', label: 'Eventos' },
  { to: '/admin/equipe', label: 'Equipe' },
  { to: '/admin/funcoes', label: 'Funções' },
]

export default function AdminLayout() {
  return (
    <div>
      <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl bg-slate-200/70 p-1">
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.to !== '/admin/eventos'}
            className={({ isActive }) =>
              `rounded-lg py-2 text-center text-sm font-medium ${isActive ? 'bg-surface text-indigo-700 shadow-sm' : 'text-slate-600'}`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </div>
      <Outlet />
    </div>
  )
}
