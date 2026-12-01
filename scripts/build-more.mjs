// Aulas extras de cada unidade (a7 e a8): vocabulário com frases reais do Tatoeba,
// leitura (A1) e conversa com escolha. Usado por build-course.mjs.
//
// packs-<lang>.json: por unidade, [{ term, translation, sentence: { text, translation, id } }],
// já na ordem em que cada frase só usa palavras ensinadas antes.
// more-<lang>.txt:
//   @ unidade
//   t título | texto | tradução           q pergunta | certa | errada | errada # nº da frase
//   c Quem | fala = tradução              (conversa; depois, 3 linhas "o")
//   o resposta = tradução | ok ou não | réplica = tradução | por que não serve

import { readFileSync } from 'node:fs'

const cut = (s, sep) => s.split(sep).map((x) => x.trim())
const pair = (s) => { const i = s.indexOf(' = '); return { text: s.slice(0, i).trim(), translation: s.slice(i + 3).trim() } }

export function parseMore(lang, sentences) {
  const out = new Map()
  let u
  const src = ['', '-2', '-3'].map((s) => readFileSync(`scripts/course/more-${lang}${s}.txt`, 'utf8')).join('\n')
  for (const line of src.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue
    const kind = line[0], rest = line.slice(2)
    if (kind === '@') { u = out.get(Number(rest)) ?? { readings: [], chats: [] }; out.set(Number(rest), u) }
    else if (kind === 't') {
      const [title, text, tr] = cut(rest, '|')
      const a = sentences(text), b = sentences(tr)
      if (a.length !== b.length) throw new Error(`${lang} ${title}: ${a.length} frases e ${b.length} traduções`)
      u.readings.push({ reading: { type: 'reading', title, sentences: a.map((t, i) => ({ text: t, translation: b[i] })) } })
    }
    else if (kind === 'q') { const [main, n] = cut(rest, '#'); const [prompt, right, ...wrongs] = cut(main, '|'); const r = u.readings.at(-1); r.question = { prompt, right, wrongs, proof: Number(n) - 1 }; if (!r.reading.sentences[r.question.proof]) throw new Error(`${lang} ${r.reading.title}: a frase que prova não existe`) }
    else if (kind === 'c') { const [speaker, line0] = cut(rest, '|'); u.chats.push({ speaker, line: pair(line0), options: [] }) }
    else if (kind === 'o') { const [opt, ok, reply, why] = cut(rest, '|'); u.chats.at(-1).options.push({ ...pair(opt), ok: ok === 'ok', reply: pair(reply), ...(why ? { why } : {}) }) }
  }
  return out
}

