import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { supabase } from '../../lib/supabase'
import type { Tables } from '../../lib/database.types'
import { formatDate, formatDateTime, isoToLocalDate, localInputToIso } from '../../lib/format'
import { Empty, ErrorBox, PageHeader, Sheet, StatusBadge } from '../../components/ui'
import { ChevronLeftIcon } from '../../components/icons'
import Setlist from '../../components/Setlist'
import { Loading } from '../../components/Guards'

type Assigned = {
  id: string
  status: string
  responsibility_id: string
  responsibilities: { id: string; user_id: string; users: { name: string } | null; roles: { name: string } | null } | null
}

type Resp = {
  id: string
  user_id: string
  users: { name: string; is_active: boolean } | null
  roles: { id: string; name: string } | null
}

// Converte ISO para o valor de <input type="datetime-local">.
const toLocalInput = (iso: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

export default function AdminEventDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [event, setEvent] = useState<Tables<'events'> | null>(null)
  const [assigned, setAssigned] = useState<Assigned[]>([])
  const [resps, setResps] = useState<Resp[]>([])
  const [unavailable, setUnavailable] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState('')
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({ title: '', starts_at: '', ends_at: '', location: '', description: '' })

  const load = useCallback(async () => {
    setError(null)
    const { data: ev, error: e1 } = await supabase.from('events').select('*').eq('id', id!).maybeSingle()
    if (e1) return setError(e1.message)
    if (!ev) return setError('Evento não encontrado.')
    setEvent(ev)
    setForm({
      title: ev.title,
      starts_at: toLocalInput(ev.starts_at),
      ends_at: toLocalInput(ev.ends_at),
      location: ev.location ?? '',
      description: ev.description ?? '',
    })

    const [a, r] = await Promise.all([
      supabase
        .from('event_musicians')
        .select('id, status, responsibility_id, responsibilities(id, user_id, users(name), roles(name))')
        .eq('event_id', id!),
      supabase.from('responsibilities').select('id, user_id, users(name, is_active), roles(id, name)'),
    ])
    if (a.error) return setError(a.error.message)
    if (r.error) return setError(r.error.message)
    setAssigned(a.data as unknown as Assigned[])
    setResps(r.data as unknown as Resp[])

    // Quem está indisponível em algum dia do evento
    const first = isoToLocalDate(ev.starts_at)
    const last = ev.ends_at ? isoToLocalDate(ev.ends_at) : first
    const { data: un } = await supabase
      .from('unavailabilities')
      .select('user_id, start_date, end_date, reason')
      .lte('start_date', last)
      .gte('end_date', first)
    const map: Record<string, string> = {}
    for (const u of un ?? []) {
      const period = u.start_date === u.end_date ? formatDate(u.start_date) : `${formatDate(u.start_date)} a ${formatDate(u.end_date)}`
      map[u.user_id] = u.reason ? `${period} (${u.reason})` : period
    }
    setUnavailable(map)
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  const assignedIds = useMemo(() => new Set(assigned.map((a) => a.responsibility_id)), [assigned])

  // Agrupa as opções por função para o <select>
  const options = useMemo(() => {
    const groups: Record<string, Resp[]> = {}
    for (const r of resps) {
      if (!r.users?.is_active || assignedIds.has(r.id)) continue
      ;(groups[r.roles?.name ?? '—'] ??= []).push(r)
    }
    for (const g of Object.values(groups)) g.sort((x, y) => (x.users?.name ?? '').localeCompare(y.users?.name ?? ''))
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b))
  }, [resps, assignedIds])

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!selected) return
    const { error } = await supabase.from('event_musicians').insert({ event_id: id!, responsibility_id: selected })
    if (error) return setError(error.message)
    setSelected('')
    load()
  }

  async function removeAssigned(emId: string) {
    const { error } = await supabase.from('event_musicians').delete().eq('id', emId)
    if (error) return setError(error.message)
    load()
  }

  async function resetStatus(emId: string) {
    const { error } = await supabase.from('event_musicians').update({ status: 'pending' }).eq('id', emId)
    if (error) return setError(error.message)
    load()
  }

  async function saveEvent(e: FormEvent) {
    e.preventDefault()
    if (form.ends_at && form.ends_at < form.starts_at) return setError('O término não pode ser antes do início.')
    const { error } = await supabase
      .from('events')
      .update({
        title: form.title.trim(),
        starts_at: localInputToIso(form.starts_at),
        ends_at: form.ends_at ? localInputToIso(form.ends_at) : null,
        location: form.location.trim() || null,
        description: form.description.trim() || null,
      })
      .eq('id', id!)
    if (error) return setError(error.message)
    setEditing(false)
    load()
  }

  async function deleteEvent() {
    if (!window.confirm('Excluir este evento e toda a escala dele?')) return
    const { error } = await supabase.from('events').delete().eq('id', id!)
    if (error) return setError(error.message)
    navigate('/admin/eventos')
  }

  if (!event) return error ? <ErrorBox message={error} /> : <Loading />

  const selectedResp = resps.find((r) => r.id === selected)
  const selectedWarning = selectedResp && unavailable[selectedResp.user_id]
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value })

  return (
    <div>
      <Link to="/admin/eventos" className="-ml-1 mb-2 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-indigo-700">
        <ChevronLeftIcon width={18} height={18} /> Eventos
      </Link>
      <PageHeader
        title={event.title}
        subtitle={`${formatDateTime(event.starts_at)}${event.location ? ` · ${event.location}` : ''}`}
        actions={<button className="btn btn-secondary btn-sm" onClick={() => setEditing(true)}>Editar</button>}
      />
      <ErrorBox message={error} />

      <Sheet open={editing} onClose={() => setEditing(false)} title="Editar evento">
        <form onSubmit={saveEvent} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label">Título</label>
            <input className="input" required maxLength={150} value={form.title} onChange={set('title')} />
          </div>
          <div>
            <label className="label">Início</label>
            <input type="datetime-local" className="input" required value={form.starts_at} onChange={set('starts_at')} />
          </div>
          <div>
            <label className="label">Término</label>
            <input type="datetime-local" className="input" min={form.starts_at} value={form.ends_at} onChange={set('ends_at')} />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Local</label>
            <input className="input" maxLength={255} value={form.location} onChange={set('location')} />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Descrição</label>
            <textarea className="input" rows={3} value={form.description} onChange={set('description')} />
          </div>
          <div className="grid gap-2 sm:col-span-2">
            <button className="btn btn-primary w-full">Salvar</button>
            <button type="button" className="btn w-full text-rose-700 hover:bg-rose-50" onClick={deleteEvent}>Excluir evento</button>
          </div>
        </form>
      </Sheet>

      {event.description && <p className="mb-6 text-sm text-slate-700">{event.description}</p>}

      <div className="mb-8">
        <Setlist eventId={event.id} canEdit />
      </div>

      <h2 className="mb-3 text-lg font-semibold">Escala</h2>
      <form onSubmit={add} className="card mb-4">
        <label className="label" htmlFor="resp">Escalar músico</label>
        <div className="grid gap-2">
          <select id="resp" className="input" value={selected} onChange={(e) => setSelected(e.target.value)}>
            <option value="">Escolha a pessoa e a função…</option>
            {options.map(([role, list]) => (
              <optgroup key={role} label={role}>
                {list.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.users?.name}
                    {unavailable[r.user_id] ? ' ⚠ indisponível' : ''}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <button className="btn btn-primary w-full" disabled={!selected}>Adicionar à escala</button>
        </div>
        {selectedWarning && (
          <p className="mt-2 text-sm text-amber-700">Atenção: {selectedResp?.users?.name} marcou indisponibilidade em {selectedWarning}.</p>
        )}
        {resps.length === 0 && (
          <p className="mt-2 text-sm text-slate-500">
            Ninguém tem função ainda. Cadastre em <Link to="/admin/funcoes" className="text-indigo-700 underline">Funções</Link> e atribua em <Link to="/admin/equipe" className="text-indigo-700 underline">Equipe</Link>.
          </p>
        )}
      </form>

      {assigned.length === 0 ? (
        <Empty>Ninguém escalado ainda.</Empty>
      ) : (
        <ul className="space-y-2">
          {[...assigned]
            .sort((a, b) => (a.responsibilities?.roles?.name ?? '').localeCompare(b.responsibilities?.roles?.name ?? ''))
            .map((a) => (
              <li key={a.id} className="card">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{a.responsibilities?.users?.name}</span>
                    <StatusBadge status={a.status} />
                  </div>
                  <p className="text-sm text-slate-600">{a.responsibilities?.roles?.name}</p>
                  {a.responsibilities && unavailable[a.responsibilities.user_id] && (
                    <p className="text-sm text-amber-700">⚠ Indisponível: {unavailable[a.responsibilities.user_id]}</p>
                  )}
                </div>
                <div className="mt-3 flex justify-end gap-2">
                  {a.status !== 'pending' && (
                    <button className="btn btn-secondary btn-sm" onClick={() => resetStatus(a.id)}>Voltar para pendente</button>
                  )}
                  <button className="btn btn-secondary btn-sm" onClick={() => removeAssigned(a.id)}>Remover</button>
                </div>
              </li>
            ))}
        </ul>
      )}
    </div>
  )
}
