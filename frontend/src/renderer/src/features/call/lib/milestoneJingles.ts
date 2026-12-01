import { chord, glide, run, soft, type Note } from './soundNotes'

// Notas (Hz).
const A2 = 110
const A3 = 220
const E4 = 329.63
const A4 = 440
const C5 = 523.25
const Cs5 = 554.37
const E5 = 659.25
const G5 = 783.99
const A5 = 880
const C6 = 1046.5
const Cs6 = 1108.73
const D6 = 1174.66
const E6 = 1318.51
const Fs6 = 1479.98
const G6 = 1567.98
const A6 = 1760
const Cs7 = 2217.46
const C7 = 2093
const D7 = 2349.32
const E7 = 2637.02
const G7 = 3135.96
const D5 = 587.33
const A1 = 55

/**
 * Jingles dos marcos (10, 20 … 100): um por animação, no clima dela. Todos
 * sintetizados, com volume abaixo das vozes (ver sounds.test.ts).
 */
export const MILESTONE_JINGLES = {
  // 10, Prata: moedas tilintando, cascata de "plins" metálicos.
  'milestone-coins': [
    ...run([E7, G7], 0, 0.06, 0.14, 0.3, 'triangle'),
    ...run([D7, E7], 0.22, 0.06, 0.14, 0.3, 'triangle'),
    ...run([C7, D7], 0.42, 0.06, 0.14, 0.3, 'triangle'),
    ...run([G6, C7], 0.6, 0.05, 0.12, 0.3, 'triangle'),
    ...chord([C7, G7], 0.8, 0.6, 0.3, 'triangle')
  ],
  // 20, Ouro: baque grave da onda e um acorde dourado subindo.
  'milestone-shockwave': [
    glide(150, 50, 0, 0.5, 0.3),
    ...chord([C5, E5, G5], 0.1, 0.5, 0.15, 'triangle'),
    ...run([C6, E6, G6, C7], 0.6, 0.08, 0.16, 0.3),
    ...chord([C6, G6], 0.95, 0.6, 0.22, 'triangle')
  ],
  // 30, Esmeralda: corrida pentatônica tipo flauta e folhas tremulando.
  'milestone-vines': [
    ...run([G5, A5, C6, D6, E6, G6], 0, 0.09, 0.17, 0.3),
    ...run([D6, G6, D6, G6], 0.6, 0.07, 0.08, 0.25, 'triangle'),
    ...chord([G5, D6, G6], 1.0, 0.8, 0.2)
  ],
  // 40, Safira: trovão longe, a onda crescendo, a quebra (no impacto, 1,5 s)
  // e um arpejo de bolhas descendo até o acorde do fundo do mar.
  'milestone-ripple': [
    glide(90, 45, 0.24, 0.6, 0.25),
    glide(110, 330, 0.6, 0.9, 0.15, 'triangle'),
    glide(300, 55, 1.5, 0.45, 0.2),
    ...[E6, Cs6, A5, E5].flatMap((f, i) => [
      soft(f, 1.7 + i * 0.15, 0.28, 0.14),
      soft(f * 1.004, 1.7 + i * 0.15, 0.28, 0.14)
    ]),
    ...chord([A5, E6, A6], 2.45, 0.5, 0.2)
  ],
  // 50, Ametista: o chão racha (ronco), a queda (assobio descendo), três
  // sinos de cristal na erupção com o rosnado do colosso acordando, o soco
  // (2,35 s) com o vidro tilintando e o acorde do talho; o tempo congela em
  // silêncio.
  'milestone-crystals': [
    glide(70, 42, 0, 0.6, 0.22),
    glide(900, 160, 0.62, 0.8, 0.1, 'triangle'),
    soft(E6, 1.42, 0.3, 0.14),
    glide(98, 70, 1.5, 0.6, 0.15, 'triangle'),
    soft(A6, 1.59, 0.3, 0.14),
    soft(Cs7, 1.77, 0.35, 0.14),
    glide(320, 48, 2.35, 0.45, 0.25),
    ...run([G7, E7, Cs7, A6, E6], 2.37, 0.04, 0.1, 0.12),
    ...chord([A5, E6, A6], 2.65, 0.33, 0.15)
  ],
  // 60, Rubi: o chão roncando, a explosão do vulcão (0,64 s), o guincho do
  // dragão saindo da cratera, o vento do mergulho, o rugido e o impacto do
  // sopro (2,65 s) com o papel estalando e o metal da forja tinindo.
  'milestone-fire': [
    glide(55, 45, 0, 0.62, 0.18, 'sawtooth'),
    glide(160, 40, 0.64, 0.6, 0.25),
    ...chord([A3, E4], 0.66, 0.4, 0.1, 'square'),
    glide(500, 1300, 1.25, 0.3, 0.08, 'sawtooth'),
    glide(900, 200, 1.9, 0.4, 0.1, 'triangle'),
    glide(70, 110, 2.35, 0.3, 0.2, 'sawtooth'),
    glide(300, 50, 2.65, 0.35, 0.25),
    soft(A2, 2.65, 0.35, 0.15),
    ...run([E6, Cs6, A5, E5], 2.68, 0.04, 0.06, 0.08, 'triangle'),
    ...chord([A4, Cs5, E5], 2.7, 0.3, 0.08, 'triangle')
  ],
  // 70, Diamante: o feixe acende o cristal (um "ping"), glissando de vidro na
  // refração, a tela se parte no impacto (1,5 s: estalo grave e acorde lídio) e
  // o voo pela nave sobe até a pedra no fim do túnel.
  'milestone-prism': [
    soft(E7, 0.5, 0.35, 0.18),
    ...run([C6, D6, E6, Fs6, G6, A6, C7, D7], 0.62, 0.1, 0.12, 0.22),
    glide(400, 60, 1.5, 0.4, 0.22),
    ...chord([D6, Fs6, A6, Cs7], 1.5, 0.7, 0.1),
    glide(220, 880, 1.65, 1.2, 0.12, 'triangle'),
    ...chord([D6, A6, E7], 2.4, 0.6, 0.12)
  ],
  // 80, Obsidiana: tudo é sugado (glissando descendo contra um tom que sobe
  // até o horizonte), silêncio absoluto no traço branco (2,5 s) e o ponto
  // estourando no túnel (2,8 s). O resto da viagem é só imagem (jingle ≤ 3 s).
  'milestone-blackhole': [
    glide(640, 48, 0.25, 2.2, 0.3),
    glide(220, 880, 1.0, 1.45, 0.1, 'triangle'),
    glide(70, 35, 1.9, 0.55, 0.25),
    glide(110, 900, 2.8, 0.2, 0.2, 'triangle'),
    ...chord([C6, G6, C7], 2.8, 0.2, 0.1)
  ],
  // 90, Celestial ("Gênese"): três batidas no escuro, cada uma mais forte, o
  // Big Bang (0,6 s, com o tremor), o vento das galáxias subindo e a celesta
  // das constelações acendendo (até 3 s, como os outros jingles).
  'milestone-constellation': [
    ...[0.11, 0.28, 0.43].map((at, i) => soft(A2, at, 0.14, 0.12 + 0.06 * i)),
    glide(160, 40, 0.6, 0.7, 0.3),
    soft(C7, 0.6, 0.5, 0.1),
    glide(220, 880, 0.85, 1.1, 0.08, 'triangle'),
    ...run([E6, G6, C7, A6, D7], 2.0, 0.17, 0.3, 0.2),
    soft(G7, 2.4, 0.55, 0.08)
  ],
  // 100, Lendário ("A coroação"): os nove selos acendendo em escala, o portal
  // abrindo, um sopro subindo a cada mundo da travessia (cada um mais agudo),
  // o redemoinho da convergência apertando, o batimento no silêncio (4,87 s),
  // o estrondo da coroação (5 s), a coroa cravando, uma nota por letra de
  // LENDÁRIO e o acorde final (até ~6,5 s: o jingle vai até o clímax).
  'milestone-legendary': [
    ...run([C5, D5, E5, G5, A5, C6, D6, E6, G6], 0.1, 0.08, 0.35, 0.12, 'triangle'),
    glide(200, 900, 0.78, 0.3, 0.12, 'triangle'),
    glide(A1, 110, 0.9, 2.7, 0.1),
    ...[0.9, 1.37, 1.79, 2.16, 2.48, 2.77, 3.02, 3.24, 3.43].map((at, i) =>
      glide(130 * 1.14 ** i, 260 * 1.14 ** i, at, 0.22, 0.06, 'triangle')
    ),
    glide(220, 1320, 3.6, 1.1, 0.1, 'triangle'),
    glide(110, 55, 3.8, 0.9, 0.12),
    soft(A1, 4.87, 0.14, 0.25),
    glide(160, 40, 5.0, 0.7, 0.3),
    ...chord([C5, E5, G5], 5.0, 0.5, 0.08, 'triangle'),
    soft(E6, 5.45, 0.5, 0.1),
    ...run([C5, E5, G5, C6, E6, G6, C7, E7], 5.6, 0.085, 0.2, 0.1, 'triangle'),
    ...chord([C5, E5, G5, C6], 6.2, 0.3, 0.08, 'triangle')
  ]
} satisfies Record<string, Note[]>
