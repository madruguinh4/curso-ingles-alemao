// Gera src/content/{en,de}/*.json e src/content/units.json a partir de scripts/course/*.txt
// (A1: en.txt · A2: en-a2.txt · B1: en-b1.txt; idem para de). Rodar: node scripts/build-course.mjs
//
// Cada lição do texto vira duas aulas curtas:
//   palavras: lembrar → aprender as palavras novas, ligar pares, escolher, ouvir e falar
//   uso:      lembrar → ver e reconhecer (cada frase) → produzir, misturado
// (completar, escrever, ditado) → diálogo ou texto → produção própria.
//
// Formato, uma linha por item:
//   == nº | título | o que o aluno consegue fazer          (unidade)
//   ## título | objetivo                                   (aula)
//   - frase com {lacuna} = tradução | regra | errado > certo
//   w palavra = tradução @nº da frase                      (em alemão: w der Tisch, die Tische = mesa)
//   r frase = tradução #id                                 (frase real do Tatoeba, usada no ditado)
//   d Pessoa: fala = tradução                              (diálogo)
//   t título | texto | tradução                           (leitura, no lugar do diálogo; mesmo nº de frases)
//   q pergunta | certa | errada | errada # nº             (sobre o texto; nº da frase que prova)
//   p speaking|writing | enunciado | modelo | item; item; item

import { readFileSync, writeFileSync } from 'node:fs'
import { extraLesson, listen, parseMore } from './build-more.mjs'

const NAMES = { en: 'inglês', de: 'alemão' }
const cut = (s, sep) => s.split(sep).map((x) => x.trim())
const pair = (s) => { const i = s.indexOf(' = '); return [s.slice(0, i).trim(), s.slice(i + 3).trim()] }

