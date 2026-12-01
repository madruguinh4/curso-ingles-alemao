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
  for (const line of readFileSync(`scripts/course/more-${lang}.txt`, 'utf8').split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue
    const kind = line[0], rest = line.slice(2)
    if (kind === '@') out.set(Number(rest), u = {})
    else if (kind === 't') {
      const [title, text, tr] = cut(rest, '|')
      const a = sentences(text), b = sentences(tr)
      if (a.length !== b.length) throw new Error(`${lang} ${title}: ${a.length} frases e ${b.length} traduções`)
      u.reading = { type: 'reading', title, sentences: a.map((t, i) => ({ text: t, translation: b[i] })) }
    }
    else if (kind === 'q') { const [main, n] = cut(rest, '#'); const [prompt, right, ...wrongs] = cut(main, '|'); u.question = { prompt, right, wrongs, proof: Number(n) - 1 } }
    else if (kind === 'c') { const [speaker, line0] = cut(rest, '|'); u.chat = { speaker, line: pair(line0), options: [] } }
    else if (kind === 'o') { const [opt, ok, reply, why] = cut(rest, '|'); u.chat.options.push({ ...pair(opt), ok: ok === 'ok', reply: pair(reply), ...(why ? { why } : {}) }) }
  }
  return out
}

/** Uma aula extra: ensina as palavras, pratica cada frase real e termina com leitura ou conversa. */
export function extraLesson({ id, weekId, lang, words, more, title, tools, rate, newForms }) {
  const { choice, groups, tokens, forms, escapeGap } = tools
  const steps = []
  const teach = [...words.map((w) => ({ term: w.term, translation: w.translation })), ...newForms]
  groups(teach).forEach((g, i) => steps.push({ type: 'words', items: g }, { id: `${id}-m${i + 1}`, type: 'match', skill: 'reading', prompt: 'Ligue os pares.', pairs: g, explanation: 'Essas palavras aparecem daqui a pouco.' }))
  words.forEach((w, i) => {
    const s = { text: w.sentence.text, translation: w.sentence.translation }
    const base = { id: `${id}-s${i + 1}`, explanation: `${w.term} = ${w.translation}`, example: s }
    const others = [words[(i + 1) % words.length], words[(i + 2) % words.length]].map((x) => x.sentence)
    const distinct = new Set([s.translation, ...others.map((o) => o.translation)]).size === 3
    if (i % 3 === 0 && distinct) steps.push(listen(base, s, others, rate, choice))
    else if (i % 3 === 1 && tokens(s.text).length >= 3) steps.push({ ...base, type: 'order', skill: 'writing', prompt: `Monte: “${s.translation}”`, tokens: tokens(s.text), answer: tokens(s.text).join(' ') })
    else steps.push({ ...base, type: 'gap', skill: 'writing', prompt: `${s.text.replace(escapeGap(w.term), '___')} (${s.translation})`, answers: [w.term] })
  })
  const heard = words[0]?.sentence
  if (heard) steps.push({ id: `${id}-d`, type: 'dictation', skill: 'listening', text: heard.text, answers: [heard.text], explanation: heard.translation, lang, example: { text: heard.text, translation: heard.translation } })
  if (more?.reading) steps.push(more.reading, { ...choice(`${id}-q`, more.question.prompt, more.question.right, more.question.wrongs, `${more.question.right}.`, more.question.wrongs.map(() => 'A resposta está na frase do exemplo.')), example: more.reading.sentences[more.question.proof] })
  if (more?.chat) steps.push({ id: `${id}-chat`, type: 'chat', skill: 'reading', explanation: 'Responda ao que a pessoa disse.', ...more.chat, example: more.chat.options.find((o) => o.ok) && { text: more.chat.options.find((o) => o.ok).text, translation: more.chat.options.find((o) => o.ok).translation } })
  const pick = words.slice(0, 3)
  const readingSentences = [...(more?.reading?.sentences ?? []), ...(more?.chat ? [more.chat.line, ...more.chat.options.flatMap((o) => [o, o.reply])] : [])]
  return {
    id, weekId, language: lang, title, objective: 'Aumentar o vocabulário com frases reais.', steps,
    production: { id: `${id}-p`, type: 'free', skill: 'speaking', prompt: 'Leia estas frases em voz alta, sem parar no meio.', model: pick.map((w) => w.sentence.text).join('\n'), checklist: ['Li todas', 'Entendi o que eu disse', 'Ouvi o modelo e repeti'] },
    vocabulary: [
      ...words.map((w, i) => ({ id: `${id}-v${i + 1}`, term: w.term, translation: w.translation, example: w.sentence.text, exampleTranslation: w.sentence.translation })),
      ...newForms.flatMap((x, i) => { const s = readingSentences.find((r) => forms(r.text).includes(x.term.toLowerCase())); return s ? [{ id: `${id}-x${i + 1}`, term: x.term, translation: x.translation, example: s.text, exampleTranslation: s.translation }] : [] }),
    ],
    sources: words.map((w) => w.sentence.id),
  }
}

/** "O que você ouviu?": só áudio; as opções são traduções. */
export function listen(base, s, others, rate, choice) {
  const c = choice(base.id, 'O que você ouviu?', s.translation, others.map((o) => o.translation), base.explanation, others.map((o) => `“${o.translation}” se diz “${o.text}”.`))
  return { ...base, type: 'listen', skill: 'listening', text: s.text, rate, options: c.options, answer: c.answer, why: c.why }
}
