import { Navigate, Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Play, ChevronRight, CheckCircle2, CircleDot, Circle, Languages, Flame } from '../components/icons'
import { db, type Enrollment } from '../lib/db'
import { dueCards } from '../lib/srs'
import { todayISO } from '../lib/dates'
import { getVocab, lessonsFor, contentStats } from '../lib/content'
import { currentCompletions, nextLesson, upcomingLessons, currentWeek, pendingAssessments, pendingCheckpoints, lessonStatus } from '../lib/course'
import { studyStats } from '../lib/study'
import { LANGUAGE_NAMES } from '../lib/types'
import { useActiveEnrollment } from '../state/useEnrollments'
import { useProfile } from '../state/useTheme'
import { Button, ProgressBar, Screen, SectionTitle, Spinner } from '../components/ui'
import { promise, shortTitle } from '../lib/intro'
import { Scene } from '../components/Scene'
import { Mascot } from '../components/mascots/Mascots'
import { StudyCalendar } from '../components/StudyCalendar'
import { RemindersInvite } from '../components/Reminders'

export function Home() {
  const { enrollment: e, all, loading } = useActiveEnrollment()
  const p = useProfile()
  if (loading) return <Spinner />
  if (!all?.length || !e) return <Navigate to="/welcome" replace />
  return (
    <Screen>
      <Today e={e} name={p.name} canSwitch={all.length > 1} />
    </Screen>
  )
}

function Today({ e, name, canSwitch }: { e: Enrollment; name: string; canSwitch: boolean }) {
  const eid = e.id!
  const today = todayISO()
  const completions = useLiveQuery(() => currentCompletions(eid), [eid])
  const due = useLiveQuery(() => dueCards(eid).then((c) => c.filter((x) => getVocab(x.vocabId))), [eid])
  const days = useLiveQuery(() => db.studyDays.where('enrollmentId').equals(eid).toArray(), [eid])
  const assessed = useLiveQuery(() => db.assessments.where('enrollmentId').equals(eid).toArray(), [eid])
  if (!completions || !due || !days || !assessed) return <Spinner />

  const lang = e.language
  const lessons = lessonsFor(lang)
  const stats = contentStats(lang)
  const next = nextLesson(lessons, completions)
  const week = currentWeek(lang, completions)
  const doneCount = completions.filter((c) => c.completedAt && !c.skipped).length
  const upcoming = upcomingLessons(lessons, completions, 5)
  const checks = pendingAssessments(lang, completions, assessed)
  const checkpoints = pendingCheckpoints(lang, completions, assessed)
  const study = studyStats(days.map((d) => d.date), today)
  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite'

  return (
    <div className="grid gap-4">
      <Scene unit={week?.number ?? 2} crew={!next} mood={study.studiedToday ? 'cheer' : 'happy'} height={340} className="bleed">
        <div className="flex items-center justify-between gap-2">
          <Link to="/language" className="sky-chip"><Languages size={18} /> {LANGUAGE_NAMES[lang]}<span className="sr-only">{canSwitch ? ': trocar' : ': adicionar idioma'}</span></Link>
          <span className="sky-chip"><Flame size={18} /> {study.currentStreak} dia{study.currentStreak === 1 ? '' : 's'}<span className="sr-only"> seguidos de estudo</span></span>
        </div>
        <h1 className="text-3xl leading-tight mt-4">{greet}{name ? `, ${name}` : ''}!</h1>
        {week && <p className="font-semibold mt-1">Unidade {week.number}: {week.title}</p>}
      </Scene>

      {next ? (
        <section className="sheet">
          <h2 className="text-3xl leading-tight">{shortTitle(next)}</h2>
          <p className="muted mt-2 text-lg leading-snug">{promise(next)}</p>
          <Button className="mt-4 btn-big" block to={`/lesson/${eid}/${next.id}`} icon={<Play size={22} />}>{lessonStatus(next.id, completions) === 'progress' ? 'Continuar aula' : 'Começar aula'}</Button>
          <div className="flex justify-between mt-2 -mx-2">
            <Button variant="ghost" size="sm" to={`/skip/${eid}/${next.id}`}>Já sei isso</Button>
            <Button variant="ghost" size="sm" to={`/map/${eid}`}>Escolher outra aula</Button>
          </div>
          <div className="mt-3"><ProgressBar value={stats.lessons ? doneCount / stats.lessons : 0} label={`${doneCount} de ${stats.lessons} aulas`} /></div>
        </section>
      ) : (
        <section className="sheet">
          <h2 className="text-2xl">Você concluiu o curso!</h2>
          <p className="muted mt-1">Foram {stats.lessons} aulas. Continue revisando os cartões e refazendo as falas.</p>
        </section>
      )}

      {due.length > 0 && (
        <Link to={`/review/${eid}`} className="call call-pink">
          <Mascot id="nina" size={72} decorative className="shrink-0" />
          <span className="grow"><b className="call-title">Revisão</b><span className="block">{due.length} {due.length === 1 ? 'palavra' : 'palavras'} para hoje</span></span>
          <ChevronRight size={22} />
        </Link>
      )}

      {checkpoints.map((c) => (
        <Link key={c} to={`/assessment/${eid}/${100 + c}`} className="call call-green">
          <Mascot id="tico" mood="think" size={72} decorative className="shrink-0" />
          <span className="grow"><b className="call-title">Revisão geral {c}</b><span className="block">Unidades {c * 4 - 3} a {c * 4}: veja o que ficou e o que rever.</span></span>
          <ChevronRight size={22} />
        </Link>
      ))}

      {checks.map((w) => (
        <Link key={w.id} to={`/assessment/${eid}/${w.number}`} className="call call-green">
          <Mascot id="tico" mood="think" size={72} decorative className="shrink-0" />
          <span className="grow"><b className="call-title">Verificação da unidade {w.number}</b><span className="block">Você concluiu as aulas — veja o que ficou.</span></span>
          <ChevronRight size={22} />
        </Link>
      ))}

      <RemindersInvite enrollmentId={eid} lang={lang} />
      <StudyCalendar stats={study} />

      <SectionTitle action={<Link to={`/map/${eid}`} className="text-sm font-semibold" style={{ color: 'var(--accent)' }}>Ver trilha</Link>}>Próximas aulas</SectionTitle>
      <ul className="route">
        {upcoming.map((l) => {
          const s = lessonStatus(l.id, completions)
          const Icon = s === 'done' ? CheckCircle2 : s === 'progress' ? CircleDot : Circle
          return (
            <li key={l.id}>
              <Link to={`/lesson/${eid}/${l.id}`} className="stop">
                <span className={`pin pin-${s}`}>{s === 'todo' ? null : <Icon size={18} />}</span>
                <span className="grow"><span className="font-semibold">{l.title}</span><span className="block text-xs muted">Unidade {Number(l.weekId.slice(-2))} · {l.objective}</span></span>
                <ChevronRight size={18} className="muted" />
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
