import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { currentCompletions, lessonStatus, lessonsBefore } from '../lib/course'
import { exercisesOf, getLesson } from '../lib/content'
import { RECALL_ID } from '../lib/schema'
import { skipBefore, skipLesson } from '../lib/skip'
import { useActiveEnrollment } from '../state/useEnrollments'
import { ExerciseRunner } from '../components/exercises/ExerciseRunner'
import { Coach } from '../components/mascots/Coach'
import { Button, Notice, Screen, Spinner } from '../components/ui'

const PASS = 0.8

/** Pular só com prova: sem isso, "já sei" deixaria a pessoa usar palavras que nunca aprendeu. */
export function SkipTest() {
  const { enrollmentId, target = '' } = useParams()
  const { enrollment: e, loading } = useActiveEnrollment(enrollmentId)
  const eid = e?.id ?? -1
  const completions = useLiveQuery(() => currentCompletions(eid), [eid])
  const nav = useNavigate()
  const [score, setScore] = useState<{ ok: number; total: number }>()
  const unit = /^u\d+$/.test(target) ? Number(target.slice(1)) : null
  const ready = !!e && !!completions

  // Sorteio feito uma vez, ao abrir: as aulas pendentes que seriam puladas.
  const exercises = useMemo(() => {
    if (!ready) return []
    const lessons = (unit ? lessonsBefore(e.language, unit) : [getLesson(target)]).filter((l) => !!l).filter((l) => !unit || ['todo', 'progress'].includes(lessonStatus(l.id, completions)))
    const pool = lessons.map((l) => exercisesOf(l).filter((x) => !RECALL_ID.test(x.id) && x.type !== 'match' && x.type !== 'chat')).filter((p) => p.length)
    const size = unit ? Math.min(20, Math.max(8, pool.length)) : 6
    return Array.from({ length: size }, (_, i) => {
      const p = pool[Math.floor((i * pool.length) / size)]
      return p?.[(i * 5 + 1) % p.length]
    }).filter((x, i, a) => x && a.indexOf(x) === i)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, target])

  if (loading || !e || !completions) return <Spinner />
  if (!exercises.length) return <Screen title="Já sei isso" back="/"><Notice>Não há nada para pular aqui.</Notice></Screen>

  if (score) {
    const pass = score.ok / score.total >= PASS
    return (
      <Screen title="Já sei isso" back="/">
        <div className="grid gap-4">
          <Coach who={pass ? 'zeca' : 'bia'} mood={pass ? 'cheer' : 'calm'} tone={pass ? 'ok' : undefined}>
            <p className="font-bold">{score.ok} de {score.total} certas.</p>
            <p>{pass ? 'Pode pular: você sabe mesmo.' : 'Melhor fazer a aula: tem palavra nova aí que vai fazer falta depois.'}</p>
          </Coach>
          {pass
            ? <Button block onClick={async () => { if (unit) await skipBefore(eid, e.language, unit); else await skipLesson(eid, target); nav('/', { replace: true }) }}>Pular</Button>
            : <Button block to={unit ? '/' : `/lesson/${eid}/${target}`}>{unit ? 'Voltar ao início' : 'Fazer a aula'}</Button>}
        </div>
      </Screen>
    )
  }
  return (
    <Screen title="Já sei isso" back="/" subtitle="Acerte 80% e pule.">
      <ExerciseRunner exercises={exercises} lang={e.language} enrollmentId={eid} lessonId={unit ? `skip-u${unit}` : target} mode="probe" onFinish={(r) => setScore({ ok: r.filter((x) => x.correct).length, total: r.length })} />
    </Screen>
  )
}
