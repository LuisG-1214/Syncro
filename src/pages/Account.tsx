import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useInstall } from '../lib/install'
import { DownloadIcon, ShareIcon } from '../components/icons'
import { ErrorBox, PageHeader, Segmented } from '../components/ui'
import { useTheme, type ThemePref } from '../lib/theme'

export default function Account() {
  const { profile, refreshProfile, signOut } = useAuth()
  const { installed, canPrompt, iosHint, prompt } = useInstall()
  const { pref, setPref } = useTheme()
  const [name, setName] = useState(profile?.name ?? '')
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pass, setPass] = useState('')
  const [pass2, setPass2] = useState('')
  const [passMsg, setPassMsg] = useState<string | null>(null)

  async function save(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSaved(false)
    const { error } = await supabase.from('users').update({ name: name.trim() }).eq('id', profile!.id)
    if (error) return setError(error.message)
    await refreshProfile()
    setSaved(true)
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setPassMsg(null)
    if (pass !== pass2) return setError('As senhas não conferem.')
    const { error } = await supabase.auth.updateUser({ password: pass })
    if (error) return setError(error.message)
    setPass('')
    setPass2('')
    setPassMsg('Senha alterada.')
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Minha conta" subtitle={profile?.email} />
      <ErrorBox message={error} />

      <form onSubmit={save} className="card space-y-3">
        <div>
          <label className="label" htmlFor="name">Nome</label>
          <input id="name" className="input" required maxLength={100} value={name} onChange={(e) => { setName(e.target.value); setSaved(false) }} />
        </div>
        <button className="btn btn-primary w-full" disabled={!name.trim() || name.trim() === profile?.name}>Salvar nome</button>
        {saved && <p className="text-center text-sm text-emerald-700">Nome atualizado.</p>}
      </form>

      <section className="card">
        <h2 className="mb-3 font-semibold">Aparência</h2>
        <Segmented<ThemePref>
          value={pref}
          onChange={setPref}
          options={[{ value: 'system', label: 'Automático' }, { value: 'light', label: 'Claro' }, { value: 'dark', label: 'Escuro' }]}
        />
        <p className="-mt-2 text-xs text-slate-500">Automático segue o tema do seu celular.</p>
      </section>

      <form onSubmit={changePassword} className="card space-y-3">
        <h2 className="font-semibold">Trocar senha</h2>
        <input type="password" className="input" placeholder="Nova senha" autoComplete="new-password" required minLength={6} value={pass} onChange={(e) => setPass(e.target.value)} />
        <input type="password" className="input" placeholder="Repita a nova senha" autoComplete="new-password" required minLength={6} value={pass2} onChange={(e) => setPass2(e.target.value)} />
        <button className="btn btn-secondary w-full">Trocar senha</button>
        {passMsg && <p className="text-center text-sm text-emerald-700">{passMsg}</p>}
      </form>

      <section className="card space-y-3">
        <h2 className="font-semibold">Instalar o app</h2>
        {installed ? (
          <p className="text-sm text-slate-600">Você já está usando o Syncro instalado. 🎉</p>
        ) : canPrompt ? (
          <>
            <p className="text-sm text-slate-600">Adicione o Syncro à tela inicial para abrir como um app, sem a barra do navegador.</p>
            <button className="btn btn-primary w-full" onClick={prompt}><DownloadIcon width={18} height={18} /> Instalar o Syncro</button>
          </>
        ) : iosHint ? (
          <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-700">
            <li>Abra esta página no <strong>Safari</strong>.</li>
            <li>Toque em <strong>Compartilhar</strong> <ShareIcon width={16} height={16} className="inline align-text-bottom" /> na barra do navegador.</li>
            <li>Escolha <strong>Adicionar à Tela de Início</strong> e confirme.</li>
          </ol>
        ) : (
          <p className="text-sm text-slate-600">
            No Android, use o Chrome e toque em <strong>⋮ → Instalar app</strong>. No computador, use o ícone de instalar na barra de endereço do Chrome ou Edge.
          </p>
        )}
      </section>

      <button className="btn btn-secondary w-full" onClick={signOut}>Sair</button>
    </div>
  )
}
