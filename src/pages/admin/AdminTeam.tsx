import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth'
import type { Tables } from '../../lib/database.types'
import { ErrorBox, PageHeader } from '../../components/ui'
import { Loading } from '../../components/Guards'
import { PlusIcon } from '../../components/icons'
import NewMemberSheet from './NewMemberSheet'

type Member = Tables<'users'> & { responsibilities: { id: string; role_id: string; roles: { name: string } | null }[] }

export default function AdminTeam() {
  const { session, refreshProfile } = useAuth()
  const [members, setMembers] = useState<Member[] | null>(null)
  const [roles, setRoles] = useState<Tables<'roles'>[]>([])
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState<Record<string, string>>({})
  const [creating, setCreating] = useState(false)

  const load = useCallback(async () => {
    const [u, r] = await Promise.all([
      supabase.from('users').select('*, responsibilities(id, role_id, roles(name))').order('name'),
      supabase.from('roles').select('*').order('name'),
    ])
    if (u.error) return setError(u.error.message)
    if (r.error) return setError(r.error.message)
    setMembers(u.data as unknown as Member[])
    setRoles(r.data)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function addRole(userId: string) {
    const roleId = adding[userId]
    if (!roleId) return
    const { error } = await supabase.from('responsibilities').insert({ user_id: userId, role_id: roleId })
    if (error) return setError(error.message)
    setAdding({ ...adding, [userId]: '' })
    load()
  }

  async function removeRole(respId: string) {
    if (!window.confirm('Remover esta função? A pessoa também sai das escalas em que estava com ela.')) return
    const { error } = await supabase.from('responsibilities').delete().eq('id', respId)
    if (error) return setError(error.message)
    load()
  }

  async function toggle(user: Member, field: 'is_admin' | 'is_active') {
    const { error } = await supabase.from('users').update(field === 'is_admin' ? { is_admin: !user.is_admin } : { is_active: !user.is_active }).eq('id', user.id)
    if (error) return setError(error.message)
    await load()
    if (user.id === session!.user.id) refreshProfile()
  }

  return (
    <div>
      <PageHeader
        title="Equipe"
        subtitle="Cadastre as pessoas e atribua o que cada uma toca."
        actions={<button className="btn btn-primary" onClick={() => setCreating(true)}><PlusIcon width={18} height={18} /> Novo</button>}
      />
      <NewMemberSheet open={creating} onClose={() => setCreating(false)} onCreated={load} roles={roles} />
      <ErrorBox message={error} />
      {roles.length === 0 && members && (
        <p className="mb-4 text-sm text-slate-600">
          Nenhuma função cadastrada. Comece em <Link to="/admin/funcoes" className="text-indigo-700 underline">Funções</Link>.
        </p>
      )}
      {members === null ? (
        <Loading />
      ) : (
        <ul className="space-y-3">
          {members.map((m) => {
            const isMe = m.id === session!.user.id
            const available = roles.filter((r) => !m.responsibilities.some((x) => x.role_id === r.id))
            return (
              <li key={m.id} className={`card ${m.is_active ? '' : 'opacity-60'}`}>
                <div>
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {m.name}
                      {m.is_admin && <span className="ml-2 rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-800">Admin</span>}
                      {!m.is_active && <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700">Inativo</span>}
                    </p>
                    <p className="truncate text-sm text-slate-600">{m.email}</p>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button className="btn btn-secondary btn-sm" disabled={isMe} title={isMe ? 'Você não pode tirar o seu próprio acesso' : ''} onClick={() => toggle(m, 'is_admin')}>
                      {m.is_admin ? 'Tirar admin' : 'Tornar admin'}
                    </button>
                    <button className="btn btn-secondary btn-sm" disabled={isMe} onClick={() => toggle(m, 'is_active')}>
                      {m.is_active ? 'Desativar' : 'Reativar'}
                    </button>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {m.responsibilities.map((r) => (
                    <span key={r.id} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-sm">
                      {r.roles?.name}
                      <button className="-mr-1 px-1 text-lg leading-none text-slate-500 hover:text-rose-600" aria-label={`Remover ${r.roles?.name}`} onClick={() => removeRole(r.id)}>×</button>
                    </span>
                  ))}
                  {available.length > 0 && (
                    <span className="flex w-full gap-2">
                      <select className="input flex-1" value={adding[m.id] ?? ''} onChange={(e) => setAdding({ ...adding, [m.id]: e.target.value })}>
                        <option value="">+ função</option>
                        {available.map((r) => (
                          <option key={r.id} value={r.id}>{r.name}</option>
                        ))}
                      </select>
                      <button className="btn btn-secondary" disabled={!adding[m.id]} onClick={() => addRole(m.id)}>Adicionar</button>
                    </span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
