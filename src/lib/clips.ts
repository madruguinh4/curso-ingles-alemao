import type { Language } from './types'
import index from '../content/audio.json'

// Áudio gravado (Kokoro em inglês, Piper/Thorsten em alemão): public/audio/<lang>/<hash>.mp3.
// Só se pede arquivo que existe; o resto, e o modo offline sem cache, usa a voz do aparelho.

const have: Record<Language, Set<string>> = { en: new Set(index.en), de: new Set(index.de) }

/** FNV-1a de 32 bits: o mesmo cálculo está em scripts/audio/list.mjs. */
export function clipId(text: string): string {
  let h = 0x811c9dc5
  for (const b of new TextEncoder().encode(text.trim())) h = Math.imul(h ^ b, 0x01000193) >>> 0
  return h.toString(16).padStart(8, '0')
}

export const hasClip = (text: string, lang: Language): boolean => have[lang].has(clipId(text))
export const hasAnyClip = (lang: Language): boolean => have[lang].size > 0

let current: HTMLAudioElement | null = null
let release: (() => void) | null = null

export function stopClip(): void {
  current?.pause()
  current = null
  release?.()
  release = null
}

/** Toca a gravação. false: não existe, ou não deu (sem rede): quem chama usa a voz do aparelho. */
export async function playClip(text: string, lang: Language, rate = 1): Promise<boolean> {
  const id = clipId(text)
  if (!have[lang].has(id) || typeof Audio === 'undefined') return false
  stopClip()
  const a = new Audio(`${import.meta.env.BASE_URL}audio/${lang}/${id}.mp3`)
  a.playbackRate = rate
  current = a
  return new Promise((resolve) => {
    // Interrompido por outro áudio conta como tocado: não cai na voz do aparelho.
    release = () => resolve(true)
    a.onended = () => resolve(true)
    a.onerror = () => resolve(current !== a)
    // Ambientes sem mídia devolvem undefined em vez de uma promessa.
    const started = a.play() as Promise<void> | undefined
    if (started) started.catch(() => resolve(current !== a))
    else resolve(false)
  })
}
