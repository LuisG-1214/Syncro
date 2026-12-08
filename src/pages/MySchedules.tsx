import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { formatDateTime } from '../lib/format'
import { Empty, ErrorBox, PageHeader, Segmented, StatusBadge } from '../components/ui'
import { ClockIcon, PinIcon } from '../components/icons'
import { Loading } from '../components/Guards'
import InstallBanner from '../components/InstallBanner'

const QUERY = `id, status,
  events!inner(id, title, description, location, starts_at, ends_at),
  responsibilities!inner(user_id, roles(name))`

type Row = {
  id: string
  status: string
  events: { id: string; title: string; description: string | null; location: string | null; starts_at: string; ends_at: string | null }
  responsibilities: { user_id: string; roles: { name: string } | null }
}

type TeamMember = { event_id: string; status: string; responsibilities: { users: { name: string } | null; roles: { name: string } | null } | null }

export default function MySchedules() {
  const { session } = useAuth()
  const userId = session!.user.id
  const [showPast, setShowPast] = useState(false)
  const [rows, setRows] = useState<Row[] | null>(null)
  const [team, setTeam] = useState<Record<string, TeamMember[]>>({})
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setError(null)
    const now = new Date().toISOString()
    let q = supabase.from('event_musicians').select(QUERY).eq('responsibilities.user_id', userId)
    q = showPast ? q.lt('events.starts_at', now) : q.gte('events.starts_at', now)
    const { data, error } = await q
    if (error) return setError(error.message)
    const list = ((data ?? []) as unknown as Row[]).sort((a, b) =>
      showPast ? b.events.starts_at.localeCompare(a.events.starts_at) : a.events.starts_at.localeCompare(b.events.starts_at),
    )
    setRows(list)

    const eventIds = [...new Set(list.map((r) => r.events.id))]
    if (eventIds.length) {
      const { data: t } = await supabase
        .from('event_musicians')
        .select('event_id, status, responsibilities(users(name), roles(name))')
        .in('event_id', eventIds)
      const byEvent: Record<string, TeamMember[]> = {}
      for (const m of (t ?? []) as unknown as TeamMember[]) (byEvent[m.event_id] ??= []).push(m)
      setTeam(byEvent)
    } else {
      setTeam({})
    }
  }, [userId, showPast])

  useEffect(() => {
    load()
  }, [load])

  async function setStatus(id: string, status: 'confirmed' | 'declined') {
    setBusyId(id)
    const { error } = await supabase.from('event_musicians').update({ status }).eq('id', id)
    setBusyId(null)
    if (error) return setError(error.message)
    load()
  }

  return (
    <div>
      <InstallBanner />
      <PageHeader
        title="Minhas escalas"
        subtitle="Confirme ou recuse os eventos em que você foi escalado."
      />
      <Segmented
        value={showPast ? 'past' : 'next'}
        onChange={(v) => setShowPast(v === 'past')}
        options={[{ value: 'next', label: 'Próximas' }, { value: 'past', label: 'Anteriores' }]}
      />
      <ErrorBox message={error} />
      {rows === null ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Empty>{showPast ? 'Nenhuma escala anterior.' : 'Você não está escalado em nenhum evento futuro.'}</Empty>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.id} className="card">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold leading-snug">{r.events.title}</h2>
                <StatusBadge status={r.status} />
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-600">
                <ClockIcon width={16} height={16} className="shrink-0" /> {formatDateTime(r.events.starts_at)}
              </p>
              {r.events.location && (
                <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                  <PinIcon width={16} height={16} className="shrink-0" /> {r.events.location}
                </p>
              )}
              <p className="mt-2 inline-block rounded-full bg-indigo-50 px-3 py-1 text-sm font-medium text-indigo-700">
                {r.responsibilities.roles?.name ?? '—'}
              </p>
              {r.events.description && <p className="mt-2 text-sm text-slate-700">{r.events.description}</p>}
              {!showPast && (
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button className="btn btn-secondary" disabled={busyId === r.id || r.status === 'declined'} onClick={() => setStatus(r.id, 'declined')}>Recusar</button>
                  <button className="btn btn-primary" disabled={busyId === r.id || r.status === 'confirmed'} onClick={() => setStatus(r.id, 'confirmed')}>Confirmar</button>
                </div>
              )}
              {team[r.events.id] && team[r.events.id].length > 1 && (
                <details className="mt-3 border-t border-slate-100 pt-3 text-sm">
                  <summary className="cursor-pointer py-1 text-slate-600">Equipe do evento ({team[r.events.id].length})</summary>
                  <ul className="mt-2 space-y-1">
                    {team[r.events.id].map((m, i) => (
                      <li key={i} className="flex items-center gap-2 py-0.5">
                        <span className="min-w-0 flex-1 truncate">{m.responsibilities?.users?.name} <span className="text-slate-500">· {m.responsibilities?.roles?.name}</span></span>
                        <StatusBadge status={m.status} />
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
