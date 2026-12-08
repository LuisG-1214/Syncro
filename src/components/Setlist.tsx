import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import type { Tables } from '../lib/database.types'
import { Empty, ErrorBox, Sheet } from './ui'
import { Loading } from './Guards'
import { PlusIcon } from './icons'

type Song = Tables<'event_songs'>
const emptyForm = { title: '', artist: '', song_key: '', link: '', notes: '' }

// Só aceita links http(s) para não abrir esquemas perigosos (javascript:, etc.)
const safeLink = (url: string | null) => (url && /^https?:\/\//i.test(url) ? url : null)

export default function Setlist({ eventId, canEdit }: { eventId: string; canEdit: boolean }) {
  const { session } = useAuth()
  const [songs, setSongs] = useState<Song[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Song | 'new' | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('event_songs').select('*').eq('event_id', eventId).order('position').order('created_at')
    if (error) return setError(error.message)
    setSongs(data)
  }, [eventId])

  useEffect(() => {
    load()
  }, [load])

  function openNew() {
    setForm(emptyForm)
    setEditing('new')
  }

  function openEdit(s: Song) {
    setForm({ title: s.title, artist: s.artist ?? '', song_key: s.song_key ?? '', link: s.link ?? '', notes: s.notes ?? '' })
    setEditing(s)
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const link = form.link.trim()
    if (link && !/^https?:\/\//i.test(link)) return setError('O link precisa começar com http:// ou https://')
    const values = {
      title: form.title.trim(),
      artist: form.artist.trim() || null,
      song_key: form.song_key.trim() || null,
      link: link || null,
      notes: form.notes.trim() || null,
    }
    setBusy(true)
    const { error } =
      editing === 'new'
        ? await supabase.from('event_songs').insert({
            ...values,
            event_id: eventId,
            position: (songs?.reduce((m, s) => Math.max(m, s.position), 0) ?? 0) + 1,
            created_by: session!.user.id,
          })
        : await supabase.from('event_songs').update(values).eq('id', (editing as Song).id)
    setBusy(false)
    if (error) return setError(error.message)
    setEditing(null)
    load()
  }

  async function remove(s: Song) {
    if (!window.confirm(`Tirar "${s.title}" do repertório?`)) return
    const { error } = await supabase.from('event_songs').delete().eq('id', s.id)
    if (error) return setError(error.message)
    setEditing(null)
    load()
  }

  // Troca a posição com a vizinha e renumera a lista toda (1, 2, 3…)
  async function move(index: number, dir: -1 | 1) {
    if (!songs) return
    const list = [...songs]
    const j = index + dir
    if (j < 0 || j >= list.length) return
    ;[list[index], list[j]] = [list[j], list[index]]
    setSongs(list)
    const results = await Promise.all(
      list.map((s, i) => (s.position === i + 1 ? null : supabase.from('event_songs').update({ position: i + 1 }).eq('id', s.id))),
    )
    const failed = results.find((r) => r?.error)
    if (failed?.error) setError(failed.error.message)
    load()
  }

  const set = (k: keyof typeof emptyForm) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value })

  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Repertório</h2>
        {canEdit && (
          <button className="btn btn-primary btn-sm" onClick={openNew}><PlusIcon width={16} height={16} /> Música</button>
        )}
      </div>
      <ErrorBox message={error} />
      {songs === null ? (
        <Loading />
      ) : songs.length === 0 ? (
        <Empty>{canEdit ? 'Nenhuma música ainda. Toque em “+ Música” para montar o repertório.' : 'O repertório ainda não foi definido.'}</Empty>
      ) : (
        <ol className="space-y-2">
          {songs.map((s, i) => {
            const link = safeLink(s.link)
            return (
              <li key={s.id} className="card flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold leading-snug">{s.title}</p>
                    {s.song_key && <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">Tom {s.song_key}</span>}
                  </div>
                  {s.artist && <p className="text-sm text-slate-600">{s.artist}</p>}
                  {s.notes && <p className="mt-1 text-sm text-slate-700">{s.notes}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {link && (
                      <a href={link} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">Abrir link</a>
                    )}
                    {canEdit && (
                      <>
                        <button className="btn btn-secondary btn-sm" onClick={() => openEdit(s)}>Editar</button>
                        <button className="btn btn-secondary btn-sm px-2" aria-label="Subir" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                        <button className="btn btn-secondary btn-sm px-2" aria-label="Descer" disabled={i === songs.length - 1} onClick={() => move(i, 1)}>↓</button>
                      </>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      )}

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Adicionar música' : 'Editar música'}>
        <form onSubmit={save} className="grid grid-cols-3 gap-3">
          <div className="col-span-3">
            <label className="label" htmlFor="sg-title">Música</label>
            <input id="sg-title" className="input" required maxLength={150} value={form.title} onChange={set('title')} />
          </div>
          <div className="col-span-2">
            <label className="label" htmlFor="sg-artist">Artista (opcional)</label>
            <input id="sg-artist" className="input" maxLength={150} value={form.artist} onChange={set('artist')} />
          </div>
          <div>
            <label className="label" htmlFor="sg-key">Tom</label>
            <input id="sg-key" className="input" maxLength={10} placeholder="G" value={form.song_key} onChange={set('song_key')} />
          </div>
          <div className="col-span-3">
            <label className="label" htmlFor="sg-link">Link (YouTube, cifra…)</label>
            <input id="sg-link" type="url" inputMode="url" autoCapitalize="none" className="input" placeholder="https://" value={form.link} onChange={set('link')} />
          </div>
          <div className="col-span-3">
            <label className="label" htmlFor="sg-notes">Observação (opcional)</label>
            <textarea id="sg-notes" className="input" rows={2} placeholder="Ex.: só voz e violão no início" value={form.notes} onChange={set('notes')} />
          </div>
          <div className="col-span-3 grid gap-2">
            <button className="btn btn-primary w-full" disabled={busy}>Salvar</button>
            {editing && editing !== 'new' && (
              <button type="button" className="btn w-full text-rose-700 hover:bg-rose-50" onClick={() => remove(editing)}>Tirar do repertório</button>
            )}
          </div>
        </form>
      </Sheet>
    </section>
  )
}
