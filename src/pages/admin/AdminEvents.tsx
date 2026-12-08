import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth'
import { formatDateTime, localInputToIso } from '../../lib/format'
import { Empty, ErrorBox, PageHeader, Segmented, Sheet } from '../../components/ui'
import { ChevronRightIcon, PlusIcon } from '../../components/icons'
import { Loading } from '../../components/Guards'

type EventRow = {
  id: string
  title: string
  location: string | null
  starts_at: string
  event_musicians: { status: string }[]
}

export default function AdminEvents() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const [showPast, setShowPast] = useState(false)
  const [rows, setRows] = useState<EventRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ title: '', starts_at: '', ends_at: '', location: '', description: '' })
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const now = new Date().toISOString()
    let q = supabase.from('events').select('id, title, location, starts_at, event_musicians(status)')
    q = showPast ? q.lt('starts_at', now).order('starts_at', { ascending: false }) : q.gte('starts_at', now).order('starts_at')
    const { data, error } = await q
    if (error) return setError(error.message)
    setRows(data as EventRow[])
  }, [showPast])

  useEffect(() => {
    load()
  }, [load])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (form.ends_at && form.ends_at < form.starts_at) return setError('O término não pode ser antes do início.')
    setBusy(true)
    const { data, error } = await supabase
      .from('events')
      .insert({
        title: form.title.trim(),
        starts_at: localInputToIso(form.starts_at),
        ends_at: form.ends_at ? localInputToIso(form.ends_at) : null,
        location: form.location.trim() || null,
        description: form.description.trim() || null,
        created_by: session!.user.id,
      })
      .select('id')
      .single()
    setBusy(false)
    if (error) return setError(error.message)
    navigate(`/admin/eventos/${data.id}`)
  }

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value })

  return (
    <div>
      <PageHeader
        title="Eventos"
        actions={<button className="btn btn-primary" onClick={() => setOpen(true)}><PlusIcon width={18} height={18} /> Novo</button>}
      />
      <ErrorBox message={error} />
      <Sheet open={open} onClose={() => setOpen(false)} title="Novo evento">
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="title">Título</label>
            <input id="title" className="input" required maxLength={150} value={form.title} onChange={set('title')} placeholder="Culto de domingo" />
          </div>
          <div>
            <label className="label" htmlFor="starts">Início</label>
            <input id="starts" type="datetime-local" className="input" required value={form.starts_at} onChange={set('starts_at')} />
          </div>
          <div>
            <label className="label" htmlFor="ends">Término (opcional)</label>
            <input id="ends" type="datetime-local" className="input" min={form.starts_at} value={form.ends_at} onChange={set('ends_at')} />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="location">Local (opcional)</label>
            <input id="location" className="input" maxLength={255} value={form.location} onChange={set('location')} />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="description">Descrição (opcional)</label>
            <textarea id="description" className="input" rows={3} value={form.description} onChange={set('description')} />
          </div>
          <div className="sm:col-span-2">
            <button className="btn btn-primary w-full" disabled={busy}>Criar e montar escala</button>
          </div>
        </form>
      </Sheet>
      <Segmented
        value={showPast ? 'past' : 'next'}
        onChange={(v) => setShowPast(v === 'past')}
        options={[{ value: 'next', label: 'Próximos' }, { value: 'past', label: 'Anteriores' }]}
      />
      {rows === null ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Empty>Nenhum evento {showPast ? 'anterior' : 'futuro'}.</Empty>
      ) : (
        <ul className="space-y-2">
          {rows.map((ev) => {
            const count = (s: string) => ev.event_musicians.filter((m) => m.status === s).length
            return (
              <li key={ev.id}>
                <Link to={`/admin/eventos/${ev.id}`} className="card flex items-center gap-3 active:bg-slate-50">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{ev.title}</p>
                    <p className="text-sm text-slate-600">
                      {formatDateTime(ev.starts_at)}
                      {ev.location && ` · ${ev.location}`}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
                      <span>{ev.event_musicians.length} escalados</span>
                      <span className="text-emerald-700">{count('confirmed')} ok</span>
                      <span className="text-amber-700">{count('pending')} pendentes</span>
                      <span className="text-rose-700">{count('declined')} recusados</span>
                    </div>
                  </div>
                  <ChevronRightIcon className="shrink-0 text-slate-400" />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
