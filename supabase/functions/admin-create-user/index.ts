// Cria um usuário (Auth + perfil) a pedido de um admin.
// verify_jwt = false: a autorização é feita aqui, validando o token do usuário e o is_admin.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

function secretKey() {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS')
  if (keys) {
    try {
      const parsed = JSON.parse(keys)
      if (parsed.default) return parsed.default as string
    } catch { /* usa a chave legada abaixo */ }
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405)

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // 1. Quem está chamando?
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token) return json({ error: 'Faça login.' }, 401)
  const { data: caller, error: callerErr } = await admin.auth.getUser(token)
  if (callerErr || !caller.user) return json({ error: 'Sessão inválida. Entre de novo.' }, 401)

  // 2. É admin ativo?
  const { data: profile } = await admin.from('users').select('is_admin, is_active').eq('id', caller.user.id).maybeSingle()
  if (!profile?.is_admin || !profile.is_active) return json({ error: 'Só administradores podem cadastrar usuários.' }, 403)

  // 3. Valida os dados
  let body: { name?: string; email?: string; password?: string; is_admin?: boolean; role_ids?: string[] }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'Corpo inválido.' }, 400)
  }
  const name = (body.name ?? '').trim()
  const email = (body.email ?? '').trim().toLowerCase()
  const password = body.password ?? ''
  const roleIds = Array.isArray(body.role_ids) ? body.role_ids.filter((r) => typeof r === 'string' && UUID.test(r)) : []
  if (!name || name.length > 100) return json({ error: 'Informe o nome (até 100 caracteres).' }, 400)
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) return json({ error: 'E-mail inválido.' }, 400)
  if (password.length < 6) return json({ error: 'A senha precisa ter pelo menos 6 caracteres.' }, 400)

  // 4. Cria no Auth já confirmado; o trigger on_auth_user_created cria a linha em public.users
  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name },
  })
  if (createErr || !created.user) {
    const msg = createErr?.message ?? ''
    if (/already|exists|registered/i.test(msg)) return json({ error: 'Já existe um usuário com esse e-mail.' }, 409)
    return json({ error: msg || 'Não foi possível criar o usuário.' }, 400)
  }
  const userId = created.user.id

  // 5. Admin e funções
  if (body.is_admin === true) {
    const { error } = await admin.from('users').update({ is_admin: true }).eq('id', userId)
    if (error) return json({ id: userId, warning: `Usuário criado, mas não deu para torná-lo admin: ${error.message}` })
  }
  if (roleIds.length) {
    const { error } = await admin.from('responsibilities').insert(roleIds.map((role_id) => ({ user_id: userId, role_id })))
    if (error) return json({ id: userId, warning: `Usuário criado, mas não deu para salvar as funções: ${error.message}` })
  }

  return json({ id: userId })
})