/** Uma aula extra: ensina as palavras, pratica cada frase real e termina com leitura ou conversa. */
export function extraLesson({ id, weekId, lang, words, more, title, tools, rate, newForms, older }) {
  const { choice, groups, tokens, forms, escapeGap } = tools
  const steps = []
  // Em alemão, o substantivo aparece com artigo.
  const full = (w) => (w.article ? `${w.article} ${w.term}` : w.term)
  // Sem palavra nova, a aula abre relembrando algumas da anterior.
  const fresh = [...words.map((w) => ({ term: full(w), translation: w.translation })), ...newForms]
  const teach = fresh.length ? fresh : older
  groups(teach).forEach((g, i) => steps.push({ type: 'words', items: g }, { id: `${id}-m${i + 1}`, type: 'match', skill: 'reading', prompt: 'Ligue os pares.', pairs: g.length > 1 ? g : [...g, ...older.slice(0, 2)], explanation: 'Essas palavras aparecem daqui a pouco.' }))
  words.forEach((w, i) => {
    const s = { text: w.sentence.text, translation: w.sentence.translation }
    const base = { id: `${id}-s${i + 1}`, explanation: `${w.term} = ${w.translation}`, example: s }
    const others = [words[(i + 1) % words.length], words[(i + 2) % words.length]].map((x) => x.sentence)
    const distinct = new Set([s.translation, ...others.map((o) => o.translation)]).size === 3
    if (i % 3 === 0 && distinct) steps.push(listen(base, s, others, rate, choice))
    else if (i % 3 === 1 && tokens(s.text).length >= 3) steps.push({ ...base, type: 'order', skill: 'writing', prompt: `Monte: “${s.translation}”`, tokens: tokens(s.text), answer: tokens(s.text).join(' ') })
    else steps.push({ ...base, type: 'gap', skill: 'writing', prompt: `${s.text.replace(escapeGap(w.term), '___')} (${s.translation})`, answers: [s.text.match(escapeGap(w.term))[0]] })
  })
  // Aula só de texto: as frases dele viram os exercícios.
  const lines = more?.reading?.sentences ?? (more?.chat ? [more.chat.line, ...more.chat.options.filter((o) => o.ok).flatMap((o) => [{ text: o.text, translation: o.translation }, o.reply])] : [])
  const thin = words.length < 4 ? lines.filter((s) => tokens(s.text).length >= 3).slice(0, 4) : []
  thin.slice(0, 3).forEach((s, i) => {
    const base = { id: `${id}-s${words.length + i + 1}`, explanation: `${s.text} = ${s.translation}`, example: s }
    const others = [lines[(lines.indexOf(s) + 1) % lines.length], lines[(lines.indexOf(s) + 2) % lines.length]]
    if (i % 2 === 0 && new Set([s, ...others].map((x) => x.translation)).size === 3) steps.push(listen(base, s, others, rate, choice))
    else steps.push({ ...base, type: 'order', skill: 'writing', prompt: `Monte: “${s.translation}”`, tokens: tokens(s.text), answer: tokens(s.text).join(' ') })
  })
  const heard = words[0]?.sentence ?? thin.at(-1)
  if (heard) steps.push({ id: `${id}-d`, type: 'dictation', skill: 'listening', text: heard.text, answers: [heard.text], explanation: heard.translation, lang, example: { text: heard.text, translation: heard.translation } })
  if (more?.reading) steps.push(more.reading, { ...choice(`${id}-q`, more.question.prompt, more.question.right, more.question.wrongs, `${more.question.right}.`, more.question.wrongs.map(() => 'A resposta está na frase do exemplo.')), example: more.reading.sentences[more.question.proof] })
  if (more?.chat) steps.push({ id: `${id}-chat`, type: 'chat', skill: 'reading', explanation: 'Responda ao que a pessoa disse.', ...more.chat, example: more.chat.options.find((o) => o.ok) && { text: more.chat.options.find((o) => o.ok).text, translation: more.chat.options.find((o) => o.ok).translation } })
  const pick = (words.length >= 3 ? words.map((w) => w.sentence) : lines).slice(0, 3)
  const readingSentences = [...(more?.reading?.sentences ?? []), ...(more?.chat ? [more.chat.line, ...more.chat.options.flatMap((o) => [o, o.reply])] : [])]
  return {
    id, weekId, language: lang, title, objective: 'Aumentar o vocabulário com frases reais.', steps,
    production: { id: `${id}-p`, type: 'free', skill: 'speaking', prompt: 'Leia estas frases em voz alta, sem parar no meio.', model: pick.map((s) => s.text).join('\n'), checklist: ['Li todas', 'Entendi o que eu disse', 'Ouvi o modelo e repeti'] },
    vocabulary: [
      ...words.map((w, i) => ({ id: `${id}-v${i + 1}`, term: full(w), translation: w.translation, example: w.sentence.text, exampleTranslation: w.sentence.translation })),
      ...newForms.flatMap((x, i) => { const s = readingSentences.find((r) => forms(r.text).includes(x.term.toLowerCase())); return s ? [{ id: `${id}-x${i + 1}`, term: x.term, translation: x.translation, example: s.text, exampleTranslation: s.translation }] : [] }),
    ],
    sources: words.map((w) => w.sentence.id).filter(Boolean),
  }
}

/** "O que você ouviu?": só áudio; as opções são traduções. */
export function listen(base, s, others, rate, choice) {
  const c = choice(base.id, 'O que você ouviu?', s.translation, others.map((o) => o.translation), base.explanation, others.map((o) => `“${o.translation}” se diz “${o.text}”.`))
  return { ...base, type: 'listen', skill: 'listening', text: s.text, rate, options: c.options, answer: c.answer, why: c.why }
}
