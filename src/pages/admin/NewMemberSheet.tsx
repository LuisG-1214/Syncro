import { useState, type FormEvent } from 'react'
import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'
import type { Tables } from '../../lib/database.types'
import { ErrorBox, Sheet } from '../../components/ui'

// Senha temporária legível (sem caracteres parecidos como 0/O, 1/l)
function generatePassword() {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(10))
  return Array.from(bytes, (b) => chars[b % chars.length]).join('')
}

type Props = { open: boolean; onClose: () => void; onCreated: () => void; roles: Tables<'roles'>[] }

export default function NewMemberSheet({ open, onClose, onCreated, roles }: Props) {
  const empty = () => ({ name: '', email: '', password: generatePassword(), is_admin: false, role_ids: [] as string[] })
  const [form, setForm] = useState(empty)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<{ name: string; email: string; password: string; warning?: string } | null>(null)
  const [copied, setCopied] = useState(false)

  function close() {
    setForm(empty())
    setError(null)
    setDone(null)
    setCopied(false)
    onClose()
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { data, error } = await supabase.functions.invoke<{ id: string; warning?: string }>('admin-create-user', { body: form })
    setBusy(false)
    if (error) {
      let msg = error.message
      if (error instanceof FunctionsHttpError) {
        try {
          msg = (await error.context.json()).error ?? msg
        } catch { /* mantém a mensagem genérica */ }
      }
      return setError(msg)
    }
    setDone({ name: form.name.trim(), email: form.email.trim().toLowerCase(), password: form.password, warning: data?.warning })
    onCreated()
  }

  const toggleRole = (id: string) =>
    setForm((f) => ({ ...f, role_ids: f.role_ids.includes(id) ? f.role_ids.filter((r) => r !== id) : [...f.role_ids, id] }))

  const shareText = done
    ? `Olá, ${done.name}! Seu acesso ao Syncro:\n${window.location.origin}\nE-mail: ${done.email}\nSenha: ${done.password}\nDepois de entrar, troque a senha em Conta.`
    : ''

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ text: shareText })
        return
      } catch { /* cancelado: cai para copiar */ }
    }
    await navigator.clipboard.writeText(shareText)
    setCopied(true)
  }

  return (
    <Sheet open={open} onClose={close} title={done ? 'Membro cadastrado' : 'Novo membro'}>
      {done ? (
        <div className="space-y-4">
          {done.warning && <ErrorBox message={done.warning} />}
          <p className="text-sm text-slate-700">Envie estes dados para {done.name}. A senha não aparece de novo depois que você fechar.</p>
          <pre className="whitespace-pre-wrap rounded-xl bg-slate-100 p-3 text-sm">{shareText}</pre>
          <button className="btn btn-primary w-full" onClick={share}>{copied ? 'Copiado!' : 'Compartilhar ou copiar'}</button>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn btn-secondary" onClick={() => { setForm(empty()); setDone(null); setCopied(false) }}>Cadastrar outro</button>
            <button className="btn btn-secondary" onClick={close}>Fechar</button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <ErrorBox message={error} />
          <div>
            <label className="label" htmlFor="nm-name">Nome</label>
            <input id="nm-name" className="input" required maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="nm-email">E-mail</label>
            <input id="nm-email" type="email" className="input" required autoCapitalize="none" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="nm-pass">Senha temporária</label>
            <div className="flex gap-2">
              <input id="nm-pass" className="input min-w-0 flex-1 font-mono" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              <button type="button" className="btn btn-secondary" onClick={() => setForm({ ...form, password: generatePassword() })}>Gerar</button>
            </div>
            <p className="mt-1 text-xs text-slate-500">A pessoa entra com ela e pode trocar depois em Conta.</p>
          </div>
          {roles.length > 0 && (
            <fieldset>
              <legend className="label">Funções</legend>
              <div className="flex flex-wrap gap-2">
                {roles.map((r) => {
                  const on = form.role_ids.includes(r.id)
                  return (
                    <button
                      key={r.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleRole(r.id)}
                      className={`min-h-9 rounded-full border px-3 text-sm ${on ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 bg-surface text-slate-700'}`}
                    >
                      {r.name}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          )}
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input type="checkbox" className="h-5 w-5 accent-indigo-600" checked={form.is_admin} onChange={(e) => setForm({ ...form, is_admin: e.target.checked })} />
            Administrador (pode montar escalas e cadastrar pessoas)
          </label>
          <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Cadastrando…' : 'Cadastrar'}</button>
        </form>
      )}
    </Sheet>
  )
}
