import type { Exercise, Language } from '../../lib/types'
import { RECALL_ID } from '../../lib/schema'
import { glossOf } from '../../lib/content'
import { closest, explainError } from '../../lib/why'
import { Coach } from '../mascots/Coach'
import { Say } from '../Say'
import { Md } from '../Md'
import type { SubmitInfo } from './ExerciseRunner'

/** Por que está errado: o erro que a pessoa cometeu, não só a regra da frase. */
export function reasonsFor(ex: Exercise, info: SubmitInfo, lang: Language): string[] {
  const gloss = (f: string) => glossOf(lang, f)
  if (ex.type === 'match') return (info.missed ?? []).map((m) => `“${m.term}” quer dizer “${m.translation}”, e não “${m.picked}”.`)
  if (ex.type === 'chat') return [ex.options.find((o) => o.text === info.given)?.why ?? ''].filter(Boolean)
  if (ex.type === 'listen') return [ex.why?.[ex.options.indexOf(info.given)] ?? ''].filter(Boolean)
  if (ex.type === 'choice') {
    const why = ex.why?.[ex.options.indexOf(info.given)]
    if (why) return [why]
    return ex.why ? [] : explainError(info.given, info.expected, gloss)
  }
  if (ex.type === 'gap' || ex.type === 'transform' || ex.type === 'dictation') return explainError(info.given, closest(info.given, ex.answers), gloss)
  if (ex.type === 'order') return explainError(info.given, info.expected, gloss)
  return []
}

/** Aviso de erro: o que você respondeu, o certo com exemplo, e o motivo. */
export function ErrorNotice({ ex, info, lang, later }: { ex: Exercise; info: SubmitInfo; lang: Language; later: boolean }) {
  const reasons = reasonsFor(ex, info, lang)
  const example = 'example' in ex ? ex.example : undefined
  const more = 'more' in ex ? ex.more : undefined
  const answer = ex.type === 'match' ? undefined : info.expected
  return (
    <Coach who="bia" mood="calm" tone="err">
      <div className="grid gap-2">
        <p className="font-bold">Ainda não.</p>
        {answer && <p>Sua resposta: <span style={{ textDecoration: 'line-through' }}>{info.given}</span><br />O certo: <b>{answer}</b></p>}
        {reasons.length > 0 && <div><p className="text-sm font-semibold">Por quê</p>{reasons.map((r) => <p key={r}>{r}</p>)}</div>}
        {'explanation' in ex && ex.type !== 'match' && ex.type !== 'dictation' && !RECALL_ID.test(ex.id) && <div><p className="text-sm font-semibold">Dica</p><Md block text={ex.explanation} /></div>}
        {(example || more) && (
          <div>
            <p className="text-sm font-semibold">Exemplo</p>
            {[example, more].filter((e) => !!e).map((e) => (
              <p key={e.text}><b>{e.text}</b> <Say text={e.text} lang={lang} /><span className="block text-sm muted">{e.translation}</span></p>
            ))}
          </div>
        )}
        {later && <p className="text-sm muted">Você corrige no fim da lição.</p>}
      </div>
    </Coach>
  )
}
