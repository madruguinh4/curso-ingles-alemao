import { db, type Completion, type AssessmentResult } from './db'
import type { Language, Lesson, Week } from './types'
import { getLesson, lessonsFor, lessonsForWeek } from './content'
import { weeksFor } from '../content/curriculum'

// Progressão sem agenda: a próxima aula é a primeira não concluída nem pulada;
// a verificação da semana aparece quando as aulas da semana estão concluídas.
// Quem já sabe pode pular aulas ("já sei") — elas saem da fila, mas não
// contam como concluídas nem demonstram objetivo.

/** Conclusões de aulas que existem hoje: as de versões antigas do curso ficam guardadas, mas não contam. */
export const currentCompletions = (enrollmentId: number): Promise<Completion[]> =>
  db.completions.where('enrollmentId').equals(enrollmentId).filter((c) => !!getLesson(c.lessonId)).toArray()

export type LessonStatus = 'done' | 'progress' | 'todo' | 'skipped'

export function lessonStatus(lessonId: string, completions: Completion[]): LessonStatus {
  const c = completions.find((c) => c.lessonId === lessonId)
  if (!c) return 'todo'
  if (c.skipped) return 'skipped'
  return c.completedAt ? 'done' : c.blocksDone.length ? 'progress' : 'todo'
}

const pending = (l: Lesson, completions: Completion[]) => {
  const s = lessonStatus(l.id, completions)
  return s === 'todo' || s === 'progress'
}

/** Aula em andamento primeiro; senão a primeira ainda não concluída nem pulada. */
export function nextLesson(lessons: Lesson[], completions: Completion[]): Lesson | undefined {
  return lessons.find((l) => lessonStatus(l.id, completions) === 'progress') ?? lessons.find((l) => pending(l, completions))
}

export function upcomingLessons(lessons: Lesson[], completions: Completion[], n = 5): Lesson[] {
  return lessons.filter((l) => pending(l, completions)).slice(0, n)
}

export function weekComplete(week: Week, completions: Completion[]): boolean {
  const ls = lessonsForWeek(week.id)
  return ls.length > 0 && ls.every((l) => lessonStatus(l.id, completions) === 'done')
}

/** Semana atual = a da próxima aula; se tudo concluído, a última com aulas. */
export function currentWeek(lang: Language, completions: Completion[]): Week | undefined {
  const weeks = weeksFor(lang)
  const next = nextLesson(lessonsFor(lang), completions)
  if (next) return weeks.find((w) => w.id === next.weekId)
  const withLessons = weeks.filter((w) => lessonsForWeek(w.id).length)
  return withLessons[withLessons.length - 1]
}

/** Semanas concluídas cuja verificação ainda não foi feita. */
export function pendingAssessments(lang: Language, completions: Completion[], done: AssessmentResult[]): Week[] {
  const assessed = new Set(done.map((a) => a.weekNumber))
  return weeksFor(lang).filter((w) => weekComplete(w, completions) && !assessed.has(w.number))
}

/** Revisão geral a cada 4 unidades concluídas; guardada como verificação 101, 102… */
export function pendingCheckpoints(lang: Language, completions: Completion[], done: AssessmentResult[]): number[] {
  const weeks = weeksFor(lang)
  const made = new Set(done.map((a) => a.weekNumber))
  return Array.from({ length: Math.floor(weeks.length / 4) }, (_, i) => i + 1).filter((c) => !made.has(100 + c) && weeks.slice(c * 4 - 4, c * 4).every((w) => weekComplete(w, completions)))
}

/** Todas as aulas existentes antes da semana N (para "começar daqui"). */
export function lessonsBefore(lang: Language, weekNumber: number): Lesson[] {
  return lessonsFor(lang).filter((l) => Number(l.weekId.slice(-2)) < weekNumber)
}

/** Chaves das telas de uma aula, na ordem: s0, s1… e "production". */
export const screenKeys = (l: Lesson): string[] => [...l.steps.map((_, i) => `s${i}`), 'production']

/** Erros da aula que ainda não voltaram: ficam em blocksDone como "err:chave" e, depois de refeitos, "fix:chave". */
export const pendingFixes = (l: Lesson, blocksDone: string[]): string[] =>
  screenKeys(l).filter((k) => blocksDone.includes(`err:${k}`) && !blocksDone.includes(`fix:${k}`))

/** Onde a aula reabre: a primeira tela ainda não feita (aula pulada ou já concluída recomeça do início). */
export function resumeIndex(l: Lesson, c: Completion | null | undefined): number {
  const keys = screenKeys(l)
  const done = new Set(c && !c.skipped ? c.blocksDone : [])
  const i = keys.findIndex((k) => !done.has(k))
  if (i >= 0) return i
  // Tudo feito, mas com erro por refazer: reabre na rodada de erros (logo após a última tela).
  return c && !c.completedAt && pendingFixes(l, c.blocksDone).length ? keys.length : 0
}
