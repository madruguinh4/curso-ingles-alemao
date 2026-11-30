import { describe, it, expect } from 'vitest'
import { db } from '../src/lib/db'
import { currentCompletions, nextLesson, upcomingLessons, weekComplete, currentWeek, pendingAssessments, lessonStatus, lessonsBefore, pendingFixes, resumeIndex, screenKeys } from '../src/lib/course'
import { lessonsFor } from '../src/lib/content'
import { weeksFor } from '../src/content/curriculum'
import { completedCount, demonstratedObjectives } from '../src/lib/progress'
import type { Completion } from '../src/lib/db'

const ALL_BLOCKS = ['warmup', 'dialogue', 'explanation', 'guided', 'production', 'feedback', 'task']
const done = (lessonId: string): Completion => ({ enrollmentId: 1, lessonId, blocksDone: ALL_BLOCKS, completedAt: '2026-09-14T12:00:00Z' })
const started = (lessonId: string): Completion => ({ enrollmentId: 1, lessonId, blocksDone: ['warmup'], completedAt: null })
const skipped = (lessonId: string): Completion => ({ enrollmentId: 1, lessonId, blocksDone: [], completedAt: '2026-09-14T12:00:00Z', skipped: true })
const u1 = lessonsFor('en').filter((l) => l.weekId === 'en-w01')
const en = u1.slice(0, 3)
const allEn = lessonsFor('en')

describe('course progression', () => {
  it('next lesson is the first not completed, preferring one in progress', () => {
    expect(nextLesson(en, [])?.id).toBe('en-w01-a1')
    expect(nextLesson(en, [done('en-w01-a1')])?.id).toBe('en-w01-a2')
    expect(nextLesson(en, [done('en-w01-a1'), started('en-w01-a3')])?.id).toBe('en-w01-a3')
    expect(nextLesson(en, en.map((l) => done(l.id)))).toBeUndefined()
  })
  it('skipped lessons are left behind, not counted as done, and can be told apart', () => {
    expect(lessonStatus('en-w01-a1', [skipped('en-w01-a1')])).toBe('skipped')
    expect(nextLesson(en, [skipped('en-w01-a1'), skipped('en-w01-a2')])?.id).toBe('en-w01-a3')
    expect(upcomingLessons(en, [skipped('en-w01-a1')], 5).map((l) => l.id)).toEqual(['en-w01-a2', 'en-w01-a3'])
    expect(completedCount([skipped('a'), done('b')])).toBe(1)
  })
  it('a week with skipped lessons is not complete and its objective is not demonstrated', () => {
    const w1 = weeksFor('en')[0]
    const comps = [skipped('en-w01-a1'), done('en-w01-a2'), done('en-w01-a3')]
    expect(weekComplete(w1, comps)).toBe(false)
    expect(demonstratedObjectives(weeksFor('en'), comps, [], (id) => en.filter((l) => l.weekId === id))).toEqual([])
  })
  it('lessonsBefore lists every existing lesson before a week', () => {
    expect(lessonsBefore('en', 2).map((l) => l.id)).toEqual(u1.map((l) => l.id))
    expect(lessonsBefore('en', 1)).toEqual([])
  })
  it('lists upcoming lessons and statuses', () => {
    expect(upcomingLessons(en, [done('en-w01-a1')], 5).map((l) => l.id)).toEqual(['en-w01-a2', 'en-w01-a3'])
    expect(lessonStatus('en-w01-a1', [started('en-w01-a1')])).toBe('progress')
  })
  it('week is complete only when all its lessons are done; weeks without lessons are never complete', () => {
    const w1 = weeksFor('en')[0], w2 = weeksFor('en')[1]
    expect(weekComplete(w1, [done('en-w01-a1'), done('en-w01-a2')])).toBe(false)
    expect(weekComplete(w1, u1.map((l) => done(l.id)))).toBe(true)
    expect(weekComplete(w2, en.map((l) => done(l.id)))).toBe(false)
  })
  it('current week follows the next lesson, falling back to the last week with lessons', () => {
    expect(currentWeek('en', [])?.number).toBe(1)
    expect(currentWeek('en', allEn.map((l) => done(l.id)))?.number).toBe(20)
  })
  it('pending assessments are complete weeks not yet assessed', () => {
    const all = u1.map((l) => done(l.id))
    expect(pendingAssessments('en', all, []).map((w) => w.number)).toEqual([1])
    expect(pendingAssessments('en', all, [{ enrollmentId: 1, weekNumber: 1, results: [], doneAt: 'x' }])).toEqual([])
  })
})

describe('lessons from older versions of the course', () => {
  it('stay stored but do not count as done', async () => {
    await db.completions.bulkAdd([{ ...done('en-w01-l1'), enrollmentId: 77 }, { ...done('en-w01-a1'), enrollmentId: 77 }])
    expect((await currentCompletions(77)).map((c) => c.lessonId)).toEqual(['en-w01-a1'])
    expect(await db.completions.where('enrollmentId').equals(77).count()).toBe(2)
  })
})

describe('resuming a lesson', () => {
  const l = en[0]
  const keys = screenKeys(l)
  const at = (blocksDone: string[], extra: Partial<Completion> = {}): Completion => ({ enrollmentId: 1, lessonId: l.id, blocksDone, completedAt: null, ...extra })
  it('reopens on the first screen not done yet', () => {
    expect(resumeIndex(l, undefined)).toBe(0)
    expect(resumeIndex(l, at(keys.slice(0, 3)))).toBe(3)
    expect(resumeIndex(l, at(['s0', 's1', 's3']))).toBe(2)
    expect(resumeIndex(l, at(keys.slice(0, -1)))).toBe(keys.length - 1)
  })
  it('brings wrong answers back at the end, and survives leaving the app', () => {
    const all = [...keys, 'err:s1', 'err:s3']
    expect(pendingFixes(l, all)).toEqual(['s1', 's3'])
    expect(resumeIndex(l, at(all))).toBe(keys.length)
    expect(pendingFixes(l, [...all, 'fix:s1', 'fix:s3'])).toEqual([])
  })
  it('restarts finished, skipped or old-format lessons from the start', () => {
    expect(resumeIndex(l, at(keys, { completedAt: 'x' }))).toBe(0)
    expect(resumeIndex(l, at(keys.slice(0, 4), { skipped: true }))).toBe(0)
    expect(resumeIndex(l, at(['warmup', 'dialogue']))).toBe(0)
  })
})
