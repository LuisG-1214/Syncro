import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import type { Tables } from '../lib/database.types'
import { formatDate, todayLocal } from '../lib/format'
import { Empty, ErrorBox, PageHeader } from '../components/ui'
import { Loading } from '../components/Guards'

export default function Unavailabilities() {
  const { session } = useAuth()
  const userId = session!.user.id
  const [rows, setRows] = useState<Tables<'unavailabilities'>[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('unavailabilities')
      .select('*')
      .eq('user_id', userId)
      .gte('end_date', todayLocal())
      .order('start_date')
    if (error) return setError(error.message)
    setRows(data)
  }, [userId])

  useEffect(() => {
    load()
  }, [load])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const endDate = end || start
    if (endDate < start) return setError('A data final não pode ser antes da inicial.')
    setBusy(true)
    const { error } = await supabase
      .from('unavailabilities')
      .insert({ user_id: userId, start_date: start, end_date: endDate, reason: reason.trim() || null })
    setBusy(false)
    if (error) return setError(error.message)
    setStart('')
    setEnd('')
    setReason('')
    load()
  }

  async function remove(id: string) {
    const { error } = await supabase.from('unavailabilities').delete().eq('id', id)
    if (error) return setError(error.message)
    load()
  }

  return (
    <div>
      <PageHeader title="Indisponibilidades" subtitle="Avise os dias em que você não pode tocar. O admin vê isso ao montar a escala." />
      <ErrorBox message={error} />
      <form onSubmit={onSubmit} className="card mb-6 grid gap-4 sm:grid-cols-[1fr_1fr_2fr_auto] sm:items-end">
        <div>
          <label className="label" htmlFor="start">De</label>
          <input id="start" type="date" className="input" required min={todayLocal()} value={start} onChange={(e) => setStart(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="end">Até</label>
          <input id="end" type="date" className="input" min={start || todayLocal()} value={end} onChange={(e) => setEnd(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="reason">Motivo (opcional)</label>
          <input id="reason" className="input" maxLength={255} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <button className="btn btn-primary" disabled={busy}>Adicionar</button>
      </form>
      {rows === null ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Empty>Nenhuma indisponibilidade futura cadastrada.</Empty>
      ) : (
        <ul className="space-y-2">
          {rows.map((u) => (
            <li key={u.id} className="card flex items-center justify-between gap-3">
              <div>
                <p className="font-medium">
                  {u.start_date === u.end_date ? formatDate(u.start_date) : `${formatDate(u.start_date)} a ${formatDate(u.end_date)}`}
                </p>
                {u.reason && <p className="text-sm text-slate-600">{u.reason}</p>}
              </div>
              <button className="btn btn-secondary" onClick={() => remove(u.id)}>Remover</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
