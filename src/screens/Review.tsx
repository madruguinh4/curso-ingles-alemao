import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { RefreshCw } from 'lucide-react'
import { Coach } from '../components/mascots/Coach'
import { Mascot } from '../components/mascots/Mascots'
import { db, recordStudyDay, type CardRow } from '../lib/db'
import { dueCards, gradeCard, nextDue, GRADE_LABELS, type Grade } from '../lib/srs'
import { getVocab, glossOf } from '../lib/content'
import { vocabFront } from '../lib/export'
import { todayISO, formatBR } from '../lib/dates'
import { LANGUAGE_NAMES } from '../lib/types'
import { useActiveEnrollment } from '../state/useEnrollments'
import { Button, Card, Notice, ProgressBar, Screen, Spinner } from '../components/ui'
import { Say, NoVoiceNotice } from '../components/Say'
import { Md } from '../components/Md'
import { matches } from '../lib/answers'
import { explainError } from '../lib/why'
import { askFor, cardAnswers, cloze } from '../lib/recall'

// Revisão espaçada: fila fixa carregada na entrada.

export function Review() {
  const { enrollmentId } = useParams()
  const { enrollment: e, loading } = useActiveEnrollment(enrollmentId)
  const eid = e?.id ?? -1
  const [queue, setQueue] = useState<CardRow[] | null>(null)
  const [pos, setPos] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [typed, setTyped] = useState('')
  const [next, setNext] = useState<Date | null>(null)
  const errors = useLiveQuery(() => db.errors.where('enrollmentId').equals(eid).toArray(), [eid])

  useEffect(() => {
    if (eid < 0) return
    dueCards(eid).then((due) => { const c = due.filter((x) => getVocab(x.vocabId)); setQueue(c); if (!c.length) nextDue(eid).then(setNext) })
  }, [eid])

  if (loading || !e || !queue || !errors) return <Spinner />
  const lang = e.language

  if (queue.length === 0) {
    return (
      <Screen title="Revisão" subtitle={LANGUAGE_NAMES[lang]}>
        <Card>
          <p className="text-lg font-semibold flex items-center gap-2"><RefreshCw size={18} /> Nada para revisar agora.</p>
          <p className="mt-1 muted">{next ? `Próximo cartão vence em ${formatBR(next.toISOString().slice(0, 10))}.` : 'Os cartões entram aqui quando você conclui uma aula.'}</p>
        </Card>
        <p className="text-sm muted mt-3">O intervalo de cada cartão é calculado pelo FSRS (o mesmo algoritmo do Anki): revisar antes da hora não ajuda a memória, então o app não inventa revisão para te manter na tela.</p>
      </Screen>
    )
  }

  if (pos >= queue.length) {
    return (
      <Screen title="Revisão concluída">
        <div className="hero text-center fade-in">
          <Mascot id="nina" mood="cheer" size={88} className="mx-auto" decorative />
          <p className="text-lg mt-2">Você revisou <b>{queue.length}</b> cartão(ões) de {LANGUAGE_NAMES[lang]}.</p>
          <p className="text-sm opacity-90 mt-1">Cada um foi reagendado conforme a sua resposta.</p>
        </div>
        <Button to="/" block className="mt-4">Voltar ao início</Button>
      </Screen>
    )
  }

  const card = queue[pos]
  const v = getVocab(card.vocabId)
  const ask = v ? askFor(v, card.reps) : 'recognize'
  const failed = !!v && ask !== 'recognize' && !matches(typed, cardAnswers(v))
  const right = !!v && ask !== 'recognize' && matches(typed, cardAnswers(v))
  const related = v ? errors.filter((x) => x.expected.toLowerCase().includes(v.term.toLowerCase()) || x.prompt.toLowerCase().includes(v.term.toLowerCase())).slice(-1)[0] : undefined

  async function grade(g: Grade) {
    await gradeCard(card, g)
    await recordStudyDay(eid, todayISO())
    setFlipped(false)
    setTyped('')
    setPos(pos + 1)
  }

  return (
    <Screen title="Revisão" subtitle={LANGUAGE_NAMES[lang]}>
      <ProgressBar value={pos / queue.length} label={`${pos + 1} de ${queue.length}`} />
      <NoVoiceNotice lang={lang} />
      {!v ? (
        <Notice kind="warn">Cartão de um vocabulário que não existe mais ({card.vocabId}). <Button variant="ghost" size="sm" onClick={() => grade('good')}>Pular</Button></Notice>
      ) : (<>
        <div className="mt-3"><Coach who="nina" mood={flipped ? 'happy' : 'think'}>{flipped ? (ask === 'recognize' ? 'Como foi? Sua nota decide quando o cartão volta.' : right ? 'Isso mesmo! Foi fácil ou difícil?' : 'Essa escapou. Marque “Errei” para ela voltar logo.') : ask === 'recognize' ? 'Você lembra o que significa?' : ask === 'cloze' ? 'Qual palavra completa?' : `Como se diz em ${LANGUAGE_NAMES[lang].toLowerCase()}?`}</Coach></div>
        <Card className="mt-3 text-center">
          {flipped || ask === 'recognize'
            ? <p className="text-3xl font-bold my-4">{vocabFront(v, lang)} <Say text={v.term} lang={lang} /></p>
            : <p className="text-2xl font-bold my-4">{ask === 'cloze' ? cloze(v) : v.translation}{ask === 'cloze' && <span className="block text-base font-normal muted mt-1">{v.exampleTranslation}</span>}</p>}
          {flipped ? (
            <div className="grid gap-2 text-left fade-in">
              <p className="text-xl text-center">{v.translation}</p>
              {failed && typed.trim() && <div className="text-sm rounded-2xl p-3" style={{ background: 'var(--warn-soft)' }}><b>Por quê:</b> {explainError(typed, v.term, (f) => glossOf(lang, f)).join(' ')}</div>}
              <p className="card-flat"><i>{v.example}</i> <Say text={v.example} lang={lang} /><br /><span className="text-sm muted">{v.exampleTranslation}</span></p>
              {related && (
                <div className="text-sm rounded-2xl p-3" style={{ background: 'var(--warn-soft)' }}>
                  <b>Você já errou isso:</b> <span style={{ textDecoration: 'line-through' }}>{related.given}</span> → <b>{related.expected}</b>
                  <Md block className="muted mt-1" text={related.explanation} />
                </div>
              )}
              {/* Regra do FSRS: quem esqueceu marca "Errei", nunca "Difícil". Só erro de digitação escapa. */}
              <div className={`grid gap-2 mt-2 ${failed ? 'grid-cols-2' : 'grid-cols-4'}`}>
                {((failed ? ['again', 'good'] : ['again', 'hard', 'good', 'easy']) as Grade[]).map((g) => (
                  <Button key={g} size="sm" variant={g === (failed ? 'again' : 'good') ? 'primary' : 'secondary'} onClick={() => grade(g)}>{failed && g === 'good' ? 'Só digitei errado' : GRADE_LABELS[g]}</Button>
                ))}
              </div>
              {!failed && <p className="text-xs muted text-center">Errei = volta logo · Difícil = intervalo curto · Bom = normal · Fácil = longo</p>}
            </div>
          ) : (
            <form className="grid gap-2" onSubmit={(ev) => { ev.preventDefault(); setFlipped(true) }}>
              {ask !== 'recognize' && <input className="input text-center" value={typed} onChange={(ev) => setTyped(ev.target.value)} aria-label="Sua resposta" autoCapitalize="none" autoCorrect="off" autoComplete="off" autoFocus />}
              <Button block type="submit">{ask !== 'recognize' && typed.trim() ? 'Conferir' : 'Mostrar resposta'}</Button>
            </form>
          )}
        </Card></>
      )}
    </Screen>
  )
}
