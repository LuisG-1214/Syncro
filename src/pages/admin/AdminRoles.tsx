import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'
import { Empty, ErrorBox, PageHeader } from '../../components/ui'
import { Loading } from '../../components/Guards'

type RoleRow = { id: string; name: string; responsibilities: { count: number }[] }

export default function AdminRoles() {
  const [roles, setRoles] = useState<RoleRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [editId, setEditId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('roles').select('id, name, responsibilities(count)').order('name')
    if (error) return setError(error.message)
    setRoles(data as unknown as RoleRow[])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const friendly = (msg: string, code?: string) => (code === '23505' ? 'Já existe uma função com esse nome.' : msg)

  async function create(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const { error } = await supabase.from('roles').insert({ name: name.trim() })
    if (error) return setError(friendly(error.message, error.code))
    setName('')
    load()
  }

  async function rename(id: string) {
    setError(null)
    const { error } = await supabase.from('roles').update({ name: editName.trim() }).eq('id', id)
    if (error) return setError(friendly(error.message, error.code))
    setEditId(null)
    load()
  }

  async function remove(role: RoleRow) {
    setError(null)
    const { error } = await supabase.from('roles').delete().eq('id', role.id)
    if (error?.code === '23503') return setError(`Não dá para excluir "${role.name}": ainda há pessoas com essa função. Remova-a delas em Equipe antes.`)
    if (error) return setError(error.message)
    load()
  }

  return (
    <div>
      <PageHeader title="Funções" subtitle="Instrumentos e papéis (Violão, Bateria, Vocal, Som…)." />
      <ErrorBox message={error} />
      <form onSubmit={create} className="card mb-6 flex gap-2">
        <input className="input min-w-0 flex-1" required maxLength={50} placeholder="Nova função" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn btn-primary">Adicionar</button>
      </form>
      {roles === null ? (
        <Loading />
      ) : roles.length === 0 ? (
        <Empty>Nenhuma função cadastrada.</Empty>
      ) : (
        <ul className="space-y-2">
          {roles.map((r) => (
            <li key={r.id} className="card flex flex-wrap items-center justify-between gap-3">
              {editId === r.id ? (
                <input className="input w-full" maxLength={50} value={editName} onChange={(e) => setEditName(e.target.value)} autoFocus />
              ) : (
                <div>
                  <p className="font-medium">{r.name}</p>
                  <p className="text-sm text-slate-600">{r.responsibilities[0]?.count ?? 0} pessoa(s)</p>
                </div>
              )}
              <div className="ml-auto flex gap-2">
                {editId === r.id ? (
                  <>
                    <button className="btn btn-primary btn-sm" onClick={() => rename(r.id)}>Salvar</button>
                    <button className="btn btn-secondary btn-sm" onClick={() => setEditId(null)}>Cancelar</button>
                  </>
                ) : (
                  <>
                    <button className="btn btn-secondary btn-sm" onClick={() => { setEditId(r.id); setEditName(r.name) }}>Renomear</button>
                    <button className="btn btn-secondary btn-sm" onClick={() => remove(r)}>Excluir</button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
