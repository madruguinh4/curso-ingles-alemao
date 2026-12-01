import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../src/lib/db'
import { choose, cloudEmail, enterCode, leave, sendCode, sync } from '../src/lib/cloud'

// Servidor de mentira: uma linha por pessoa, com a mesma regra de "só grava se não mudou".
let row: { updated_at: string; data: unknown } | null
let clock: number
let calls: string[]
let offline: boolean
let refreshes: number

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const token = (secs = 3600) => ({ access_token: 'a', refresh_token: 'r', expires_in: secs, user: { id: 'u1', email: 'eu@exemplo.test' } })
let ttl: number

beforeEach(async () => {
  await db.delete(); await db.open(); localStorage.clear()
  row = null; clock = 0; calls = []; offline = false; refreshes = 0; ttl = 3600
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
    if (offline) throw new TypeError('rede')
    calls.push(`${init.method} ${new URL(url).pathname}`)
    const u = new URL(url)
    const body = init.body ? JSON.parse(init.body as string) : {}
    if (u.pathname.endsWith('/otp')) return body.email === 'eu@exemplo.test' ? json({}) : json({}, 422)
    if (u.pathname.endsWith('/verify')) return body.token === '123456' ? json(token(ttl)) : json({}, 403)
    if (u.pathname.endsWith('/token')) { refreshes++; return json(token()) }
    if (u.pathname.endsWith('/logout')) return new Response(null, { status: 204 })
    if (init.method === 'GET') return json(row ? [row] : [])
    if (init.method === 'POST') { row = { updated_at: `t${++clock}`, data: body.data }; return json([row], 201) }
    if (u.searchParams.get('updated_at') !== `eq.${row?.updated_at}`) return json([])
    row = { updated_at: `t${++clock}`, data: body.data }
    return json([row])
  }))
})
afterEach(() => vi.unstubAllGlobals())

const study = (date: string) => db.studyDays.add({ enrollmentId: 1, date })
const enroll = () => db.enrollments.add({ language: 'en', level: 'zero', goal: 'pessoal', startDate: '', createdAt: '' })
const login = () => enterCode('eu@exemplo.test', ' 123456 ')

describe('cloud copy', () => {
  it('only enters with the right code, and never creates accounts', async () => {
    await expect(sendCode('outro@exemplo.test')).rejects.toThrow(/cadastrado/)
    await sendCode('eu@exemplo.test')
    await expect(enterCode('eu@exemplo.test', '000000')).rejects.toThrow(/errado/)
    expect(cloudEmail()).toBeNull()
    await login()
    expect(cloudEmail()).toBe('eu@exemplo.test')
  })
  it('sends the first time, then only when something changed', async () => {
    await enroll(); await login()
    expect(await sync()).toBe('sent')
    expect(await sync()).toBe('same')
    await study('2026-12-01')
    expect(await sync()).toBe('sent')
  })
  it('restores on a new, empty device', async () => {
    await enroll(); await study('2026-12-01'); await login(); await sync()
    await db.delete(); await db.open(); localStorage.clear(); await login()
    expect(await sync()).toBe('restored')
    expect(await db.studyDays.count()).toBe(1)
  })
  it('brings changes from another device when this one did not change', async () => {
    await enroll(); await login(); await sync()
    const data = JSON.parse(JSON.stringify(row!.data)); data.tables.studyDays.push({ id: 9, enrollmentId: 1, date: '2026-12-02' })
    row = { updated_at: `t${++clock}`, data }
    expect(await sync()).toBe('restored')
    expect(await db.studyDays.count()).toBe(1)
  })
  it('never overwrites either side when both changed: asks', async () => {
    await enroll(); await login(); await sync()
    row = { ...row!, updated_at: `t${++clock}` }
    await study('2026-12-03')
    const before = JSON.stringify(row)
    expect(await sync()).toBe('conflict')
    expect(JSON.stringify(row)).toBe(before)
    expect(await db.studyDays.count()).toBe(1)
    expect(await choose('device')).toBe('sent')
    expect(await sync()).toBe('same')
  })
  it('asks on first login if the device already has progress and the cloud has another', async () => {
    await enroll(); await login(); await sync(); await leave()
    await study('2026-12-04'); await login()
    expect(await sync()).toBe('conflict')
  })
  it('does not overwrite a copy saved by another device in the middle', async () => {
    await enroll(); await login(); await sync(); await study('2026-12-05')
    const real = globalThis.fetch
    vi.stubGlobal('fetch', async (u: string, i: RequestInit) => { if (i.method === 'PATCH') row = { ...row!, updated_at: 'outro' }; return real(u, i) })
    expect(await sync()).toBe('conflict')
    expect(row!.updated_at).toBe('outro')
  })
  it('offline keeps the session and the progress', async () => {
    await enroll(); await login(); offline = true
    await expect(sync()).rejects.toThrow(/Sem conexão/)
    expect(cloudEmail()).not.toBeNull()
    expect(await db.enrollments.count()).toBe(1)
  })
  it('renews an expired session once, even with two syncs together', async () => {
    ttl = 1
    await enroll(); await login()
    await Promise.all([sync(), sync()].map((p) => p.catch(() => 'x')))
    expect(refreshes).toBe(1)
  })
})
