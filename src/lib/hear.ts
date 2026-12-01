import type { Language } from './types'

// Reconhecimento de voz do próprio navegador (Web Speech). Só quando a pessoa pede.

interface Recognition {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void
  onerror: () => void
  onend: () => void
  start(): void
  abort(): void
}

const ctor = (): (new () => Recognition) | undefined => {
  const w = globalThis as unknown as Record<string, new () => Recognition>
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

export const canListen = (): boolean => !!ctor()

/** O que o navegador entendeu; null se não ouviu nada, foi negado ou passou do tempo. */
export function hear(lang: Language): Promise<string | null> {
  const R = ctor()
  if (!R) return Promise.resolve(null)
  return new Promise((resolve) => {
    let settled = false
    const r = new R()
    const done = (v: string | null) => { if (!settled) { settled = true; clearTimeout(timer); resolve(v) } }
    const timer = setTimeout(() => { r.abort(); done(null) }, 12_000)
    r.lang = lang === 'de' ? 'de-DE' : 'en-US'
    r.interimResults = false
    r.maxAlternatives = 1
    r.onresult = (e) => done(e.results[0]?.[0]?.transcript ?? null)
    r.onerror = () => done(null)
    r.onend = () => done(null)
    try { r.start() } catch { done(null) }
  })
}
