import { Card, Screen } from '../components/ui'
import { Mascot, MASCOTS, MASCOT_ORDER } from '../components/mascots/Mascots'
import { TOTAL_WEEKS } from '../content/curriculum'

export function About() {
  return (
    <Screen title="Sobre o curso" back="/more">
      <div className="grid gap-4">
        <Card>
          <h2 className="font-bold mb-2">O que este curso é</h2>
          <ul className="list-disc pl-5 grid gap-1 text-sm">
            <li>{TOTAL_WEEKS} unidades de aulas curtas: palavras, uso e mais vocabulário com frases reais. Cada unidade com um objetivo prático (“pedir comida”, “comprar uma passagem”).</li>
            <li>Aulas curtas, uma ideia por tela: uma frase com áudio, a regra em uma linha e logo um exercício.</li>
            <li>Gramática sem jargão: padrões simples como “Eu sou = I'm”.</li>
            <li>Nenhuma palavra é usada antes de ser ensinada: primeiro vem a aula de palavras, depois a de uso.</li>
            <li>Toda aula lembra as anteriores; você primeiro reconhece cada frase e depois produz, e cada erro vem com o motivo e um exemplo. A correção fica para o fim da lição.</li>
            <li>Na revisão você reconhece a palavra, depois escreve e completa a frase.</li>
            <li>Revisão espaçada do vocabulário e acompanhamento por habilidade: ouvir, ler, escrever, falar.</li>
            <li>Você estuda quando pode. O app registra os dias de estudo, sem cobrar.</li>
            <li>No fim, um kit exportável para continuar sozinho — o objetivo é você não precisar mais do app.</li>
          </ul>
        </Card>
        <Card>
          <h2 className="font-bold mb-3">A turma</h2>
          <ul className="grid gap-3">
            {MASCOT_ORDER.map((id) => (
              <li key={id} className="flex items-center gap-3">
                <Mascot id={id} size={48} decorative />
                <span><b>{MASCOTS[id].name}</b>, {MASCOTS[id].animal}<span className="block text-sm muted">{MASCOTS[id].role}</span></span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <h2 className="font-bold mb-2">O que este curso não é</h2>
          <ul className="list-disc pl-5 grid gap-1 text-sm">
            <li>Não promete fluência. As metas seguem o seu nível inicial e o tempo que você dedica.</li>
            <li>Percorre os temas e estruturas centrais de A1, A2 e B1. Chegar ao nível também pede ouvir, ler e conversar fora do app. As verificações internas não são certificações.</li>
            <li>Não tem vidas, castigos por faltar nem bloqueios.</li>
            <li>Não há tutor de IA nem nota de pronúncia. O app pode mostrar o que o navegador entendeu da sua fala, se você pedir.</li>
          </ul>
        </Card>
        <Card>
          <h2 className="font-bold mb-2">Metas realistas</h2>
          <p className="text-sm">Com as {TOTAL_WEEKS} unidades, você terá praticado do primeiro “oi” até contar histórias, dar opinião, escrever um e-mail formal e reclamar com educação. As aulas sozinhas não somam as horas de estudo de um B1: converse, leia e ouça também. Um nível oficial exige um exame reconhecido (Cambridge, IELTS, Goethe, telc).</p>
        </Card>
      </div>
      <Card className="mt-4">
        <h2 className="font-bold mb-2">Fontes</h2>
        <ul className="list-disc pl-5 grid gap-1 text-sm">
          <li>Frases reais dos ditados e das aulas de vocabulário: <a className="underline" href="https://tatoeba.org">Tatoeba</a>, CC BY 2.0 FR, por seus colaboradores. Algumas traduções foram adaptadas. O link da frase aparece no fim da aula.</li>
          <li>Voz em inglês: Kokoro-82M, Apache 2.0. Voz em alemão: Thorsten (CC0), com Piper. São vozes sintéticas.</li>
          <li>Vocabulário de inglês conferido com: The CEFR-J Wordlist Version 1.5, Yukio Tono, Tokyo University of Foreign Studies.</li>
          <li>Vocabulário de alemão conferido com: <a className="underline" href="https://github.com/hermitdave/FrequencyWords">FrequencyWords</a>, Hermit Dave, CC BY-SA 4.0.</li>
        </ul>
      </Card>
    </Screen>
  )
}
