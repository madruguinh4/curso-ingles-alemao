import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../config'
import { exportBackup, importBackup, type Backup } from './backup'
import { db } from './db'

// Cópia na nuvem, opcional: entra com um código por e-mail (sem senha) e o
// progresso sobe sozinho depois de estudar. Cada pessoa só enxerga a própria
// linha (RLS em supabase/migrations/20261201_progress_backup.sql).
// Regra de ouro: nunca sobrescrever um dos lados sem a pessoa escolher.

interface Session { access: string; refresh: string; expires: number; email: string; userId: string }
interface Marker { remote: string; print: string }

const SESSION = 'cloudSession'
const MARK = 'cloudMark'

const read = <T>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') as T | null } catch { return null } }
const write = (k: string, v: unknown) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)) } catch { /* sem armazenamento */ } }

export const cloudConfigured = (): boolean => !!(SUPABASE_URL && SUPABASE_ANON_KEY)
export const cloudEmail = (): string | null => read<Session>(SESSION)?.email ?? null

export class CloudError extends Error {}

async function call(path: string, init: RequestInit & { token?: string }): Promise<Response> {
  let res: Response
  try {
    res = await fetch(`${SUPABASE_URL}${path}`, { ...init, headers: { apikey: SUPABASE_ANON_KEY!, 'Content-Type': 'application/json', Authorization: `Bearer ${init.token ?? SUPABASE_ANON_KEY}`, ...init.headers } })
  } catch { throw new CloudError('Sem conexão. Seu progresso continua salvo neste aparelho.') }
  if (res.ok) return res
  if (res.status === 404 && path.startsWith('/rest/')) throw new CloudError('A cópia na nuvem ainda não foi ativada no servidor.')
  if (res.status === 429) throw new CloudError('Muitas tentativas. Espere um minuto e tente de novo.')
  if (path.startsWith('/auth/v1/otp')) throw new CloudError('Não consegui enviar o código. Confira se este e-mail está cadastrado.')
  if (path.startsWith('/auth/v1/verify')) throw new CloudError('Código errado ou vencido.')
  throw new CloudError(`O servidor recusou (${res.status}).`)
}

/** Envia o código por e-mail. Não cria conta: só entra quem já está cadastrado. */
export async function sendCode(email: string): Promise<void> {
  await call('/auth/v1/otp', { method: 'POST', body: JSON.stringify({ email, create_user: false }) })
}

interface TokenReply { access_token: string; refresh_token: string; expires_in: number; user: { id: string; email: string } }
const keep = (t: TokenReply): Session => {
  const s = { access: t.access_token, refresh: t.refresh_token, expires: Date.now() + t.expires_in * 1000, email: t.user.email, userId: t.user.id }
  write(SESSION, s)
  return s
}

export async function enterCode(email: string, code: string): Promise<void> {
  const res = await call('/auth/v1/verify', { method: 'POST', body: JSON.stringify({ type: 'email', email, token: code.trim() }) })
  keep((await res.json()) as TokenReply)
  write(MARK, null)
}

export async function leave(): Promise<void> {
  const s = read<Session>(SESSION)
  write(SESSION, null)
  write(MARK, null)
  if (s) await call('/auth/v1/logout?scope=local', { method: 'POST', token: s.access }).catch(() => {})
}

let renewing: Promise<Session> | null = null

async function session(): Promise<Session> {
  const s = read<Session>(SESSION)
  if (!s) throw new CloudError('Entre para usar a cópia na nuvem.')
  if (s.expires - Date.now() > 60_000) return s
  // O código de renovação só vale uma vez: duas renovações ao mesmo tempo derrubariam a sessão.
  renewing ??= call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: s.refresh }) })
    .then(async (r) => keep((await r.json()) as TokenReply))
    .catch((e: unknown) => {
      if (e instanceof CloudError && e.message.startsWith('O servidor recusou (4')) { write(SESSION, null); throw new CloudError('Sua entrada venceu. Entre de novo com um código.') }
      throw e
    })
    .finally(() => { renewing = null })
  return renewing
}

/** Impressão do que está no aparelho: muda quando algo é estudado, não a cada leitura. */
export async function fingerprint(): Promise<string> {
  const b = await exportBackup()
  const bytes = new TextEncoder().encode(JSON.stringify(b.tables))
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return [...h].map((x) => x.toString(16).padStart(2, '0')).join('')
}

async function remote(s: Session): Promise<{ updated_at: string; data: Backup } | null> {
  const res = await call(`/rest/v1/progress_backups?select=updated_at,data&user_id=eq.${s.userId}`, { method: 'GET', token: s.access })
  return ((await res.json()) as { updated_at: string; data: Backup }[])[0] ?? null
}

export type SyncResult = 'sent' | 'same' | 'restored' | 'conflict'

/**
 * Compara aparelho e nuvem com o último ponto em comum:
 * só um lado mudou → esse vale; os dois mudaram → 'conflict', e a pessoa escolhe.
 */
export async function sync(): Promise<SyncResult> {
  const s = await session()
  const [mark, print, there, local] = [read<Marker>(MARK), await fingerprint(), await remote(s), await db.enrollments.count()]
  if (!there) return push(s, null)
  const cloudMoved = there.updated_at !== mark?.remote
  const hereMoved = print !== mark?.print
  if (!local) return pull(there)
  if (!cloudMoved) return hereMoved ? push(s, there.updated_at) : 'same'
  return mark && !hereMoved ? pull(there) : 'conflict'
}

/** Só grava se a nuvem ainda estiver como foi lida: outro aparelho pode ter gravado no meio. */
async function push(s: Session, seen: string | null): Promise<SyncResult> {
  const data = await exportBackup()
  const print = await fingerprint()
  const opts = { token: s.access, headers: { Prefer: 'return=representation' } }
  const res = seen
    ? await call(`/rest/v1/progress_backups?user_id=eq.${s.userId}&updated_at=eq.${encodeURIComponent(seen)}&select=updated_at`, { ...opts, method: 'PATCH', body: JSON.stringify({ data }) })
    : await call('/rest/v1/progress_backups?select=updated_at', { ...opts, method: 'POST', body: JSON.stringify({ user_id: s.userId, data }) })
  const row = ((await res.json()) as { updated_at: string }[])[0]
  if (!row) return 'conflict'
  write(MARK, { remote: row.updated_at, print } satisfies Marker)
  return 'sent'
}

async function pull(there: { updated_at: string; data: Backup }): Promise<SyncResult> {
  await importBackup(there.data)
  write(MARK, { remote: there.updated_at, print: await fingerprint() } satisfies Marker)
  return 'restored'
}

/** Resolve o conflito com a escolha da pessoa. */
export async function choose(side: 'device' | 'cloud'): Promise<SyncResult> {
  const s = await session()
  const there = await remote(s)
  if (side === 'cloud') { if (!there) throw new CloudError('Não há cópia na nuvem.'); return pull(there) }
  return push(s, there?.updated_at ?? null)
}

let timer: ReturnType<typeof setTimeout> | undefined

/** Depois de estudar: espera a pessoa parar um pouco e sobe. Nunca atrapalha a aula. */
export function syncSoon(delay = 20_000): void {
  if (!cloudConfigured() || !cloudEmail()) return
  clearTimeout(timer)
  timer = setTimeout(() => { sync().catch(() => {}) }, delay)
}
