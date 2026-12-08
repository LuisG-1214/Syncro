# Syncro

App de escalas da equipe de música: React + Vite + TypeScript, Tailwind e Supabase.

## Rodar localmente

```bash
npm install
cp .env.example .env   # preencha a URL e a chave publicável do Supabase
npm run dev
```

Abra http://localhost:5173. Use só a chave **publicável** (`sb_publishable_...`); a segurança fica nas políticas RLS do banco.

## App instalável (PWA)

O layout é mobile-first, com navegação fixa embaixo. O app tem manifest, ícones e service worker (vite-plugin-pwa), então pode ser instalado:

- **Android (Chrome)** e **computador (Chrome/Edge)**: botão "Instalar" no aviso da tela inicial ou em **Conta**.
- **iPhone (Safari)**: Compartilhar → Adicionar à Tela de Início (as instruções aparecem em **Conta**).

A instalação só funciona em HTTPS (ou localhost). Teste o comportamento instalado com `npm run build && npm run preview`.

## Publicar no Netlify

O projeto já tem `netlify.toml` (build `npm run build`, pasta `dist`) e `public/_redirects` (todas as rotas caem no `index.html`, então recarregar `/admin/equipe` não dá 404).

1. Conecte o repositório no Netlify e escolha esta branch.
2. Em **Site configuration → Environment variables**, crie `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. No Supabase, em **Authentication → URL Configuration**, coloque o endereço do Netlify em *Site URL* e em *Redirect URLs* (usado no link de "Esqueci a senha").

## Telas

| Rota | Quem vê | O que faz |
|---|---|---|
| `/login` | todos | Entrar e recuperar senha (contas são criadas pelo admin) |
| `/` | logado | Minhas escalas: confirmar ou recusar; ver a equipe do evento |
| `/indisponibilidades` | logado | Cadastrar e remover períodos em que não pode tocar |
| `/conta` | logado | Editar o nome, trocar a senha, instalar o app e sair |
| `/admin/eventos` | admin | Criar eventos e ver o resumo de confirmações |
| `/admin/eventos/:id` | admin | Editar/excluir evento e montar a escala por função, com aviso de indisponibilidade |
| `/admin/equipe` | admin | Cadastrar pessoas (nome, e-mail, senha temporária, funções), tornar admin, desativar |
| `/admin/funcoes` | admin | Cadastrar, renomear e excluir funções |

As rotas de admin só escondem as telas; quem garante as permissões é o RLS (`public.is_admin()`).

## Banco

O schema está em `supabase/migrations/`. Para regenerar os tipos depois de mudar o banco:

```bash
npx supabase login
npm run gen:types
```

## Cadastro de usuários

O admin cadastra as pessoas em **Equipe → Novo**. Isso chama a Edge Function `admin-create-user` (`supabase/functions/`), que confere se quem chamou é admin e cria a conta no Auth já confirmada, com a senha temporária e as funções escolhidas. Para publicar uma nova versão: `npx supabase functions deploy admin-create-user --project-ref pspgnrpfqcbpkvlxbiax`.

Recomendado: desligar o cadastro público no painel do Supabase (Authentication → Sign In / Providers → *Allow new users to sign up*), já que só o admin cria contas.

## Primeiro uso

1. Entre com a conta de admin.
2. Cadastre as funções em **Funções** (Violão, Bateria, Vocal…).
3. Cadastre a equipe em **Equipe → Novo** e envie a senha temporária para cada pessoa.
4. Crie um evento e escale as pessoas.
