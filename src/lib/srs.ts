import Dexie from 'dexie'
import { createEmptyCard, fsrs, generatorParameters, Rating, type Card, type Grade as FsrsGrade } from 'ts-fsrs'
import { db, type CardRow } from './db'

// Revisão espaçada com FSRS (mesmo algoritmo do Anki moderno).
// O vencimento varia um pouco (fuzz) para cartões da mesma aula não caírem juntos.
// `review` é pura; as demais funções falam com o banco.

const scheduler = fsrs(generatorParameters({ enable_fuzz: true }))

export type Grade = 'again' | 'hard' | 'good' | 'easy'
const RATING: Record<Grade, FsrsGrade> = { again: Rating.Again, hard: Rating.Hard, good: Rating.Good, easy: Rating.Easy }

export const GRADE_LABELS: Record<Grade, string> = { again: 'Errei', hard: 'Difícil', good: 'Bom', easy: 'Fácil' }

export function newCard(enrollmentId: number, vocabId: string, now = new Date()): CardRow {
  return { ...createEmptyCard(now), enrollmentId, vocabId }
}

export function review(card: CardRow, grade: Grade, now = new Date()): CardRow {
  const { id, enrollmentId, vocabId, ...fsrsCard } = card
  const { card: next } = scheduler.next({ ...fsrsCard } as Card, now, RATING[grade])
  return { ...next, id, enrollmentId, vocabId }
}

export async function ensureCards(enrollmentId: number, vocabIds: string[]): Promise<void> {
  const existing = new Set((await db.cards.where('enrollmentId').equals(enrollmentId).toArray()).map((c) => c.vocabId))
  const missing = vocabIds.filter((v) => !existing.has(v)).map((v) => newCard(enrollmentId, v))
  if (missing.length) await db.cards.bulkAdd(missing)
}

/** Palavras novas por dia: o resto espera, para a revisão não virar uma avalanche. */
export const NEW_PER_DAY = 15

/** Vencidos primeiro; depois os novos que ainda cabem no dia. */
export async function dueCards(enrollmentId: number, now = new Date()): Promise<CardRow[]> {
  const all = await db.cards
    .where('[enrollmentId+due]')
    .between([enrollmentId, Dexie.minKey], [enrollmentId, now], true, true)
    .toArray()
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  const startedToday = await db.reviews.where('enrollmentId').equals(enrollmentId).filter((r) => r.elapsedDays === null && r.at >= start.toISOString() && r.at <= now.toISOString()).count()
  return [...all.filter((c) => c.reps > 0), ...all.filter((c) => c.reps === 0).slice(0, Math.max(0, NEW_PER_DAY - startedToday))]
}

export async function nextDue(enrollmentId: number): Promise<Date | null> {
  const first = await db.cards.where('[enrollmentId+due]').between([enrollmentId, Dexie.minKey], [enrollmentId, Dexie.maxKey]).first()
  return first ? first.due : null
}

export async function gradeCard(card: CardRow, grade: Grade, now = new Date()): Promise<CardRow> {
  const next = review(card, grade, now)
  const last = card.last_review ? new Date(card.last_review) : null
  await db.transaction('rw', db.cards, db.reviews, async () => {
    await db.cards.put(next)
    await db.reviews.add({ enrollmentId: card.enrollmentId, vocabId: card.vocabId, rating: RATING[grade], elapsedDays: last ? (now.getTime() - last.getTime()) / 86_400_000 : null, stability: next.stability, at: now.toISOString() })
  })
  return next
}
