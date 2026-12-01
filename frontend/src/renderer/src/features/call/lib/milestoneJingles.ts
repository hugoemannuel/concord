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
  // 50, Ametista: sinos de cristal e um acorde que brilha.
  'milestone-crystals': [
    ...run([Fs6, Cs7, A6, E7], 0, 0.18, 0.5, 0.18),
    ...chord([A5, E6, A6], 1.0, 1.0, 0.18),
    soft(E7, 1.2, 0.6, 0.08)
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
  // 70, Diamante: glissando de vidro subindo e acorde lídio claro.
  'milestone-prism': [
    ...run([C6, D6, E6, Fs6, G6, A6, C7, D7, E7], 0, 0.045, 0.08, 0.3),
    ...chord([D6, Fs6, A6, Cs7], 0.6, 1.0, 0.18)
  ],
  // 80, Obsidiana: tudo é sugado (glissando descendo), silêncio e explosão.
  'milestone-blackhole': [
    glide(700, 55, 0, 1.4, 0.35),
    glide(1050, 80, 0.1, 1.3, 0.2, 'triangle'),
    glide(90, 35, 1.55, 0.6, 0.45),
    ...chord([C5, G5, C6], 1.75, 0.8, 0.1, 'triangle')
  ],
  // 90, Celestial: celesta piscando como estrelas e acorde suave.
  'milestone-constellation': [
    ...run([E6, G6, C7, A6, D7, G6, E7, C7], 0, 0.15, 0.35, 0.25),
    ...chord([C6, E6, G6], 1.45, 1.0, 0.2),
    soft(G7, 1.6, 0.7, 0.1)
  ],
  // 100, Lendário: fanfarra "tã-tã-tã-tãããã" que sobe e acorde grande.
  'milestone-legendary': [
    ...run([G5, G5, G5], 0, 0.13, 0.1, 0.45, 'triangle'),
    soft(C6, 0.39, 0.4, 0.45, 'triangle'),
    soft(D6, 0.85, 0.12, 0.45, 'triangle'),
    soft(E6, 1.0, 0.5, 0.45, 'triangle'),
    ...chord([C5, E5, G5, C6], 1.55, 1.2, 0.17, 'triangle'),
    soft(E7, 1.7, 0.9, 0.1)
  ]
} satisfies Record<string, Note[]>
