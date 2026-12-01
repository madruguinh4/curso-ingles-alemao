import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Volume2, Turtle, Eye, EyeOff, RefreshCw, XCircle, CheckCircle2 } from 'lucide-react'
import { db, recordStudyDay } from '../lib/db'
import { exercisesOf, getLesson, getWeek, glossOf, isExercise, lessonsFor } from '../lib/content'
import { ensureCards } from '../lib/srs'
import { speakAll } from '../lib/tts'
import { todayISO } from '../lib/dates'
import { pendingFixes, resumeIndex, screenKeys } from '../lib/course'
import type { DialogueStep, Exercise, LearnStep, Lesson, ReadingStep, Step, WordsStep } from '../lib/types'
import { Button, Card, Notice, ProgressBar, Screen, Spinner } from '../components/ui'
import { Say, NoVoiceNotice, useVoice } from '../components/Say'
import { ExerciseStep } from '../components/exercises/ExerciseRunner'
import { Finale } from '../components/Celebrate'
import { resetStreak } from '../lib/streak'
import { studyStats } from '../lib/study'
import { Speak } from '../components/Speak'
import { Coach } from '../components/mascots/Coach'
import { Mascot } from '../components/mascots/Mascots'

// Aula em telas curtas, uma ideia por tela: cartões "aprender" intercalados
// com exercícios, o diálogo inteiro no fim e a produção. Cada tela concluída
// é gravada (s0, s1… e "production"); a aula fica concluída com todas feitas.

type Screenful = { key: string; step: Step }

const screensOf = (l: Lesson): Screenful[] => {
  const keys = screenKeys(l)
  return [...l.steps, l.production].map((step, i) => ({ key: keys[i], step }))
}

/** Uma instância por aula: ir de uma aula a outra não herda o estado da anterior. */
export function LessonScreen() {
  const { enrollmentId, lessonId } = useParams()
  return <LessonRun key={`${enrollmentId}-${lessonId}`} />
}