function parse(lang) {
  const units = []
  let u, l
  const src = ['', '-a2', '-b1'].map((s) => readFileSync(`scripts/course/${lang}${s}.txt`, 'utf8')).join('\n')
  for (const [i, line] of src.split(/\r?\n/).entries()) {
    if (!line.trim() || /^# /.test(line)) continue
    const [, kind, rest] = line.match(/^(==|##|-|w|r|d|t|q|p) (.+)$/) ?? (() => { throw new Error(`${lang}:${i + 1}: ${line}`) })()
    if (kind === '==') { const [n, title, canDo] = cut(rest, '|'); units.push(u = { number: Number(n), title, canDo, lessons: [] }) }
    else if (kind === '##') { const [title, objective] = cut(rest, '|'); u.lessons.push(l = { title, objective, phrases: [], words: [], lines: [], real: [] }) }
    else if (kind === '-') {
      const [main, rule, avoid] = cut(rest, '|')
      const [raw, translation] = pair(main)
      const gap = raw.match(/\{(.+)\}/)
      if (!gap) throw new Error(`${lang}:${i + 1}: sem lacuna`)
      const [wrong, right] = avoid ? cut(avoid, '>') : []
      l.phrases.push({ text: raw.replace(/[{}]/g, ''), gapped: raw.replace(/\{.+\}/, '___'), gap: gap[1], translation, rule, avoid: avoid && { wrong, right } })
    }
    else if (kind === 'w') { const [, main, n] = rest.match(/^(.+) @(\d)$/); const [term, translation] = pair(main); l.words.push({ term, translation, n: Number(n) - 1 }) }
    else if (kind === 'r') { const [, main, id] = rest.match(/^(.+) #(\d+)$/); const [text, translation] = pair(main); l.real.push({ text, translation, id }) }
    else if (kind === 't') {
      const [title, text, translation] = cut(rest, '|')
      const [a, b] = [sentences(text), sentences(translation)]
      if (a.length !== b.length) throw new Error(`${lang}:${i + 1} ${title}: ${a.length} frases e ${b.length} traduções\n${a.join('\n')}\n--\n${b.join('\n')}`)
      l.reading = { type: 'reading', title, sentences: a.map((t, k) => ({ text: t, translation: b[k] })) }
    }
    else if (kind === 'q') { const [, main, n] = rest.match(/^(.+) # (\d+)$/) ?? (() => { throw new Error(`${lang}:${i + 1}: falta o nº da frase que prova a resposta`) })(); const [prompt, right, ...wrongs] = cut(main, '|'); l.question = { prompt, right, wrongs, proof: Number(n) - 1 } }
    else if (kind === 'd') { const at = rest.indexOf(': '); const [text, translation] = pair(rest.slice(at + 2)); l.lines.push({ speaker: rest.slice(0, at), text, translation }) }
    else { const [skill, prompt, model, checks] = cut(rest, '|'); l.prod = { skill, prompt, model, checklist: cut(checks, ';') } }
  }
  return units
}

// Contrações do inglês: as duas formas valem em respostas digitadas.
const SHORT = [["I am", "I'm"], ['What is', "What's"], ["do not", "don't"], ["does not", "doesn't"], ['is not', "isn't"], ['did not', "didn't"], ['was not', "wasn't"], ['cannot', "can't"], ['are not', "aren't"], ['I would', "I'd"], ['I will', "I'll"], ['It is', "It's"], ['She is', "She's"], ['He is', "He's"], ['They are', "They're"], ['We are', "We're"], ["That is", "That's"], ['Let us', "Let's"]]
function variants(text, lang) {
  if (lang !== 'en') return [text]
  const all = new Set([text])
  for (const [a, b] of SHORT) for (const t of [...all]) { if (t.includes(a)) all.add(t.replace(a, b)); if (t.includes(b)) all.add(t.replace(b, a)) }
  return [...all]
}

// Divide em frases; "3. März" e "Sra. Braun" não terminam frase.
const sentences = (s) => s.split(/(?<=[^\d][.!?])(?<!\b(?:Sra|Sr|Ms|Mr|Dr)\.) +/)
const tokens = (s) => s.replace(/[.?!]+$/, '').replace(/,/g, '').split(/\s+/)
const others = (list, i) => [list[(i + 1) % list.length], list[(i + 2) % list.length]]
// Posição da resposta certa: fixa por exercício, para não ser sempre a mesma.
function choice(id, prompt, right, wrongs, explanation, whys) {
  let h = 0
  for (const c of id) h = (h * 33 + c.charCodeAt(0)) >>> 0
  const answer = (h >>> 3) % (wrongs.length + 1)
  const options = [...wrongs]
  options.splice(answer, 0, right)
  const why = whys && [...whys]
  why?.splice(answer, 0, '')
  return { id, type: 'choice', skill: 'reading', prompt, options, answer, explanation, ...(why ? { why } : {}) }
}

// Primeira rodada: só reconhecer (sentido, forma ou montar com as palavras dadas).
function exercise(id, p, i, all) {
  const explanation = p.rule
  // Só áudio na última: o sentido, sem ver a frase escrita.
  if (i === 4) return listen({ id, explanation }, p, others(all, i), rateOf(Number(id.slice(4, 6))), choice)
  if (i % 2 === 0) return choice(id, `O que quer dizer “${p.text}”?`, p.translation, others(all, i).map((x) => x.translation), explanation, others(all, i).map((x) => `“${x.translation}” se diz “${x.text}”.`))
  return { id, type: 'order', skill: 'writing', prompt: `Monte: “${p.translation}”`, tokens: tokens(p.text), answer: tokens(p.text).join(' '), explanation }
}
const gapOf = (id, p) => ({ id, type: 'gap', skill: 'writing', prompt: `${p.gapped} (${p.translation})`, answers: gapAnswers(p), explanation: p.rule })
const gapAnswers = (p) => [p.gap, ...(/^(I|They|We) ___/.test(p.gapped) && ['am', 'are'].includes(p.gap) ? [p.gap === 'am' ? "'m" : "'re"] : []), ...(/^(She|He) ___/.test(p.gapped) && p.gap === 'is' ? ["'s"] : [])]

// ── Palavras: nada pode ser usado antes de ser ensinado ──────────────────────
// Toda forma que aparece numa aula precisa já ter sido ensinada: por uma linha "w" ou pelo
// glossário (scripts/course/glossary-*.txt). Se faltar alguma, o gerador para com erro.
const NAMES_OK = new Set('mary tom ana julia leo lukas weber mark amy sam lucy emma paul reed reiter sara lena maria lima brown braun london paris rome rio bristol lisbon brazil spain canada japan china dutch são paulo bonn berlin münchen wien hamburg wolfsburg lissabon olinda minas brasilien deutschland'.split(' '))
const forms = (s) => (s.replace(/’/g, "'").match(/\p{L}+(?:'\p{L}+)*(?:-\p{L}+)*/gu) ?? []).map((w) => w.toLowerCase())
function glossary(lang) {
  const g = new Map()
  for (const line of readFileSync(`scripts/course/glossary-${lang}.txt`, 'utf8').split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue
    for (const item of cut(line, ';').filter(Boolean)) { const i = item.indexOf('='); g.set(item.slice(0, i).trim().toLowerCase(), item.slice(i + 1).trim()) }
  }
  return g
}
const recallOf = (s) => { const i = s.explanation.lastIndexOf(' = '); return { text: s.explanation.slice(0, i), translation: s.explanation.slice(i + 3) } }
const proofOf = (l) => { const s = l.reading.sentences[l.question.proof]; if (!s) throw new Error(`${l.title}: frase que prova não existe`); return s }
const nounOf = (term, lang) => lang === 'de' && term.match(/^(der|die|das) (\S+?)(?:, (?:die) (\S+))?$/)
// O que cada linha "w" ensina de vez (palavra única) e só nesta aula (expressão).
const single = (term, lang) => { const m = nounOf(term, lang); return m ? [m[2], m[3] ?? ''].flatMap(forms) : forms(term).length === 1 ? forms(term) : [] }
const usedIn = (l) => [...l.phrases.map((p) => p.text), ...l.phrases.map((p) => p.avoid?.right ?? ''), ...l.lines.map((x) => x.text), ...(l.real[0] ? [l.real[0].text] : []), l.prod.model].flatMap(forms)
const readIn = (l) => (l.reading ? [l.reading.title, ...l.reading.sentences.map((s) => s.text)].flatMap(forms) : [])

/** Decide o que cada aula da unidade ensina. Devolve, por aula, { items, reading }. */
function plan(unit, lang, known, gloss) {
  const out = unit.lessons.map((l) => {
    const local = new Set(l.words.flatMap((w) => forms(w.term)))
    l.words.forEach((w) => single(w.term, lang).forEach((f) => known.add(f)))
    const items = []
    for (const f of new Set(usedIn(l))) {
      if (known.has(f) || local.has(f) || NAMES_OK.has(f)) continue
      if (!gloss.has(f)) { missing.push(`${lang} U${unit.number} ${l.title}: ${f}`); continue }
      known.add(f)
      items.push({ form: f, translation: gloss.get(f) })
    }
    return { items, reading: [] }
  })
  // Palavras dos textos: divididas entre as aulas da unidade, para não virem todas de uma vez.
  const rest = []
  for (const l of unit.lessons) for (const f of new Set(readIn(l))) {
    if (known.has(f) || NAMES_OK.has(f)) continue
    if (!gloss.has(f)) { missing.push(`${lang} U${unit.number} texto: ${f}`); continue }
    known.add(f)
    rest.push({ form: f, translation: gloss.get(f) })
  }
  rest.forEach((x, i) => out[Math.floor((i * unit.lessons.length) / rest.length)].reading.push(x))
  return out
}
// Grupos de até 5, sem sobrar um grupo de 1 ou 2.
function groups(items) {
  const n = Math.ceil(items.length / 5)
  return Array.from({ length: n }, (_, i) => items.slice(Math.floor((i * items.length) / n), Math.floor(((i + 1) * items.length) / n)))
}
// Como a palavra aparece escrita no curso (em alemão, substantivo com maiúscula; em inglês, "I").
function written(form, texts) {
  const spelled = texts.flatMap((t) => t.replace(/’/g, "'").match(/\p{L}+(?:'\p{L}+)*(?:-\p{L}+)*/gu) ?? []).filter((w) => w.toLowerCase() === form)
  const starts = texts.flatMap((t) => t.split(/[.!?:]\s+|^/).map((s) => s.trim().split(/[\s,.!?]/)[0]))
  const inside = spelled.filter((w) => !starts.includes(w))
  return inside[0] ?? (/^i('|$)/.test(form) ? form.replace('i', 'I') : form)
}

const missing = []
const files = []
const all = {}
// Áudio mais rápido a cada nível.
const rateOf = (n) => (n <= 8 ? 0.8 : n <= 14 ? 0.95 : 1.05)
const escapeGap = (w) => new RegExp(`(?<![\\p{L}'])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}'])`, 'iu')
for (const lang of ['en', 'de']) {
  const units = parse(lang)
  const meta = []
  // Aulas já vistas, na ordem: cada aula nova começa recuperando a anterior e uma mais antiga.
  const seen = []
  const known = new Set()
  // Palavras já ensinadas, lição a lição (só as que valem sozinhas).
  const taught = []
  const packs = JSON.parse(readFileSync(`scripts/course/packs-${lang}.json`, 'utf8'))
  const more = parseMore(lang, sentences)
  const gloss = glossary(lang)
  for (const u of units) {
    const teach = plan(u, lang, known, gloss)
    const unitReading = u.lessons.flatMap((l) => l.reading?.sentences ?? [])
    meta.push({ number: u.number, title: u.title, canDo: u.canDo })
    u.lessons.forEach((l, k) => {
      const weekId = `${lang}-w${String(u.number).padStart(2, '0')}`
      // Duas aulas por lição: a1 palavras, a2 uso, a3 palavras…
      const idW = `${weekId}-a${2 * k + 1}`
      const id = `${weekId}-a${2 * k + 2}`
      if (l.phrases.length !== 5 || l.words.length < 6 || !(l.lines.length === 4 || (l.reading && l.question)) || !l.prod) throw new Error(`${id}: 5 frases, 6+ palavras, 4 falas (ou texto e pergunta) e 1 produção`)
      for (const w of l.words) if (w.n > 4) throw new Error(`${id}: ${w.term}`)
      const n = seen.length
      const long = (lesson, skip) => lesson.filter((p) => tokens(p.text).length >= 3 && !/[.?!] \S/.test(p.text))[skip] ?? lesson.find((p) => tokens(p.text).length >= 2)
      const recall = (n === 0 ? [] : n === 1 ? [long(seen[0], 0)] : [long(seen[n - 1], 1), long(seen[Math.max(0, n - 6)], 0)]).filter((p, i, a) => a.indexOf(p) === i).map((p, i) => ({
        id: `${id}-r${i + 1}`, type: 'order', skill: 'writing', prompt: `Você lembra? Monte: “${p.translation}”`, tokens: tokens(p.text), answer: tokens(p.text).join(' '), explanation: `${p.text} = ${p.translation}`,
      }))
      const steps = recall.slice(0, 1)
      const wordSteps = recall.slice(1).map((r) => ({ ...r, id: `${idW}-r1` }))
      // Palavras de aulas anteriores, em distâncias crescentes (1, 3, 7 e 15 lições atrás).
      const old = [...new Map([1, 1, 3, 7, 15].map((back, i) => taught[taught.length - back]?.[(i * 3 + k) % Math.max(1, taught[taught.length - back]?.length)]).filter(Boolean).map((w) => [w.translation, w])).values()]
      if (old.length >= 2) wordSteps.push({ id: `${idW}-r2`, type: 'match', skill: 'reading', prompt: 'Você lembra destas? Ligue os pares.', pairs: old, explanation: 'Palavras de aulas anteriores.' })
      const texts = [...l.phrases.map((p) => p.text), ...l.lines.map((x) => x.text), l.prod.model, ...l.real.map((r) => r.text), ...unitReading.map((s) => s.text)]
      const items = [
        ...l.words.map((w) => ({ term: w.term, translation: w.translation })),
        ...[...teach[k].items, ...teach[k].reading].map((x) => ({ term: written(x.form, texts), translation: x.translation })),
      ]
      groups(items).forEach((g, i) => {
        // Só a palavra nos pares: "der Tisch, die Tische" vira "der Tisch".
        const pairs = g.map((x) => ({ term: x.term.split(', die ')[0], translation: x.translation }))
        // Exemplo do par: a primeira frase da aula que usa uma das palavras do grupo.
        const sample = [...l.phrases, ...l.lines].find((p) => pairs.some((x) => forms(x.term).some((f) => !['der', 'die', 'das'].includes(f) && forms(p.text).includes(f))))
        wordSteps.push({ type: 'words', items: g }, { id: `${idW}-m${i + 1}`, type: 'match', skill: 'reading', prompt: 'Ligue os pares.', pairs, explanation: 'Essas palavras aparecem daqui a pouco.', ...(sample ? { example: { text: sample.text, translation: sample.translation } } : {}) })
      })
      // Fixar 3 palavras principais: do português para o idioma, com as outras como opção.
      const main = l.words.map((w) => ({ ...w, short: w.term.split(', die ')[0] }))
      const sampleOf = (w) => ({ text: l.phrases[w.n].text, translation: l.phrases[w.n].translation })
      for (const i of [0, 2, 4]) {
        const opts = others(main, i)
        if (i === 4) { wordSteps.push(listen({ id: `${idW}-k${i + 1}`, explanation: `${main[i].short} = ${main[i].translation}`, example: sampleOf(main[i]) }, { text: main[i].short, translation: main[i].translation }, opts.map((o) => ({ text: o.short, translation: o.translation })), rateOf(u.number), choice)); continue }
        wordSteps.push({ ...choice(`${idW}-k${i + 1}`, `Como se diz “${main[i].translation}”?`, main[i].short, opts.map((o) => o.short), `${main[i].short} = ${main[i].translation}`, opts.map((o) => `“${o.short}” quer dizer “${o.translation}”.`)), example: sampleOf(main[i]) })
      }
      const say = main[1]
      wordSteps.push({ id: `${idW}-d`, type: 'dictation', skill: 'listening', text: say.short, answers: [...new Set([...variants(say.short, lang), ...(nounOf(say.term, lang) ? [nounOf(say.term, lang)[2]] : [])])], explanation: say.translation, lang, example: sampleOf(say) })
      l.phrases.forEach((p, i) => {
        steps.push({ type: 'learn', text: p.text, translation: p.translation, rule: p.rule, ...(p.avoid ? { avoid: p.avoid } : {}) }, exercise(`${id}-g${i + 1}`, p, i, l.phrases))
      })
      // Outro exemplo: frase diferente, já ensinada ou desta aula, com a mesma palavra-chave.
      const pool = [...l.phrases, ...l.lines, ...seen.flat().reverse()]
      const extras = (p) => {
        const key = forms(p.gap)
        const more = pool.find((x) => x.text !== p.text && key.every((f) => forms(x.text).includes(f)))
        return { example: { text: p.text, translation: p.translation }, ...(more ? { more: { text: more.text, translation: more.translation } } : {}) }
      }
      // Segunda rodada: produzir, fora de ordem, depois de ter visto todas.
      for (const i of [3, 0, 4]) steps.push({ ...gapOf(`${id}-f${i + 1}`, l.phrases[i]), ...extras(l.phrases[i]) })
      // O erro comum, para consertar escrevendo (com duas opções, metade dos acertos seria chute).
      const fix = l.phrases.find((p) => p.avoid)
      if (fix) steps.push({ id: `${id}-c`, type: 'transform', skill: 'writing', prompt: fix.avoid.wrong, instruction: 'Está errado. Escreva do jeito certo.', answers: [...new Set([...variants(fix.avoid.right, lang), ...(fix.avoid.right.length > 12 ? variants(fix.text, lang) : [])])], explanation: fix.rule, ...extras(fix) })
      const write = l.phrases.find((p, i) => i > 0 && !p.avoid) ?? l.phrases[1]
      steps.push({ id: `${id}-t`, type: 'transform', skill: 'writing', prompt: write.translation, instruction: `Escreva em ${NAMES[lang]}. Use: ${write.gap}`, answers: variants(write.text, lang), explanation: write.rule, ...extras(write) })
      const heard = l.real[0] ?? l.phrases[2]
      steps.push({ id: `${id}-d`, type: 'dictation', skill: 'listening', text: heard.text, answers: variants(heard.text, lang), explanation: heard.translation, lang, example: { text: heard.text, translation: heard.translation } })
      if (l.reading) steps.push(l.reading, { ...choice(`${id}-q`, l.question.prompt, l.question.right, l.question.wrongs, `${l.question.right}.`, l.question.wrongs.map(() => 'A resposta está na frase do exemplo.')), example: proofOf(l) })
      else steps.push({ type: 'dialogue', lines: l.lines })
      // Exemplo nos exercícios da primeira rodada e na lembrança.
      for (const s of [...steps, ...wordSteps]) {
        const g = s.id?.match(/-g(\d)$/)
        if (g) Object.assign(s, extras(l.phrases[g[1] - 1]))
        if (/-r\d$/.test(s.id ?? '') && s.type === 'order') s.example = recallOf(s)
      }
      const vocabulary = l.words.map((w, i) => {
        const ex = l.phrases[w.n]
        const noun = lang === 'de' && w.term.match(/^(der|die|das) (\S+?)(?:, (die .+))?$/)
        const base = { id: `${idW}-v${i + 1}`, term: noun ? noun[2] : w.term, translation: w.translation, example: ex.text, exampleTranslation: ex.translation }
        return noun ? { ...base, noun: true, article: noun[1], plural: noun[3] ?? 'sem plural' } : base
      })
      // As demais palavras novas também viram cartão, com a frase da aula em que aparecem.
      const spots = [...l.phrases, ...l.real, ...l.lines]
      teach[k].items.forEach((x, i) => {
        const s = spots.find((r) => forms(r.text).includes(x.form))
        if (s) vocabulary.push({ id: `${idW}-y${i + 1}`, term: written(x.form, texts), translation: x.translation, example: s.text, exampleTranslation: s.translation })
      })
      // Palavras do texto também vão para a revisão, com a frase do texto de exemplo.
      teach[k].reading.forEach((x, i) => {
        const s = unitReading.find((r) => forms(r.text).includes(x.form))
        if (s) vocabulary.push({ id: `${idW}-x${i + 1}`, term: written(x.form, texts), translation: x.translation, example: s.text, exampleTranslation: s.translation })
      })
      const out = { id, weekId, language: lang, title: l.title, objective: l.objective, steps, production: { id: `${id}-p`, type: 'free', ...l.prod }, vocabulary: [], ...(l.real[0] ? { source: `https://tatoeba.org/sentences/show/${l.real[0].id}` } : {}) }
      const outW = {
        id: idW, weekId, language: lang, title: `Palavras: ${l.title}`, objective: 'Aprender as palavras da próxima aula.', steps: wordSteps,
        production: { id: `${idW}-p`, type: 'free', skill: 'speaking', prompt: 'Fale cada palavra em voz alta e diga o que ela quer dizer.', model: main.map((w) => w.short).join('\n'), checklist: ['Falei todas', 'Lembrei o que cada uma quer dizer', 'Ouvi de novo as que esqueci'] },
        vocabulary,
      }
      for (const x of [outW, out]) files.push([`src/content/${lang}/${x.id.slice(3)}.json`, JSON.stringify(x, null, 1) + '\n'])
      seen.push(l.phrases)
      taught.push(items.filter((x) => forms(x.term.split(', die ')[0].replace(/^(der|die|das) /, '')).length === 1).map((x) => ({ term: x.term.split(', die ')[0], translation: x.translation })))
    })
    // Aulas extras: vocabulário com frases reais, leitura (A1) e conversa.
    const weekId = `${lang}-w${String(u.number).padStart(2, '0')}`
    const pack = (packs[u.number - 1] ?? []).filter((w) => !known.has(w.term.toLowerCase()) || true)
    const m = more.get(u.number) ?? { readings: [], chats: [] }
    // Até 10 palavras por aula; a leitura vai na primeira e a conversa na segunda.
    const count = Math.max(1, Math.ceil(pack.length / 10))
    // Textos e conversas, um por aula; se faltar aula, a última leva uma leitura e uma conversa, e o resto ganha aula própria.
    const queue = [...m.readings.map((r) => ({ ...r })), ...m.chats.map((chat) => ({ chat }))]
    const extrasOf = queue.slice(0, count)
    for (const x of queue.slice(count)) { const spot = extrasOf.find((e) => (x.chat ? !e.chat : !e.reading)); if (spot) Object.assign(spot, x); else extrasOf.push(x) }
    Array.from({ length: Math.max(count, extrasOf.length) }, (_, i) => [pack.slice(Math.floor((i * pack.length) / count), Math.floor(((i + 1) * pack.length) / count)), extrasOf[i]]).forEach(([words, extra], i) => {
      if (words.length < 4 && !extra) return
      words.forEach((w) => forms(w.term).length === 1 && known.add(w.term.toLowerCase()))
      const needed = extra ? [...(extra.reading ? [extra.reading.title, ...extra.reading.sentences.map((s) => s.text)] : []), ...(extra.chat ? [extra.chat.line.text, ...extra.chat.options.flatMap((o) => [o.ok ? o.text : '', o.reply.text])] : [])].flatMap(forms) : []
      const spots = extra ? [...(extra.reading?.sentences ?? []), ...(extra.chat ? [extra.chat.line, ...extra.chat.options, ...extra.chat.options.map((o) => o.reply)] : [])].map((x) => x.text) : []
      const newForms = []
      for (const f of new Set(needed)) {
        if (known.has(f) || NAMES_OK.has(f) || f === 'anas' || f === "ana's") continue
        if (!gloss.has(f)) { missing.push(`${lang} U${u.number} extra: ${f}`); continue }
        known.add(f)
        newForms.push({ term: written(f, spots), translation: gloss.get(f) })
      }
      const x = extraLesson({ id: `${weekId}-a${7 + i}`, weekId, lang, words, more: extra, title: words.length < 4 ? (extra?.reading ? `Leitura: ${extra.reading.title}` : 'Conversa') : i === 0 ? 'Mais palavras, frases reais' : extra?.chat ? 'Mais palavras e conversa' : `Mais palavras, frases reais ${i + 1}`, tools: { choice, groups, tokens, forms, escapeGap }, rate: rateOf(u.number), newForms, older: (taught.filter((t) => t.length).at(-1) ?? []).slice(0, 4) })
      taught.push(words.filter((w) => forms(w.term).length === 1).map((w) => ({ term: w.article ? `${w.article} ${w.term}` : w.term, translation: w.translation })))
      files.push([`src/content/${lang}/${x.id.slice(3)}.json`, JSON.stringify(x, null, 1) + '\n'])
    })
  }
  all[lang] = meta
  console.log(lang, units.length, 'unidades')
}
if (missing.length) { console.error(`${missing.length} palavra(s) usadas sem serem ensinadas (inclua em "w" ou no glossário):\n${missing.join('\n')}`); process.exit(1) }
// Só grava se estiver tudo certo.
for (const [file, json] of files) writeFileSync(file, json)
writeFileSync('src/content/units.json', JSON.stringify(all, null, 1) + '\n')
