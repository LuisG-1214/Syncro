import type { ComponentType, SVGProps } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { useAuth } from '../lib/auth'
import { BlockIcon, CalendarIcon, MoonIcon, ShieldIcon, SunIcon, UserIcon } from './icons'
import { useTheme } from '../lib/theme'

type Tab = { to: string; label: string; icon: ComponentType<SVGProps<SVGSVGElement>>; end?: boolean }

export default function Layout() {
  const { profile } = useAuth()
  const { resolved, setPref } = useTheme()
  const isAdmin = profile?.is_admin && profile.is_active

  const tabs: Tab[] = [
    { to: '/', label: 'Escalas', icon: CalendarIcon, end: true },
    { to: '/indisponibilidades', label: 'Indisponível', icon: BlockIcon },
    ...(isAdmin ? [{ to: '/admin', label: 'Admin', icon: ShieldIcon }] : []),
    { to: '/conta', label: 'Conta', icon: UserIcon },
  ]

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="pt-safe sticky top-0 z-20 border-b border-slate-200 bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2">
            <img src="/icon.svg" alt="" className="h-8 w-8" />
            <span className="text-lg font-bold text-indigo-700">Syncro</span>
          </Link>
          <div className="flex items-center gap-1">
          <button
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
            aria-label={resolved === 'dark' ? 'Usar modo claro' : 'Usar modo escuro'}
            onClick={() => setPref(resolved === 'dark' ? 'light' : 'dark')}
          >
            {resolved === 'dark' ? <SunIcon width={20} height={20} /> : <MoonIcon width={20} height={20} />}
          </button>
          <Link
            to="/conta"
            aria-label="Minha conta"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700"
          >
            {profile?.name?.[0]?.toUpperCase() ?? '?'}
          </Link>
          </div>
        </div>
      </header>

      {/* pb-28 deixa espaço para a barra de navegação inferior */}
      <main className="mx-auto w-full max-w-xl flex-1 px-4 pt-4 pb-28">
        <Outlet />
      </main>

      <nav className="pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-surface/95 backdrop-blur">
        <ul className="mx-auto flex max-w-xl">
          {tabs.map(({ to, label, icon: Icon, end }) => (
            <li key={to} className="flex-1">
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                    isActive ? 'text-indigo-700' : 'text-slate-500'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span className={`flex h-8 w-14 items-center justify-center rounded-full transition ${isActive ? 'bg-indigo-100' : ''}`}>
                      <Icon width={22} height={22} />
                    </span>
                    {label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
