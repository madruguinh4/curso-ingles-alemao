import { useState } from 'react'
import { ArrowRight } from '../icons'
import { Coach } from '../mascots/Coach'
import { db, recordStudyDay } from '../../lib/db'
import { todayISO } from '../../lib/dates'
import type { Exercise, Language, Skill } from '../../lib/types'
import { SKILL_NAMES } from '../../lib/types'
import { Button, ProgressBar } from '../ui'
import { Md } from '../Md'
import { ChoiceEx } from './Choice'
import { GapEx } from './Gap'
import { OrderEx } from './Order'
import { TransformEx } from './Transform'
import { DictationEx } from './Dictation'
import { HitSheet } from '../Celebrate'
import { countHit } from '../../lib/streak'
import { ErrorNotice, reasonsFor } from './ErrorNotice'
import { ChatEx } from './Chat'
import { ListenEx } from './Listen'
import { MatchEx } from './Match'
import { FreeEx } from './Free'

// Um exercício por vez. A PRIMEIRA tentativa vira evidência (attempt) e, se
// errada, entra no histórico de erros com o motivo. A correção fica para o
// fim da lição (mode 'fix'), depois de ver o motivo e um exemplo.

export interface ExerciseResult { exerciseId: string; skill: Skill; correct: boolean }
export interface SubmitInfo { given: string; correct: boolean; expected: string; skill?: Skill; missed?: { term: string; translation: string; picked: string }[]; unchecked?: string[] }