function LessonRun() {
  const { enrollmentId, lessonId } = useParams()
  const eid = Number(enrollmentId)
  const lesson = getLesson(lessonId ?? '')
  const completion = useLiveQuery(() => db.completions.where('[enrollmentId+lessonId]').equals([eid, lessonId ?? '']).first().then((c) => c ?? null), [eid, lessonId])
  const [chosen, setIdx] = useState<number | null>(null)
  const [finished, setFinished] = useState(false)
  const [round, setRound] = useState(0)
  const [startedAt] = useState(() => new Date().toISOString())
  // Erros desta sessão, para a Bia rever no fim (um por exercício).
  const sessionErrors = useLiveQuery(
    () => db.errors.where('lessonId').equals(lessonId ?? '').filter((e) => e.enrollmentId === eid && e.at >= startedAt).toArray(),
    [eid, lessonId, startedAt],
  )
  const top = useRef<HTMLDivElement>(null)
  const days = useLiveQuery(() => db.studyDays.where('enrollmentId').equals(eid).toArray(), [eid])
  const [party, setParty] = useState(true)

  useEffect(() => { resetStreak() }, [])

  useEffect(() => { top.current?.focus() }, [chosen])

  if (!lesson) return <Screen title="Aula" back="/"><Notice kind="warn">Aula não encontrada.</Notice></Screen>
  if (completion === undefined) return <Spinner />
  const screens = screensOf(lesson)
  // Até o aluno avançar, retoma na primeira tela ainda não feita.
  const idx = chosen ?? resumeIndex(lesson, completion)
  const week = getWeek(lesson.weekId)
  // Depois da última tela voltam os exercícios errados, um por vez.
  const fixing = idx >= screens.length
  const toFix = fixing ? pendingFixes(lesson, completion?.blocksDone ?? []) : []
  // Errou de novo: vai para o fim da fila, até acertar.
  const fixKey = toFix[round % Math.max(1, toFix.length)]
  const current = fixing ? screens.find((s) => s.key === fixKey) : screens[idx]

  async function markDone(key: string, correct = true) {
    const existing = await db.completions.where('[enrollmentId+lessonId]').equals([eid, lesson!.id]).first()
    const wasSkipped = !!existing?.skipped
    const before = wasSkipped ? [] : existing?.blocksDone ?? []
    const added = fixing ? (correct ? [`fix:${key}`] : []) : correct ? [key] : [key, `err:${key}`]
    // Errar de novo ao refazer a aula reabre o conserto.
    const kept = fixing || correct ? before : before.filter((b) => b !== `fix:${key}`)
    const blocksDone = Array.from(new Set([...kept, ...added]))
    const pending = pendingFixes(lesson!, blocksDone).length
    const complete = screens.every((s) => blocksDone.includes(s.key)) && !pending
    const prevDone = wasSkipped ? null : existing?.completedAt ?? null
    const row = { enrollmentId: eid, lessonId: lesson!.id, blocksDone, completedAt: complete ? prevDone ?? new Date().toISOString() : prevDone, skipped: false }
    if (existing?.id) await db.completions.update(existing.id, row)
    else await db.completions.add(row)
    await recordStudyDay(eid, todayISO())
    if (complete) await ensureCards(eid, lesson!.vocabulary.map((v) => v.id))
    return pending
  }

  async function next(correct = true) {
    if (!current) return
    const pending = await markDone(current.key, correct)
    if (idx + 1 >= screens.length && !pending) setFinished(true)
    else { if (fixing && !correct) setRound(round + 1); setIdx(fixing ? idx : idx + 1); window.scrollTo({ top: 0 }) }
  }

  if (finished) {
    const list = lessonsFor(lesson.language)
    const following = list[list.findIndex((l) => l.id === lesson.id) + 1]
    const wrong = screens.filter((s) => isExercise(s.step) && s.step.type !== 'free' && completion?.blocksDone.includes(`err:${s.key}`)).length
    const facts = { total: exercisesOf(lesson).length, wrong, words: lesson.vocabulary.length, days: studyStats((days ?? []).map((d) => d.date), todayISO()).currentStreak }
    return (
      <Screen title="Aula concluída" back="/">
        {party && days && <Finale title={lesson.title} facts={facts} nextTo={following && `/lesson/${eid}/${following.id}`} onClose={() => setParty(false)} />}
        <div className="grid gap-4">
          <div className="hero fade-in text-center">
            <Mascot id="zeca" mood="cheer" size={96} className="mx-auto" decorative />
            <p className="text-xl font-bold mt-2">{lesson.title}</p>
            <p className="mt-1 text-sm opacity-90">Aula concluída! As palavras foram para a revisão.</p>
          </div>
          {!!sessionErrors?.length && (
            <Coach who="bia" mood="calm">
              <p className="font-semibold">Vale rever:</p>
              <ul className="grid gap-2 mt-1 text-sm">
                {[...new Map(sessionErrors.map((e) => [e.exerciseId, e])).values()].map((e) => (
                  <li key={e.id}><span style={{ textDecoration: 'line-through' }}>{e.given}</span> → <b>{e.expected}</b>{e.explanation && <span className="block muted">{e.explanation}</span>}</li>
                ))}
              </ul>
            </Coach>
          )}
          <Button to={`/review/${eid}`} block icon={<RefreshCw size={18} />}>Revisar agora</Button>
          <Button variant="secondary" to="/" block>Voltar ao início</Button>
          {!!lesson.sources?.length && <p className="text-xs muted text-center">Frases: Tatoeba, CC BY 2.0 FR ({lesson.sources.map((n, i) => <span key={n}>{i > 0 && ', '}<a className="underline" href={`https://tatoeba.org/sentences/show/${n}`}>{n}</a></span>)})</p>}
          {lesson.source && <a className="text-xs muted text-center underline" href={lesson.source}>Frase do ditado: Tatoeba, CC BY 2.0 FR</a>}
        </div>
      </Screen>
    )
  }

  if (!current) return <Spinner />
  const step = current.step
  return (
    <Screen title={lesson.title} back="/" subtitle={`${week ? `Unidade ${week.number} · ` : ''}${lesson.objective}`}>
      {fixing
        ? <div className="mb-2"><Coach who="bia" mood="calm"><p className="font-semibold">Hora de corrigir: {toFix.length === 1 ? 'falta 1' : `faltam ${toFix.length}`}.</p></Coach></div>
        : <ProgressBar value={idx / screens.length} label={`${idx + 1} de ${screens.length}`} />}
      {idx === 0 && <NoVoiceNotice lang={lesson.language} />}
      {completion?.skipped && idx === 0 && <div className="mb-3"><Notice kind="warn">Você marcou esta aula como “já sei”. Fazer de novo também vale.</Notice></div>}
      <div ref={top} tabIndex={-1} className="outline-none mt-2">
        {step.type === 'learn' && <LearnCard key={current.key} step={step} lesson={lesson} onNext={() => next()} />}
        {step.type === 'dialogue' && <DialogueCard key={current.key} step={step} lesson={lesson} onNext={() => next()} />}
        {step.type === 'words' && <WordsCard key={current.key} step={step} lesson={lesson} onNext={() => next()} />}
        {step.type === 'reading' && <ReadingCard key={current.key} step={step} lesson={lesson} onNext={() => next()} />}
        {isExercise(step) && (
          <ExerciseStep key={`${fixing ? `fix${round}-` : ''}${current.key}`} ex={step as Exercise} lang={lesson.language} enrollmentId={eid} lessonId={lesson.id} mode={fixing ? 'fix' : 'lesson'} last={!fixing && idx + 1 >= screens.length} onDone={(r) => next(r.correct || step.type === 'free')} />
        )}
      </div>
    </Screen>
  )
}

