import type { ReactNode } from 'react'
import { Mascot, MASCOT_ORDER, type MascotId, type Mood } from './mascots/Mascots'

// O curso é uma viagem: cada unidade acontece numa paisagem do Brasil, sempre a
// mesma para a mesma unidade, para o aluno se localizar só de olhar.
// Desenhos próprios em SVG, 390×260; as cores trocam no tema escuro (index.css).

const PLACES = ['mata', 'praia', 'serra', 'sertao', 'lagoa'] as const
export type Place = (typeof PLACES)[number]

export const placeOf = (unit: number): Place => PLACES[(unit - 1) % PLACES.length]
export const guideOf = (unit: number): MascotId => MASCOT_ORDER[(unit - 1) % MASCOT_ORDER.length]

const Palm = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-5 0 Q2 -55 14 -98 L22 -96 Q10 -50 7 0 Z" fill="var(--s-trunk)" />
    <path d="M18 -98 Q-18 -128 -46 -92 Q-14 -106 18 -98 Q-10 -84 -22 -56 Q0 -84 18 -98 Q46 -132 78 -98 Q46 -106 18 -98 Q48 -86 54 -54 Q38 -82 18 -98 Z" fill="var(--s-leaf)" />
  </g>
)
const Leafy = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-5 0 L-4 -60 L5 -60 L6 0 Z" fill="var(--s-trunk)" />
    <path d="M0 -122 C34 -124 52 -96 42 -72 C40 -44 -38 -42 -42 -72 C-52 -98 -30 -122 0 -122 Z" fill="var(--s-leaf)" />
    <path d="M-28 -84 C-26 -106 -8 -112 4 -110 C-12 -104 -20 -96 -28 -84 Z" fill="var(--s-leaf2)" />
  </g>
)
const Araucaria = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-4 0 L-2 -104 L3 -104 L5 0 Z" fill="var(--s-trunk)" />
    <path d="M-46 -104 Q-40 -88 0 -90 Q40 -88 46 -104 Q22 -96 0 -98 Q-22 -96 -46 -104 Z M-34 -122 Q-28 -106 0 -108 Q28 -106 34 -122 Q14 -114 0 -116 Q-14 -114 -34 -122 Z M-28 -82 Q-20 -72 0 -74 Q20 -72 28 -82 Q10 -78 0 -80 Q-10 -78 -28 -82 Z" fill="var(--s-leaf)" />
  </g>
)
const Cactus = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill="none" stroke="var(--s-leaf)" strokeWidth={15} strokeLinecap="round" strokeLinejoin="round">
    <path d="M0 4 V-92 M0 -32 H-26 V-62 M0 -46 H24 V-78" />
  </g>
)
const Cloud = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 0 C-20 0 -20 -22 0 -22 C4 -40 34 -42 40 -24 C62 -28 68 0 48 0 Z" fill="var(--s-cloud)" />
)
/** O calçadão: ondas de pedra portuguesa no chão da praia. */
const Promenade = () => (
  <g>
    <rect x={0} y={222} width={390} height={40} fill="var(--s-pave)" />
    {[232, 248].map((y) => <path key={y} d={`M-20 ${y} ${Array.from({ length: 12 }, () => 'q10 -11 20 0 t20 0').join(' ')}`} fill="none" stroke="var(--s-pave2)" strokeWidth={5} />)}
  </g>
)