export function ExerciseStep({ ex, lang, enrollmentId, lessonId, mode, last, onDone }: {
  ex: Exercise
  lang: Language
  enrollmentId: number
  lessonId: string
  /** 'fix': segunda chance de um erro — não conta de novo como tentativa nem como erro */
  mode: 'lesson' | 'assessment' | 'fix' | 'probe'
  /** muda o rótulo do botão final para "Concluir" */
  last?: boolean
  onDone: (result: ExerciseResult) => void
}) {
  const [feedback, setFeedback] = useState<SubmitInfo | null>(null)
  const [streak, setStreak] = useState(0)
  const [first, setFirst] = useState<ExerciseResult | null>(null)
  const [logged, setLogged] = useState<{ attempt?: number; error?: number }>({})

  async function submit(info: SubmitInfo) {
    const skill = info.skill ?? ex.skill
    const at = new Date().toISOString()
    const ids: typeof logged = {}
    if (mode !== 'fix' && mode !== 'probe') ids.attempt = await db.attempts.add({ enrollmentId, lessonId, exerciseId: ex.id, skill, correct: info.correct, answer: info.given, at })
    if (!info.correct && mode !== 'fix' && mode !== 'probe') {
      const prompt = 'prompt' in ex ? ex.prompt : 'text' in ex ? 'Ditado' : ''
      const explanation = [...reasonsFor(ex, info, lang), ...('explanation' in ex && ex.type !== 'match' ? [ex.explanation] : [])].join(' ')
      ids.error = await db.errors.add({ enrollmentId, lessonId, exerciseId: ex.id, prompt, given: info.given, expected: info.expected, explanation, at })
    }
    if (mode !== 'probe') await recordStudyDay(enrollmentId, todayISO())
    setLogged(ids)
    setFirst({ exerciseId: ex.id, skill, correct: info.correct })
    setStreak(countHit(info.correct))
    setFeedback(info)
  }

  // Uma frase inteira tem mais de um jeito certo: o aluno pode dizer que o dele também vale.
  async function accept() {
    if (logged.attempt) await db.attempts.update(logged.attempt, { correct: true })
    if (logged.error) await db.errors.delete(logged.error)
    onDone({ ...first!, correct: true })
  }

  const key = ex.id
  const props = { lang, disabled: !!feedback, onSubmit: submit }
  return (
    <div className="grid gap-3">
      {ex.type === 'choice' && <ChoiceEx key={key} {...props} ex={ex} />}
      {ex.type === 'gap' && <GapEx key={key} {...props} ex={ex} />}
      {ex.type === 'order' && <OrderEx key={key} {...props} ex={ex} />}
      {ex.type === 'transform' && <TransformEx key={key} {...props} ex={ex} />}
      {ex.type === 'dictation' && <DictationEx key={key} {...props} ex={ex} />}
      {ex.type === 'listen' && <ListenEx key={key} {...props} ex={ex} />}
      {ex.type === 'chat' && <ChatEx key={key} {...props} ex={ex} />}
      {ex.type === 'match' && <MatchEx key={key} {...props} ex={ex} />}
      {ex.type === 'free' && <FreeEx key={key} {...props} ex={ex} />}

      {feedback?.correct && ex.type !== 'free' && mode !== 'assessment' && (
        <HitSheet streak={streak} actions={<Button block autoFocus onClick={() => onDone(first!)} icon={<ArrowRight size={18} />}>{last ? 'Concluir' : 'Continuar'}</Button>}>
          {ex.type === 'listen' ? <p><b>{ex.text}</b> = {ex.options[ex.answer]}</p> : ex.type !== 'match' && <Md block text={ex.explanation} />}
        </HitSheet>
      )}
      {feedback && (!feedback.correct || ex.type === 'free' || mode === 'assessment') && (
        <div className="grid gap-3" role="status">
          {ex.type === 'free' ? (
            <Coach who="rafa" mood={feedback.correct ? 'cheer' : 'calm'} tone={feedback.correct ? 'ok' : undefined}>
              <p className="font-bold">{feedback.correct ? 'Boa! Registrado.' : 'Registrado. Compare com o exemplo.'}</p>
              {!!feedback.unchecked?.length && <div className="mt-1"><p className="text-sm font-semibold">O que faltou</p><ul className="list-disc pl-5">{feedback.unchecked.map((u) => <li key={u}>{u}</li>)}</ul></div>}
              {!feedback.correct && <div className="mt-1"><p className="text-sm font-semibold">Exemplo</p><p className="whitespace-pre-line">{feedback.expected}</p></div>}
            </Coach>
          ) : feedback.correct ? (
            <Coach who="zeca" mood="cheer" tone="ok">
              <p className="font-bold">Certo!</p>
              {'explanation' in ex && ex.type !== 'match' && <Md block className="text-sm" text={ex.explanation} />}
            </Coach>
          ) : (
            <ErrorNotice ex={ex} info={feedback} lang={lang} later={mode === 'lesson'} />
          )}
          <div className="h-24" aria-hidden="true" />
          <div className="dock dock-acts">
            <Button onClick={() => onDone(first!)} icon={<ArrowRight size={16} />}>{mode === 'fix' && !feedback.correct ? 'Corrigir depois' : last ? 'Concluir' : 'Continuar'}</Button>
            {!feedback.correct && ex.type === 'transform' && mode !== 'assessment' && mode !== 'probe' && <Button variant="ghost" onClick={accept}>A minha também serve</Button>}
            {!feedback.correct && mode === 'fix' && <Button variant="ghost" onClick={() => onDone({ ...first!, correct: true })}>Seguir assim mesmo</Button>}
          </div>
        </div>
      )}
    </div>
  )
}

/** Lista de exercícios com barra de progresso (verificação da semana). */
export function ExerciseRunner({ exercises, lang, enrollmentId, lessonId, lessonIdOf, mode, onFinish }: {
  exercises: Exercise[]
  lang: Language
  enrollmentId: number
  lessonId: string
  /** Na verificação semanal os exercícios vêm de várias aulas. */
  lessonIdOf?: (ex: Exercise) => string
  mode: 'lesson' | 'assessment' | 'probe'
  onFinish: (results: ExerciseResult[]) => void
}) {
  const [idx, setIdx] = useState(0)
  const [results, setResults] = useState<ExerciseResult[]>([])
  const ex = exercises[idx]
  if (!ex) return null

  function done(r: ExerciseResult) {
    const all = [...results, r]
    setResults(all)
    if (idx + 1 >= exercises.length) onFinish(all)
    else setIdx(idx + 1)
  }

  return (
    <div className="grid gap-3">
      <ProgressBar value={idx / exercises.length} label={`${idx + 1} de ${exercises.length} · ${SKILL_NAMES[ex.skill]}`} />
      <ExerciseStep key={ex.id} ex={ex} lang={lang} enrollmentId={enrollmentId} lessonId={lessonIdOf?.(ex) ?? lessonId} mode={mode} last={idx + 1 >= exercises.length} onDone={done} />
    </div>
  )
}
