import Dexie from 'dexie'
import { describe, it, expect, beforeEach } from 'vitest'
import { db, type ReviewLog } from '../src/lib/db'
import { dueCards, ensureCards, gradeCard, NEW_PER_DAY } from '../src/lib/srs'
import { retention } from '../src/lib/retention'
import { pendingCheckpoints } from '../src/lib/course'
import { lessonsFor } from '../src/lib/content'
import { exportBackup, importBackup } from '../src/lib/backup'

beforeEach(async () => { await db.delete(); await db.open() })
const now = () => new Date(Date.now() + 1000)

describe('review history', () => {
  it('keeps every answer, with the days since the previous one', async () => {
    await ensureCards(1, ['a'])
    const t0 = now()
    const c = await gradeCard((await dueCards(1, t0))[0], 'good', t0)
    await gradeCard(c, 'again', new Date(t0.getTime() + 7 * 86_400_000))
    const logs = await db.reviews.toArray()
    expect(logs.map((l) => [l.rating, l.elapsedDays])).toEqual([[3, null], [1, 7]])
  })
  it('goes into the backup; older backups without it still restore', async () => {
    await ensureCards(1, ['a'])
    await gradeCard((await dueCards(1, now()))[0], 'good', now())
    const b = await exportBackup()
    expect(b.tables.reviews).toHaveLength(1)
    await importBackup(b)
    expect(await db.reviews.count()).toBe(1)
    const old = JSON.parse(JSON.stringify(b))
    delete old.tables.reviews
    await importBackup(old)
    expect(await db.reviews.count()).toBe(0)
  })
})

describe('restoring from a file', () => {
  it('cards come back due, and can be graded', async () => {
    await ensureCards(1, ['a', 'b'])
    const t = now()
    await gradeCard((await dueCards(1, t))[0], 'again', t)
    const file = JSON.parse(JSON.stringify(await exportBackup()))
    await importBackup(file)
    const later = new Date(t.getTime() + 2 * 86_400_000)
    const due = await dueCards(1, later)
    expect(due.map((c) => c.vocabId).sort()).toEqual(['a', 'b'])
    expect(due.every((c) => c.due instanceof Date)).toBe(true)
    expect((await gradeCard(due[0], 'good', later)).due.getTime()).toBeGreaterThan(later.getTime())
  })
})

describe('devices that restored with the old version', () => {
  it('get their cards repaired when the app opens', async () => {
    await db.delete()
    const old = new Dexie('curso-idiomas')
    old.version(3).stores({ profile: 'id', enrollments: '++id, language', attempts: '++id', errors: '++id', cards: '++id, enrollmentId, vocabId, [enrollmentId+vocabId], [enrollmentId+due]', completions: '++id', studyDays: '++id', assessments: '++id', reviews: '++id' })
    await old.table('cards').add({ enrollmentId: 1, vocabId: 'a', due: '2026-01-01T00:00:00.000Z', last_review: '2025-12-01T00:00:00.000Z', stability: 2, difficulty: 5, elapsed_days: 0, scheduled_days: 1, learning_steps: 0, reps: 1, lapses: 0, state: 2 })
    old.close()
    await db.open()
    expect((await dueCards(1, now())).map((c) => c.vocabId)).toEqual(['a'])
  })
})

describe('new cards per day', () => {
  it('releases a limited number, and finishing them does not release more today', async () => {
    await ensureCards(1, Array.from({ length: 40 }, (_, i) => 'v' + i))
    const t = now()
    const first = await dueCards(1, t)
    expect(first).toHaveLength(NEW_PER_DAY)
    for (const c of first) await gradeCard(c, 'easy', t)
    expect(await dueCards(1, new Date(t.getTime() + 1000))).toHaveLength(0)
    const tomorrow = new Date(t.getTime() + 86_400_000)
    expect((await dueCards(1, tomorrow)).filter((c) => c.reps === 0)).toHaveLength(NEW_PER_DAY)
  })
  it('never holds back cards that are due again', async () => {
    await ensureCards(1, Array.from({ length: 40 }, (_, i) => 'v' + i))
    const t = now()
    for (const c of await dueCards(1, t)) await gradeCard(c, 'easy', t)
    const later = await dueCards(1, new Date(t.getTime() + 200 * 86_400_000))
    expect(later.filter((c) => c.reps > 0)).toHaveLength(NEW_PER_DAY)
  })
})

describe('retention', () => {
  const log = (elapsedDays: number | null, rating: number): ReviewLog => ({ enrollmentId: 1, vocabId: 'v', rating, elapsedDays, stability: 1, at: '' })
  it('counts what was remembered around 7 and 30 days', () => {
    expect(retention([log(null, 3), log(7, 3), log(8, 1), log(30, 2), log(2, 1)])).toEqual([{ days: 7, total: 2, kept: 1 }, { days: 30, total: 1, kept: 1 }])
  })
})

describe('general review', () => {
  const done = (n: number) => lessonsFor('en').filter((l) => Number(l.weekId.slice(-2)) <= n).map((l) => ({ enrollmentId: 1, lessonId: l.id, blocksDone: [], completedAt: 'x' }))
  it('appears after each 4 finished units, once', () => {
    expect(pendingCheckpoints('en', done(3), [])).toEqual([])
    expect(pendingCheckpoints('en', done(4), [])).toEqual([1])
    expect(pendingCheckpoints('en', done(8), [{ enrollmentId: 1, weekNumber: 101, results: [], doneAt: '' }])).toEqual([2])
  })
})