const ART: Record<Place, () => ReactNode> = {
  mata: () => <>
    <Cloud x={50} y={84} /><Cloud x={270} y={60} s={0.8} />
    <path d="M0 172 Q60 128 120 160 T250 148 T390 160 V262 H0 Z" fill="var(--s-far)" />
    <Leafy x={34} y={216} s={1.1} /><Leafy x={352} y={212} s={1.3} /><Leafy x={300} y={206} s={0.8} /><Leafy x={84} y={206} s={0.75} />
    <path d="M0 204 Q110 178 210 204 T390 198 V262 H0 Z" fill="var(--s-ground)" />
    <path d="M196 262 Q150 238 214 224 T204 200 L214 201 Q246 216 226 228 T262 262 Z" fill="var(--s-path)" />
  </>,
  praia: () => <>
    <circle cx={72} cy={76} r={30} fill="var(--s-sun)" /><Cloud x={150} y={70} s={0.8} />
    <path d="M212 170 C226 126 244 86 264 88 C290 90 292 150 318 170 Z" fill="var(--s-far)" />
    <path d="M300 170 C318 142 336 132 352 138 L390 156 V172 Z" fill="var(--s-far2)" />
    <rect x={0} y={166} width={390} height={44} fill="var(--s-water)" />
    <path d="M30 182 h44 M150 190 h60 M280 180 h40" stroke="var(--s-cloud)" strokeWidth={3} strokeLinecap="round" opacity={0.6} />
    <path d="M0 208 Q100 192 210 204 T390 198 V262 H0 Z" fill="var(--s-path)" />
    <Palm x={40} y={224} s={1.1} /><Palm x={344} y={226} s={0.85} /><Promenade />
  </>,
  serra: () => <>
    <Cloud x={60} y={64} s={0.8} /><Cloud x={236} y={88} />
    <path d="M0 176 L64 106 L112 152 L186 84 L256 150 L312 110 L390 170 V262 H0 Z" fill="var(--s-far)" />
    <path d="M0 196 Q90 150 190 186 T390 178 V262 H0 Z" fill="var(--s-far2)" />
    <Araucaria x={52} y={214} s={1.1} /><Araucaria x={104} y={206} s={0.75} /><Araucaria x={344} y={212} s={1.2} />
    <path d="M0 208 Q120 188 220 210 T390 204 V262 H0 Z" fill="var(--s-ground)" />
    <path d="M180 262 Q230 240 190 226 T214 208 L224 209 Q208 220 228 230 T240 262 Z" fill="var(--s-path)" />
  </>,
  sertao: () => <>
    <circle cx={304} cy={96} r={38} fill="var(--s-sun)" /><Cloud x={64} y={74} s={0.7} />
    <path d="M0 186 L40 132 L132 132 L150 160 L214 164 L240 142 L316 142 L346 180 L390 184 V262 H0 Z" fill="var(--s-far)" />
    <path d="M0 206 Q100 188 200 202 T390 196 V262 H0 Z" fill="var(--s-ground)" />
    <Cactus x={54} y={222} /><Cactus x={346} y={218} s={0.8} />
    <path d="M190 262 Q150 238 210 226 T200 202 L212 202 Q240 218 224 230 T256 262 Z" fill="var(--s-path)" />
  </>,
  lagoa: () => <>
    <circle cx={86} cy={84} r={26} fill="var(--s-sun)" /><Cloud x={246} y={72} />
    <path d="M0 168 Q50 140 110 158 T240 154 T390 150 V262 H0 Z" fill="var(--s-far)" />
    <path d="M0 184 Q190 160 390 184 V262 H0 Z" fill="var(--s-water)" />
    <path d="M70 198 h56 M250 194 h64" stroke="var(--s-cloud)" strokeWidth={3} strokeLinecap="round" opacity={0.6} />
    <Palm x={352} y={212} s={1.05} /><Leafy x={28} y={214} s={0.9} />
    <path d="M0 214 Q120 198 220 212 T390 206 V262 H0 Z" fill="var(--s-ground)" />
    <g stroke="var(--s-leaf)" strokeWidth={4} strokeLinecap="round"><path d="M78 216 V186 M88 218 V178 M98 216 V190 M300 212 V184 M310 212 V176" /></g>
  </>,
}

/** Paisagem com a turma dentro. O conteúdo (children) fica no céu. */
export function Scene({ unit, children, guide, mood, crew, height = 300, className = '' }: {
  unit: number; children?: ReactNode; guide?: MascotId | null; mood?: Mood; crew?: boolean; height?: number; className?: string
}) {
  const place = placeOf(unit)
  const Art = ART[place]
  const who = guide === undefined ? guideOf(unit) : guide
  return (
    <div className={`scene scene-${place} ${className}`} style={{ minHeight: height }}>
      <svg className="scene-art" viewBox="0 0 390 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><Art /></svg>
      {children && <div className="scene-sky">{children}</div>}
      {crew
        ? <div className="scene-crew" aria-hidden="true">{MASCOT_ORDER.map((id) => <Mascot key={id} id={id} mood={mood} size={72} decorative />)}</div>
        : who && <div className="scene-guide" aria-hidden="true"><Mascot id={who} mood={mood} size={Math.round(height * 0.42)} decorative /></div>}
    </div>
  )
}
