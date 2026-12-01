import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Lesson, VocabItem } from '../lib/types'
import { agenda, promise, shortTitle } from '../lib/intro'
import { ArrowLeft } from './icons'
import { Mascot } from './mascots/Mascots'
import { Say } from './Say'
import { Scene } from './Scene'
import { Button, Screen } from './ui'

/** A abertura: onde estamos, para que serve e o que vem, antes de qualquer exercício. */
export function Opening({ lesson, unit, done, total, onStart }: { lesson: Lesson; unit: number; done: number; total: number; onStart: () => void }) {
  const resuming = done > 0
  const minutes = Math.max(2, Math.round(((total - done) * 22) / 60))
  return (
    <main className="opening">
      <Scene unit={unit} height={300} mood="happy" className="opening-scene">
        <Link to="/" className="round-link" aria-label="Voltar"><ArrowLeft size={22} /></Link>
      </Scene>
      <div className="opening-body">
        <h1 className="opening-title">{shortTitle(lesson)}</h1>
        <p className="opening-promise">{resuming ? `Você parou na tela ${done + 1} de ${total}. Vamos seguir dali.` : promise(lesson)}</p>
        {!resuming && (
          <ol className="agenda">
            {agenda(lesson).map((a) => <li key={a.title}><b>{a.title}</b><span>{a.detail}</span></li>)}
          </ol>
        )}
      </div>
      <div className="dock">
        <Button block className="btn-big" onClick={onStart}>{resuming ? 'Retomar' : 'Vamos começar'}</Button>
        <p className="muted text-sm text-center mt-2">Unidade {unit} · cerca de {minutes} minutos</p>
      </div>
    </main>
  )
}

/** Aquecimento: lembrar antes de aprender. Não vale nota nem muda a revisão. */
export function Warmup({ lesson, items, onDone }: { lesson: Lesson; items: VocabItem[]; onDone: () => void }) {
  const [i, setI] = useState(0)
  const [open, setOpen] = useState(false)
  const v = items[i]
  const next = () => { if (i + 1 >= items.length) onDone(); else { setI(i + 1); setOpen(false) } }
  return (
    <Screen back="/" className="lesson" head={<PhaseHead phase="Aquecimento" value={i / items.length} name={`Lembrança ${i + 1} de ${items.length}`} />}>
      <h1 className="sr-only">Aquecimento</h1>
      <div className="stage" key={v.id}>
        <Mascot id="nina" mood={open ? 'cheer' : 'think'} size={104} decorative />
        <p className="muted">De outra aula. Como se diz:</p>
        <p className="stage-pt">{v.translation}</p>
        {open
          ? <div className="reveal"><p className="stage-term" lang={lesson.language}>{v.term}</p><Say text={v.term} lang={lesson.language} className="say-big" /></div>
          : <p className="stage-blank" aria-hidden="true" />}
      </div>
      <div className="dock">
        {open ? <Button block className="btn-big" onClick={next}>Seguir</Button> : <Button block className="btn-big" onClick={() => setOpen(true)}>Conferir</Button>}
        <Button block variant="ghost" onClick={onDone}>Pular aquecimento</Button>
      </div>
    </Screen>
  )
}

/** Onde estou na aula: o nome da etapa e uma linha fina. */
export function PhaseHead({ phase, value, name }: { phase: string; value: number; name: string }) {
  const pct = Math.round(value * 100)
  return (
    <div className="phase">
      <span>{phase}</span>
      <div className="phase-line" role="progressbar" aria-label={name} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${pct}%` }} /></div>
    </div>
  )
}
