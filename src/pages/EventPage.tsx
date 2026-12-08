import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { supabase } from '../lib/supabase'
import type { Tables } from '../lib/database.types'
import { formatDateTime } from '../lib/format'
import { ErrorBox, PageHeader, StatusBadge } from '../components/ui'
import { Loading } from '../components/Guards'
import { ChevronLeftIcon } from '../components/icons'
import Setlist from '../components/Setlist'

type Member = { id: string; status: string; responsibilities: { users: { name: string } | null; roles: { name: string } | null } | null }

// Visão do músico: dados do evento, equipe escalada e repertório.
export default function EventPage() {
  const { id } = useParams<{ id: string }>()
  const [event, setEvent] = useState<Tables<'events'> | null>(null)
  const [team, setTeam] = useState<Member[]>([])
  const [canEdit, setCanEdit] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    ;(async () => {
      const [ev, tm, perm] = await Promise.all([
        supabase.from('events').select('*').eq('id', id!).maybeSingle(),
        supabase.from('event_musicians').select('id, status, responsibilities(users(name), roles(name))').eq('event_id', id!),
        supabase.rpc('can_manage_setlist', { p_event_id: id! }),
      ])
      if (ev.error) return setError(ev.error.message)
      if (!ev.data) return setError('Evento não encontrado.')
      setEvent(ev.data)
      setTeam((tm.data ?? []) as unknown as Member[])
      setCanEdit(perm.data === true)
    })()
  }, [id])

  if (!event) return error ? <ErrorBox message={error} /> : <Loading />

  return (
    <div className="space-y-6">
      <div>
        <Link to="/" className="-ml-1 mb-2 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-indigo-700">
          <ChevronLeftIcon width={18} height={18} /> Minhas escalas
        </Link>
        <PageHeader title={event.title} subtitle={`${formatDateTime(event.starts_at)}${event.location ? ` · ${event.location}` : ''}`} />
        {event.description && <p className="-mt-2 text-sm text-slate-700">{event.description}</p>}
      </div>

      <Setlist eventId={event.id} canEdit={canEdit} />

      <section>
        <h2 className="mb-3 text-lg font-semibold">Equipe</h2>
        <ul className="card divide-y divide-slate-100 py-1">
          {team.map((m) => (
            <li key={m.id} className="flex items-center gap-2 py-2">
              <span className="min-w-0 flex-1 truncate">
                {m.responsibilities?.users?.name} <span className="text-slate-500">· {m.responsibilities?.roles?.name}</span>
              </span>
              <StatusBadge status={m.status} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
