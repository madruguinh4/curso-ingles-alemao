// Inglês, Kokoro-82M (Apache-2.0). Rodar numa pasta com kokoro-js instalado e ffmpeg no PATH:
//   node kokoro.mjs <en.json> <pasta dos mp3> <fatia> <total>
// Um núcleo por processo rende quase o mesmo que seis: vale mais abrir várias fatias ao mesmo tempo.
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, renameSync } from 'node:fs'
import { constants, setPriority } from 'node:os'
import { AutoTokenizer, StyleTextToSpeech2Model } from '@huggingface/transformers'
import { KokoroTTS } from 'kokoro-js'

// No Windows, processo em segundo plano com prioridade normal vai para os núcleos lentos.
try { setPriority(constants.priority.PRIORITY_ABOVE_NORMAL) } catch { /* segue normal */ }

const [, , list, out, shard = '0', total = '1'] = process.argv
const todo = JSON.parse(readFileSync(list, 'utf8')).filter((x, i) => i % Number(total) === Number(shard) && !existsSync(`${out}/${x.id}.mp3`))
const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX'
const tts = new KokoroTTS(await StyleTextToSpeech2Model.from_pretrained(MODEL, { dtype: 'q8', device: 'cpu', session_options: { intraOpNumThreads: 1, interOpNumThreads: 1 } }), await AutoTokenizer.from_pretrained(MODEL))

function encode(id, audio, rate) {
  // Corta o silêncio das pontas e iguala o volume: média a -18 dB, pico até -1 dB.
  let a = 0, b = audio.length - 1
  while (a < b && Math.abs(audio[a]) < 0.004) a++
  while (b > a && Math.abs(audio[b]) < 0.004) b--
  const pad = Math.floor(rate * 0.04)
  const cut = audio.subarray(Math.max(0, a - pad), Math.min(audio.length, b + pad * 2))
  let sum = 0, peak = 1e-4
  for (const v of cut) { sum += v * v; peak = Math.max(peak, Math.abs(v)) }
  const gain = Math.min(0.126 / Math.max(Math.sqrt(sum / cut.length), 1e-4), 0.89 / peak)
  const pcm = new Float32Array(cut.length + Math.floor(rate * 0.12))
  for (let i = 0; i < cut.length; i++) pcm[i] = cut[i] * gain
  return new Promise((resolve) => {
    const p = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'f32le', '-ar', String(rate), '-ac', '1', '-i', 'pipe:0', '-ar', '24000', '-b:a', '40k', '-f', 'mp3', `${out}/${id}.part`])
    p.on('close', (code) => { if (code === 0) renameSync(`${out}/${id}.part`, `${out}/${id}.mp3`); else console.log('falhou', id); resolve() })
    p.stdin.end(Buffer.from(pcm.buffer))
  })
}

const running = new Set()
let n = 0
for (const { id, text } of todo) {
  const a = await tts.generate(text, { voice: 'af_heart' })
  const job = encode(id, a.audio, a.sampling_rate).finally(() => running.delete(job))
  running.add(job)
  if (running.size >= 4) await Promise.race(running)
  if (++n % 100 === 0) console.log(n, 'de', todo.length)
}
await Promise.all(running)
console.log('fim', n, 'de', todo.length)
