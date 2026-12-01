import { useEffect, useRef, useState } from 'react'
import { Ear, Mic, Play, Square, Volume2 } from 'lucide-react'
import type { Language } from '../lib/types'
import { speak, stop } from '../lib/tts'
import { closest, explainError, understood } from '../lib/why'
import { glossOf } from '../lib/content'
import { matches } from '../lib/answers'
import { canListen, hear } from '../lib/hear'
import { useVoice } from './Say'
import { Button } from './ui'

/**
 * Falar e comparar. A gravação fica só na memória desta tela: não é salva nem enviada.
 * "O app ouve" usa o reconhecimento do navegador, que pode mandar o áudio ao fornecedor dele;
 * por isso é um botão à parte, com aviso, e nunca liga sozinho.
 */
export function Speak({ text, lang }: { text: string; lang: Language }) {
  const has = useVoice(lang)
  const [rec, setRec] = useState<'off' | 'on' | 'denied'>('off')
  const [url, setUrl] = useState<string>()
  const [heard, setHeard] = useState<{ text: string } | 'listening' | 'error'>()
  const recorder = useRef<MediaRecorder | null>(null)
  const canRecord = typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

  // Sair da tela desliga o microfone e descarta a gravação.
  useEffect(() => () => { recorder.current?.stream.getTracks().forEach((t) => t.stop()) }, [])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])

  async function record() {
    try {
      stop()
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const r = new MediaRecorder(stream)
      const parts: Blob[] = []
      r.ondataavailable = (e) => parts.push(e.data)
      r.onstop = () => { stream.getTracks().forEach((t) => t.stop()); setUrl(URL.createObjectURL(new Blob(parts, { type: r.mimeType }))); setRec('off') }
      recorder.current = r
      r.start()
      setRec('on')
    } catch { setRec('denied') }
  }

  async function listen() {
    setHeard('listening')
    stop()
    const t = await hear(lang)
    setHeard(t === null ? 'error' : { text: t })
  }

  if (!canRecord && !canListen()) return null
  const ok = heard && typeof heard === 'object' && matches(heard.text, [text])
  const reasons = heard && typeof heard === 'object' && !ok ? explainError(heard.text, closest(heard.text, [text]), (f) => glossOf(lang, f)) : []
  return (
    <details className="card-flat">
      <summary className="cursor-pointer font-semibold flex items-center gap-2"><Mic size={16} /> Falar e comparar</summary>
      <div className="grid gap-2 mt-2">
        {canRecord && (
          <div className="flex gap-2 flex-wrap">
            {has && <Button size="sm" variant="secondary" icon={<Volume2 size={16} />} onClick={() => speak(text, lang, 0.9)}>Modelo</Button>}
            {rec === 'on'
              ? <Button size="sm" icon={<Square size={16} />} onClick={() => recorder.current?.stop()}>Parar</Button>
              : <Button size="sm" variant="secondary" icon={<Mic size={16} />} onClick={record}>Gravar</Button>}
            {url && rec !== 'on' && <Button size="sm" variant="secondary" icon={<Play size={16} />} onClick={() => void new Audio(url).play()}>Minha voz</Button>}
          </div>
        )}
        {rec === 'denied' && <p className="text-sm">Sem acesso ao microfone. Libere nas permissões do site ou do app.</p>}
        {canListen() && (
          <div className="grid gap-1">
            <div><Button size="sm" variant="ghost" icon={<Ear size={16} />} disabled={heard === 'listening'} onClick={listen}>{heard === 'listening' ? 'Ouvindo…' : 'O app ouve'}</Button></div>
            <p className="text-xs muted">Usa o reconhecimento de voz do navegador, que pode enviar o áudio ao fornecedor dele (no Chrome, o Google). Precisa de internet.</p>
            <div role="status">
              {heard === 'error' && <p className="text-sm">Não consegui ouvir. Tente mais perto do microfone.</p>}
              {heard && typeof heard === 'object' && <p>Entendi: <b>{heard.text}</b><br />{ok ? 'Deu para entender tudo!' : `${understood(heard.text, text)} de ${understood(text, text)} palavras entendidas.`}</p>}
              {reasons.map((r) => <p key={r} className="text-sm">{r}</p>)}
            </div>
          </div>
        )}
        <p className="text-xs muted">A gravação não é salva: some ao sair desta tela.</p>
      </div>
    </details>
  )
}
