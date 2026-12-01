import type { Completion } from './db'
import type { Lesson, LearnStep, Step, VocabItem, WordsStep } from './types'
import { lessonsFor } from './content'

// O percurso de cada aula: abertura, aquecimento, descobrir, praticar, viver a conversa e fechar.

export const isWordsLesson = (l: Lesson): boolean => l.steps.some((s) => s.type === 'words')
export const shortTitle = (l: Lesson): string => l.title.replace(/^Palavras: /, '')
export const wordsOf = (l: Lesson): WordsStep['items'] => l.steps.filter((s): s is WordsStep => s.type === 'words').flatMap((s) => s.items)
export const phrasesOf = (l: Lesson): LearnStep[] => l.steps.filter((s): s is LearnStep => s.type === 'learn')

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

/** O convite da abertura: para que serve esta aula, numa frase. */
export function promise(l: Lesson): string {
  if (!/^Palavras: /.test(l.title)) return l.objective
  const list = lessonsFor(l.language)
  const next = list[list.findIndex((x) => x.id === l.id) + 1]
  return next && next.weekId === l.weekId ? `Primeiro as palavras. Na próxima aula, com elas, você vai ${lower(next.objective)}` : l.objective
}

/** Ordem do dia, só com o que a aula realmente tem. */
export function agenda(l: Lesson): { title: string; detail: string }[] {
  const n = wordsOf(l).length
  const p = phrasesOf(l).length
  const ex = l.steps.filter((s) => phaseOf(s) === 'Praticar').length
  const out: { title: string; detail: string }[] = []
  if (n) out.push({ title: 'Descobrir', detail: n === 1 ? '1 palavra nova, pelo som' : `${n} palavras novas, uma por vez` })
  else if (p) out.push({ title: 'Descobrir', detail: p === 1 ? '1 frase nova' : `${p} frases, uma por vez` })
  if (ex) out.push({ title: 'Praticar', detail: ex === 1 ? '1 exercício curto' : `${ex} exercícios curtos` })
  if (l.steps.some((s) => s.type === 'dialogue')) out.push({ title: 'Viver a conversa', detail: 'fala por fala' })
  else if (l.steps.some((s) => s.type === 'reading')) out.push({ title: 'Ler', detail: 'um texto com o que você já sabe' })
  out.push({ title: 'Sua vez', detail: l.production.type === 'free' && l.production.skill === 'speaking' ? 'falar com a sua voz' : 'dizer do seu jeito' })
  return out
}

export function phaseOf(s: Step): string {
  if (s.type === 'words' || s.type === 'learn') return 'Descobrir'
  if (s.type === 'dialogue') return 'Viver a conversa'
  if (s.type === 'reading') return 'Ler'
  return s.type === 'free' ? 'Sua vez' : 'Praticar'
}

/** Aquecimento: até 3 palavras de aulas já feitas, da mais recente para trás. */
export function warmup(l: Lesson, completions: Pick<Completion, 'lessonId' | 'completedAt' | 'skipped'>[], n = 3): VocabItem[] {
  const list = lessonsFor(l.language)
  const done = new Set(completions.filter((c) => c.completedAt && !c.skipped).map((c) => c.lessonId))
  const now = new Set(wordsOf(l).map((w) => w.term))
  const past = list.slice(0, list.findIndex((x) => x.id === l.id)).filter((x) => done.has(x.id) && x.vocabulary.length).slice(-n).reverse()
  const out: VocabItem[] = []
  // Uma de cada aula; se houver poucas aulas, completa com as outras palavras delas.
  for (let i = 0; out.length < n && past.some((x) => i < x.vocabulary.length); i++)
    for (const x of past) { const v = x.vocabulary[i]; if (v && out.length < n && !now.has(v.term) && !out.some((o) => o.term === v.term)) out.push(v) }
  return out
}

const forms = (s: string) => (s.replace(/’/g, "'").match(/\p{L}+(?:'\p{L}+)*(?:-\p{L}+)*/gu) ?? []).map((w) => w.toLowerCase())
const NAMES = 'tom ana julia leo lukas weber anna mark amy sam lucy emma paul sara lena maria lima london paris berlin münchen brazil brasilien lissabon lisbon são paulo'.split(' ')

/** O exemplo só aparece quando todas as palavras dele já foram ensinadas. */
export function readyExample(l: Lesson, term: string): VocabItem | undefined {
  const v = l.vocabulary.find((x) => x.term === term && x.example)
  if (!v) return undefined
  const known = new Set(NAMES)
  for (const x of lessonsFor(l.language)) {
    for (const w of wordsOf(x)) {
      forms(w.term).forEach((f) => known.add(f))
      if (x.id === l.id && w.term === term) return forms(v.example).every((f) => known.has(f)) ? v : undefined
    }
  }
  return undefined
}
