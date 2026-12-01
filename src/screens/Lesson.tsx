import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Volume2, Turtle, Eye, EyeOff, RefreshCw, XCircle, CheckCircle2 } from '../components/icons'
import { db, recordStudyDay } from '../lib/db'
import { exercisesOf, getLesson, getWeek, glossOf, isExercise, lessonsFor } from '../lib/content'
import { ensureCards } from '../lib/srs'
import { speak, speakAll } from '../lib/tts'
import { todayISO } from '../lib/dates'
import { pendingFixes, resumeIndex, screenKeys } from '../lib/course'
import type { DialogueStep, Exercise, LearnStep, Lesson, ReadingStep, Step, WordsStep } from '../lib/types'
import { Button, Card, Notice, Screen, Spinner } from '../components/ui'
import { Opening, PhaseHead, Warmup } from '../components/Opening'
import { phaseOf, phrasesOf, readyExample, warmup, wordsOf } from '../lib/intro'
import { Say, NoVoiceNotice, useVoice } from '../components/Say'
import { ExerciseStep } from '../components/exercises/ExerciseRunner'
import { Finale } from '../components/Celebrate'
import { resetStreak } from '../lib/streak'
import { studyStats } from '../lib/study'
import { Speak } from '../components/Speak'
import { Mascot } from '../components/mascots/Mascots'
import { Coach } from '../components/mascots/Coach'
import { Scene } from '../components/Scene'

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
  // Abertura e aquecimento vêm antes da primeira tela.
  const [stage, setStage] = useState<'open' | 'warm' | 'run'>('open')
  const all = useLiveQuery(() => db.completions.where('enrollmentId').equals(eid).toArray(), [eid])

  useEffect(() => { resetStreak() }, [])

  useEffect(() => { top.current?.focus() }, [chosen])

  if (!lesson) return <Screen title="Aula" back="/"><Notice kind="warn">Aula não encontrada.</Notice></Screen>
  if (completion === undefined || !all) return <Spinner />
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
          <Scene unit={week?.number ?? 1} guide="zeca" mood="cheer" height={360} className="rounded-3xl">
            <p className="text-2xl font-bold leading-tight display">{lesson.title}</p>
            <p className="mt-1">Aula concluída! As palavras foram para a revisão.</p>
          </Scene>
          <Recap lesson={lesson} />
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
  if (stage === 'open') {
    const warm = warmup(lesson, all)
    return <Opening lesson={lesson} unit={week?.number ?? 1} done={Math.min(idx, screens.length - 1)} total={screens.length} onStart={() => { window.scrollTo({ top: 0 }); setStage(idx === 0 && warm.length ? 'warm' : 'run') }} />
  }
  if (stage === 'warm') return <Warmup lesson={lesson} items={warmup(lesson, all)} onDone={() => setStage('run')} />
  const step = current.step
  return (
    <Screen back="/" className="lesson" head={<><h1 className="sr-only">{lesson.title}</h1><PhaseHead phase={fixing ? 'Corrigir' : phaseOf(step)} value={fixing ? 1 : idx / screens.length} name={`Tela ${Math.min(idx + 1, screens.length)} de ${screens.length}`} /></>}>
      {fixing && <div className="mb-2"><Coach who="bia" mood="calm"><p className="font-semibold">Hora de corrigir: {toFix.length === 1 ? 'falta 1' : `faltam ${toFix.length}`}.</p></Coach></div>}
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

/** A frase aparece sozinha; a pessoa tenta entender antes de ver a tradução e o porquê. */
function LearnCard({ step, lesson, onNext }: { step: LearnStep; lesson: Lesson; onNext: () => void }) {
  const lang = lesson.language
  const [open, setOpen] = useState(false)
  useEffect(() => { void speak(step.text, lang, 0.9) }, [step.text, lang])
  return (
    <>
      <div className="stage">
        <p className={`stage-phrase ${step.text.length > 45 ? 'is-long' : ''}`} lang={lang}>{step.text}</p>
        <Say text={step.text} lang={lang} className="say-big" />
        {!open && <p className="stage-hint">Você já conhece estas palavras. Consegue entender?</p>}
        {open && (
          <div className="reveal" role="status">
            <p className="stage-pt">{step.translation}</p>
            {step.rule && <div className="aha"><b>Repare</b><p>{step.rule}</p></div>}
            {step.avoid && (
              <div className="aha">
                <p className="flex items-center gap-2"><XCircle size={20} style={{ color: 'var(--err)', flex: 'none' }} aria-label="Errado" /><span lang={lang} style={{ textDecoration: 'line-through' }}>{step.avoid.wrong}</span></p>
                <p className="flex items-center gap-2"><CheckCircle2 size={20} style={{ color: 'var(--ok)', flex: 'none' }} aria-label="Certo" /><b lang={lang}>{step.avoid.right}</b></p>
              </div>
            )}
            <Speak text={step.text} lang={lang} />
          </div>
        )}
      </div>
      <div className="dock">{open ? <Button block className="btn-big" onClick={onNext}>Continuar</Button> : <Button block className="btn-big" onClick={() => setOpen(true)}>Ver o que significa</Button>}</div>
    </>
  )
}

function DialogueCard({ step, lesson, onNext }: { step: DialogueStep; lesson: Lesson; onNext: () => void }) {
  const [show, setShow] = useState(false)
  const [n, setN] = useState(1)
  const end = useRef<HTMLLIElement>(null)
  useEffect(() => { void speak(step.lines[n - 1].text, lesson.language, 0.95); if (n > 1) end.current?.scrollIntoView({ block: 'center' }) }, [n, step, lesson.language])
  const whole = n >= step.lines.length
  const lang = lesson.language
  const has = useVoice(lang)
  const lines = step.lines.map((l) => l.text)
  const speakers = [...new Set(step.lines.map((l) => l.speaker))]
  return (
    <div className="grid gap-3 fade-in">
      <h2 className="text-2xl">{speakers.join(' e ')} {speakers.length > 1 ? 'estão conversando' : 'está falando'}</h2>
      <div className="flex gap-2 flex-wrap items-center">
        {has && whole && <Button variant="secondary" size="sm" icon={<Volume2 size={16} />} onClick={() => speakAll(lines, lang, 1)}>Ouvir</Button>}
        {has && whole && <Button variant="secondary" size="sm" icon={<Turtle size={16} />} onClick={() => speakAll(lines, lang, 0.8)}>Devagar</Button>}
        <Button variant="ghost" size="sm" icon={show ? <EyeOff size={16} /> : <Eye size={16} />} onClick={() => setShow(!show)}>{show ? 'Esconder tradução' : 'Tradução'}</Button>
      </div>
      <ol className="grid gap-2">
        {step.lines.slice(0, n).map((l, i) => (
          <li key={i} ref={i === n - 1 ? end : undefined} className={`bubble ${speakers.indexOf(l.speaker) % 2 === 1 ? 'bubble-r' : 'bubble-l'}`}>
            <p className="text-xs muted mb-0.5">{l.speaker}</p>
            <p className="text-lg leading-snug flex items-start gap-1" lang={lang}>{l.text} <Say text={l.text} lang={lang} className="shrink-0 -my-1" /></p>
            {show && <p className="text-sm muted mt-0.5">{l.translation}</p>}
          </li>
        ))}
      </ol>
      <div className="dock">{whole ? <Button onClick={onNext} block className="btn-big">Continuar</Button> : <Button onClick={() => setN(n + 1)} block className="btn-big">Próxima fala</Button>}</div>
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
              <p className="text-lg leading-relaxed" lang={lang}>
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
      <div className="dock"><Button onClick={onNext} block className="btn-big">Continuar</Button></div>
    </div>
  )
}

/** Uma palavra por vez: ouvir, arriscar um palpite, descobrir. */
function WordsCard({ step, lesson, onNext }: { step: WordsStep; lesson: Lesson; onNext: () => void }) {
  const lang = lesson.language
  const [i, setI] = useState(0)
  const [open, setOpen] = useState(false)
  const w = step.items[i]
  const last = i + 1 >= step.items.length
  const ex = open ? readyExample(lesson, w.term) : undefined
  useEffect(() => { void speak(w.term, lang, 0.9) }, [w.term, lang])
  return (
    <>
      <div className="stage" key={w.term}>
        <Mascot id="tico" mood={open ? 'cheer' : 'think'} size={104} decorative />
        {step.items.length > 1 && <p className="muted">Palavra {i + 1} de {step.items.length}</p>}
        <p className="stage-term" lang={lang}>{w.term}</p>
        <Say text={w.term} lang={lang} className="say-big" />
        {open ? (
          <div className="reveal" role="status">
            <p className="stage-pt">{w.translation}</p>
            {ex && <p className="stage-ex"><span lang={lang}>{ex.example}</span> <Say text={ex.example} lang={lang} /><small>{ex.exampleTranslation}</small></p>}
          </div>
        ) : <p className="stage-hint">Ouça e repita. O que será que significa?</p>}
      </div>
      <div className="dock">
        {!open ? <Button block className="btn-big" onClick={() => setOpen(true)}>Descobrir</Button>
          : last ? <Button block className="btn-big" onClick={onNext}>Continuar</Button>
            : <Button block className="btn-big" onClick={() => { setI(i + 1); setOpen(false) }}>Próxima palavra</Button>}
      </div>
    </>
  )
}

/** O fechamento: não quantos pontos, e sim o que a pessoa já sabe dizer. */
function Recap({ lesson }: { lesson: Lesson }) {
  const list = phrasesOf(lesson).length ? phrasesOf(lesson).map((p) => ({ text: p.text, tr: p.translation })) : wordsOf(lesson).map((w) => ({ text: w.term, tr: w.translation }))
  if (!list.length) return null
  return (
    <section>
      <h2 className="text-2xl mb-2">Agora você sabe dizer</h2>
      <ul className="word-list">
        {list.map((x) => <li key={x.text} className="word-row"><Say text={x.text} lang={lesson.language} className="shrink-0" /><span><b className="word-term" lang={lesson.language}>{x.text}</b><span className="block muted">{x.tr}</span></span></li>)}
      </ul>
    </section>
  )
}
