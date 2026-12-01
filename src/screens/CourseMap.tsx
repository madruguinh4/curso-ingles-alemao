import { useParams, Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { CheckCircle2, CircleDot, Circle, Construction, Award, FastForward, SkipForward, Undo2 } from '../components/icons'
import { db } from '../lib/db'
import { MONTH_TITLES, TOTAL_MONTHS, TOTAL_WEEKS, weeksFor } from '../content/curriculum'
import { contentStats, lessonsForWeek } from '../lib/content'
import { demonstratedObjectives } from '../lib/progress'
import { currentCompletions, currentWeek, lessonStatus, lessonsBefore } from '../lib/course'
import { unskipLesson } from '../lib/skip'
import { LANGUAGE_NAMES } from '../lib/types'
import { useActiveEnrollment } from '../state/useEnrollments'
import { Scene } from '../components/Scene'
import { Button, Notice, Screen, Spinner } from '../components/ui'

export function CourseMap() {
  const { enrollmentId } = useParams()
  const { enrollment: e, loading } = useActiveEnrollment(enrollmentId)
  const eid = e?.id ?? -1
  const completions = useLiveQuery(() => currentCompletions(eid), [eid])
  const attempts = useLiveQuery(() => db.attempts.where('enrollmentId').equals(eid).toArray(), [eid])
  if (loading || !e || !completions || !attempts) return <Spinner />

  const lang = e.language
  const weeks = weeksFor(lang)
  const stats = contentStats(lang)
  const demonstrated = new Set(demonstratedObjectives(weeks, completions, attempts, lessonsForWeek).map((w) => w.id))
  const cw = currentWeek(lang, completions)
  const pendingBefore = (n: number) => lessonsBefore(lang, n).filter((l) => ['todo', 'progress'].includes(lessonStatus(l.id, completions))).length

  return (
    <Screen title={`Trilha de ${LANGUAGE_NAMES[lang]}`} subtitle={`${TOTAL_WEEKS} unidades · ${stats.lessons} aulas · A1, A2 e B1`}>
      <Notice>
        Nada fica bloqueado: abra qualquer aula, faça o teste para pular o que já sabe ou use <b>Começar daqui</b> em uma unidade.
      </Notice>
      <div className="mt-4">
        {Array.from({ length: TOTAL_MONTHS }, (_, i) => i + 1).map((m) => {
          const ws = weeks.filter((w) => w.month === m)
          return (
            <section key={m}>
              <h2 className="text-2xl mt-8 mb-3">{MONTH_TITLES[m]} <span className="muted">{ws[0]?.level}</span></h2>
              <ol className="grid gap-3">
                {ws.map((w) => {
                  const lessons = lessonsForWeek(w.id)
                  const before = pendingBefore(w.number)
                  return (
                    <li key={w.id}>
                      <details open={w.number === cw?.number} className="unit">
                      <summary>
                        <Scene unit={w.number} height={132}>
                          <h3 className="text-xl leading-tight">{w.number}. {w.title}</h3>
                          <p className="text-sm font-semibold mt-1 flex items-center gap-1">{demonstrated.has(w.id) ? <><Award size={16} /> objetivo demonstrado</> : `${lessons.filter((l) => lessonStatus(l.id, completions) === 'done').length} de ${lessons.length} aulas`}</p>
                        </Scene>
                      </summary>
                      <div className="p-4">
                      <p>{w.canDo}</p>
                      {lessons.length ? (
                        <>
                          <ul className="route mt-3">
                            {lessons.map((l) => {
                              const s = lessonStatus(l.id, completions)
                              const Icon = s === 'done' ? CheckCircle2 : s === 'progress' ? CircleDot : s === 'skipped' ? FastForward : Circle
                              return (
                                <li key={l.id} className="flex items-center gap-2">
                                  <Link to={`/lesson/${eid}/${l.id}`} className="stop grow">
                                    <span className={`pin pin-${s}`} role="img" aria-label={s === 'done' ? 'concluída' : s === 'progress' ? 'em andamento' : s === 'skipped' ? 'pulada' : 'pendente'}>{s !== 'todo' && <Icon size={18} />}</span>
                                    <span className={s === 'skipped' ? 'muted' : ''}>{l.title}</span>
                                  </Link>
                                  {s === 'todo' && <Button variant="ghost" size="sm" icon={<SkipForward size={14} />} to={`/skip/${eid}/${l.id}`} aria-label={`Pular ${l.title}`}>Já sei</Button>}
                                  {s === 'skipped' && <Button variant="ghost" size="sm" icon={<Undo2 size={14} />} onClick={() => unskipLesson(eid, l.id)} aria-label={`Refazer ${l.title}`}>Refazer</Button>}
                                </li>
                              )
                            })}
                          </ul>
                          {before > 0 && (
                            <Button variant="secondary" size="sm" className="mt-2" icon={<FastForward size={14} />} to={`/skip/${eid}/u${w.number}`}>
                              Começar daqui (pular {before} aula{before > 1 ? 's' : ''} anteriores)
                            </Button>
                          )}
                        </>
                      ) : (
                        <p className="text-sm mt-2"><span className="chip chip-warn"><Construction size={12} /> aulas em produção</span></p>
                      )}
                      </div>
                      </details>
                    </li>
                  )
                })}
              </ol>
            </section>
          )
        })}
      </div>
    </Screen>
  )
}
