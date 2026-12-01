// Sons curtos da comemoração, sintetizados na hora (nenhum arquivo). Desligáveis em Configurações.

let ctx: AudioContext | null = null
let on = true

export const setSounds = (v: boolean) => { on = v }

function note(c: AudioContext, hz: number, at: number, dur: number, gain: number) {
  // Timbre de marimba: fundamental e um harmônico alto que some logo.
  for (const [mult, g, d] of [[1, gain, dur], [4, gain * 0.25, dur * 0.25]] as const) {
    const osc = c.createOscillator()
    const vol = c.createGain()
    osc.type = 'sine'
    osc.frequency.value = hz * mult
    vol.gain.setValueAtTime(0, c.currentTime + at)
    vol.gain.linearRampToValueAtTime(g, c.currentTime + at + 0.005)
    vol.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + at + d)
    osc.connect(vol).connect(c.destination)
    osc.start(c.currentTime + at)
    osc.stop(c.currentTime + at + d + 0.02)
  }
}

function play(notes: [hz: number, at: number, dur: number, gain: number][], buzz: number[]) {
  if (!on) return
  try {
    ctx ??= new AudioContext()
    void ctx.resume()
    for (const n of notes) note(ctx, ...n)
  } catch { /* sem áudio: a tela já comemora */ }
  try { navigator.vibrate?.(buzz) } catch { /* sem vibração */ }
}

const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5]

/** Acerto: duas notas subindo; a sequência de acertos sobe o tom, até o topo da escala. */
export function playHit(streak: number) {
  const i = Math.min(streak - 1, SCALE.length - 2)
  play([[SCALE[Math.max(0, i)], 0, 0.22, 0.12], [SCALE[Math.max(1, i + 1)], 0.09, 0.32, 0.14]], [25])
}

/** Fim da lição: arpejo e acorde. */
export function playFinale() {
  play([
    [523.25, 0, 0.3, 0.13], [659.25, 0.12, 0.3, 0.13], [783.99, 0.24, 0.3, 0.13], [1046.5, 0.36, 0.7, 0.15],
    [783.99, 0.7, 0.9, 0.09], [1046.5, 0.7, 1.1, 0.11], [1318.5, 0.7, 1.2, 0.11],
  ], [40, 60, 40, 60, 120])
}