function LearnCard({ step, lesson, onNext }: { step: LearnStep; lesson: Lesson; onNext: () => void }) {
  return (
    <div className="grid gap-3 fade-in">
      <Card className="text-center">
        <p className="text-2xl font-bold leading-snug">{step.text} <Say text={step.text} lang={lesson.language} /></p>
        <p className="muted mt-2">{step.translation}</p>
      </Card>
      {step.rule && <Coach who="tico"><p className="font-semibold">{step.rule}</p></Coach>}
      {step.avoid && (
        <div className="card-flat grid gap-1">
          <p className="flex items-center gap-2"><XCircle size={18} style={{ color: 'var(--err)' }} aria-label="Errado" /><span style={{ textDecoration: 'line-through' }}>{step.avoid.wrong}</span></p>
          <p className="flex items-center gap-2"><CheckCircle2 size={18} style={{ color: 'var(--ok)' }} aria-label="Certo" /><b>{step.avoid.right}</b></p>
        </div>
      )}
      <Speak text={step.text} lang={lesson.language} />
      <Button onClick={onNext} block>Continuar</Button>
    </div>
  )
}

function DialogueCard({ step, lesson, onNext }: { step: DialogueStep; lesson: Lesson; onNext: () => void }) {
  const [show, setShow] = useState(false)
  const lang = lesson.language
  const has = useVoice(lang)
  const lines = step.lines.map((l) => l.text)
  const speakers = [...new Set(step.lines.map((l) => l.speaker))]
  return (
    <div className="grid gap-3 fade-in">
      <Coach who="lu"><h2 className="font-bold">Agora a conversa inteira</h2><p className="text-sm">Ouça e acompanhe.</p></Coach>
      <div className="flex gap-2 flex-wrap items-center">
        {has && <Button variant="secondary" size="sm" icon={<Volume2 size={16} />} onClick={() => speakAll(lines, lang, 1)}>Ouvir</Button>}
        {has && <Button variant="secondary" size="sm" icon={<Turtle size={16} />} onClick={() => speakAll(lines, lang, 0.8)}>Devagar</Button>}
        <Button variant="ghost" size="sm" icon={show ? <EyeOff size={16} /> : <Eye size={16} />} onClick={() => setShow(!show)}>{show ? 'Esconder tradução' : 'Tradução'}</Button>
      </div>
      <ol className="grid gap-2">
        {step.lines.map((l, i) => (
          <li key={i} className={`bubble ${speakers.indexOf(l.speaker) % 2 === 1 ? 'bubble-r' : 'bubble-l'}`}>
            <p className="text-xs muted mb-0.5">{l.speaker}</p>
            <p className="text-lg leading-snug flex items-start gap-1">{l.text} <Say text={l.text} lang={lang} className="shrink-0 -my-1" /></p>
            {show && <p className="text-sm muted mt-0.5">{l.translation}</p>}
          </li>
        ))}
      </ol>
      <Button onClick={onNext} block>Continuar</Button>
    </div>
  )
}

function ReadingCard({ step, lesson, onNext }: { step: ReadingStep; lesson: Lesson; onNext: () => void }) {
  const [open, setOpen] = useState<number | null>(null)
  const [word, setWord] = useState<{ i: number; w: string; tr?: string }>()
  const lang = lesson.language
  const has = useVoice(lang)
  return (
    <div className="grid gap-3 fade-in">
      <Coach who="tico"><h2 className="font-bold">Leia o texto</h2><p className="text-sm">Tente entender. Se travar, toque na palavra; em último caso, traduza a frase.</p></Coach>
      {has && <div><Button variant="secondary" size="sm" icon={<Volume2 size={16} />} onClick={() => speakAll(step.sentences.map((s) => s.text), lang, 1)}>Ouvir</Button></div>}
      <Card>
        <h3 className="font-bold mb-2">{step.title}</h3>
        <ul className="grid gap-1">
          {step.sentences.map((s, i) => (
            <li key={s.text}>
              <p className="text-lg leading-relaxed">
                {s.text.split(/(\s+)/).map((t, j) => {
                  const w = t.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '')
                  if (!w) return t
                  return <button key={j} type="button" className={`word ${word?.i === i && word.w === w ? 'word-on' : ''}`} onClick={() => setWord({ i, w, tr: glossOf(lang, w.toLowerCase().replace(/ß/g, 'ss')) })}>{t}</button>
                })}
                {' '}<button type="button" className="text-sm underline muted" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>{open === i ? 'esconder' : 'traduzir'}</button>
              </p>
              {word?.i === i && <p className="text-sm" role="status"><b>{word.w}</b> {word.tr ? `= ${word.tr}` : '(nome ou expressão)'}</p>}
              {open === i && <p className="text-sm muted mb-1">{s.translation}</p>}
            </li>
          ))}
        </ul>
      </Card>
      <Button onClick={onNext} block>Continuar</Button>
    </div>
  )
}

function WordsCard({ step, lesson, onNext }: { step: WordsStep; lesson: Lesson; onNext: () => void }) {
  return (
    <div className="grid gap-3 fade-in">
      <Coach who="tico"><h2 className="font-bold">Palavras novas</h2><p className="text-sm">Ouça e repita. Você vai usar já já.</p></Coach>
      <ul className="grid gap-2">
        {step.items.map((w) => (
          <li key={w.term} className="card-flat flex items-center gap-3">
            <Say text={w.term} lang={lesson.language} className="shrink-0" />
            <span><b className="text-lg">{w.term}</b><span className="block muted">{w.translation}</span></span>
          </li>
        ))}
      </ul>
      <Button onClick={onNext} block>Continuar</Button>
    </div>
  )
}
