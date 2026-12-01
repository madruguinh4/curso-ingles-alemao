// Lista o que precisa de áudio: node scripts/audio/list.mjs <pasta de saída>
// Grava <pasta>/<lang>.json com [{ id, text }]. Depois de gerar os mp3 em public/audio/<lang>,
// rode com --index para atualizar src/content/audio.json.
import { existsSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs'

// O mesmo cálculo está em src/lib/clips.ts.
export function clipId(text) {
  let h = 0x811c9dc5
  for (const b of new TextEncoder().encode(text.trim())) h = Math.imul(h ^ b, 0x01000193) >>> 0
  return h.toString(16).padStart(8, '0')
}

function texts(lang) {
  const out = new Set()
  for (const f of readdirSync(`src/content/${lang}`)) {
    const l = JSON.parse(readFileSync(`src/content/${lang}/${f}`, 'utf8'))
    for (const s of l.steps) {
      if (s.type === 'words') s.items.forEach((w) => out.add(w.term))
      if (s.type === 'match') s.pairs.forEach((p) => out.add(p.term))
      if (['learn', 'dictation', 'listen'].includes(s.type)) out.add(s.text)
      if (s.type === 'dialogue') s.lines.forEach((x) => out.add(x.text))
      if (s.type === 'reading') s.sentences.forEach((x) => out.add(x.text))
      if (s.type === 'chat') [s.line, ...s.options.filter((o) => o.ok), ...s.options.map((o) => o.reply)].forEach((x) => out.add(x.text))
      if (s.example) out.add(s.example.text)
    }
    l.vocabulary.forEach((v) => { out.add(v.term); out.add(v.example) })
  }
  const byId = new Map()
  for (const t of out) {
    const id = clipId(t)
    if (byId.has(id) && byId.get(id) !== t.trim()) throw new Error(`mesmo código para "${t}" e "${byId.get(id)}"`)
    byId.set(id, t.trim())
  }
  return [...byId].map(([id, text]) => ({ id, text }))
}

const arg = process.argv[2]
if (arg === '--index') {
  const index = {}
  for (const lang of ['en', 'de']) {
    const want = new Set(texts(lang).map((x) => x.id))
    const dir = `public/audio/${lang}`
    index[lang] = []
    for (const f of existsSync(dir) ? readdirSync(dir) : []) {
      const id = f.slice(0, -4)
      if (!want.has(id)) unlinkSync(`${dir}/${f}`)
      else if (statSync(`${dir}/${f}`).size > 800) index[lang].push(id)
    }
    console.log(lang, index[lang].length, 'de', want.size)
  }
  writeFileSync('src/content/audio.json', JSON.stringify(index) + '\n')
} else if (arg) {
  for (const lang of ['en', 'de']) { const t = texts(lang); writeFileSync(`${arg}/${lang}.json`, JSON.stringify(t)); console.log(lang, t.length) }
}
