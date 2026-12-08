import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { ErrorBox } from '../components/ui'
import { Loading } from '../components/Guards'

type Mode = 'login' | 'signup' | 'reset'

export default function Login() {
  const { session, loading } = useAuth()
  const location = useLocation()
  const [mode, setMode] = useState<Mode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  if (loading) return <Loading />
  if (session) {
    const from = (location.state as { from?: string } | null)?.from ?? '/'
    return <Navigate to={from} replace />
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { name }, emailRedirectTo: window.location.origin },
        })
        if (error) throw error
        if (!data.session) setInfo('Conta criada. Confirme pelo link enviado para o seu e-mail e depois entre.')
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
        if (error) throw error
        setInfo('Se o e-mail estiver cadastrado, você vai receber um link para redefinir a senha.')
      }
    } catch (err) {
      setError(translateAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="pt-safe pb-safe flex min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <img src="/icon.svg" alt="" className="mx-auto mb-3 h-16 w-16" />
        <h1 className="mb-1 text-center text-3xl font-bold text-indigo-700">Syncro</h1>
        <p className="mb-6 text-center text-sm text-slate-600">Escalas da equipe de música</p>
        <form onSubmit={onSubmit} className="card space-y-4">
          <ErrorBox message={error} />
          {info && <div className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{info}</div>}
          {mode === 'signup' && (
            <div>
              <label className="label" htmlFor="name">Nome</label>
              <input id="name" className="input" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          )}
          <div>
            <label className="label" htmlFor="email">E-mail</label>
            <input id="email" type="email" className="input" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          {mode !== 'reset' && (
            <div>
              <label className="label" htmlFor="password">Senha</label>
              <input
                id="password"
                type="password"
                className="input"
                required
                minLength={6}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          )}
          <button type="submit" className="btn btn-primary w-full" disabled={busy}>
            {busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : mode === 'signup' ? 'Criar conta' : 'Enviar link'}
          </button>
          <div className="flex justify-between text-sm [&>button]:min-h-11">
            {mode === 'login' ? (
              <>
                <button type="button" className="text-indigo-700 hover:underline" onClick={() => setMode('signup')}>Criar conta</button>
                <button type="button" className="text-slate-600 hover:underline" onClick={() => setMode('reset')}>Esqueci a senha</button>
              </>
            ) : (
              <button type="button" className="text-indigo-700 hover:underline" onClick={() => setMode('login')}>Voltar para o login</button>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}

function translateAuthError(err: unknown) {
  const msg = err instanceof Error ? err.message : String(err)
  if (/invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.'
  if (/email not confirmed/i.test(msg)) return 'Confirme o seu e-mail antes de entrar.'
  if (/already registered/i.test(msg)) return 'Este e-mail já tem cadastro.'
  return msg
}
