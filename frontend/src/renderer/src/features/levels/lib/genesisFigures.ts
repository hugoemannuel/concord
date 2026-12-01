import type { GenesisStage } from './genesisStage'

/**
 * As cinco constelações gigantes do marco 90, uma por marco anterior, como
 * num atlas celeste: estrelas (x, y em [-1, 1], y para baixo, e o brilho) e
 * as linhas que as ligam. Só dados e a posição de cada uma na tela.
 */
export interface Figure {
  key: 'leviathan' | 'colossus' | 'dragon' | 'diamond' | 'ring'
  /** Cor da nebulosa que acende quando a figura fecha. */
  color: string
  /** Segunda cor (o miolo da nebulosa). */
  deep: string
  stars: readonly (readonly [number, number, number])[]
  edges: readonly (readonly [number, number])[]
  /** A figura tem uma sombra no meio (o anel de luz do 80). */
  shadow?: boolean
}

export const FIGURES: readonly Figure[] = [
  {
    // 40: o leviatã saindo do mar: boca aberta, nadadeira nas costas e cauda.
    key: 'leviathan',
    color: '#60a5fa',
    deep: '#1d4ed8',
    stars: [
      [0.96, -0.62, 0.7],
      [0.62, -0.84, 0.8],
      [0.4, -0.58, 1],
      [0.98, -0.26, 0.6],
      [0.58, -0.36, 0.5],
      [0.32, -0.12, 0.6],
      [0.1, -0.5, 0.7],
      [-0.08, -0.88, 0.8],
      [-0.32, -0.3, 0.6],
      [-0.12, 0.26, 0.6],
      [-0.5, 0.24, 0.7],
      [-0.72, 0.5, 0.6],
      [-1, 0.24, 0.8],
      [-0.86, 0.94, 0.8]
    ],
    edges: [
      [1, 0],
      [0, 4],
      [4, 3],
      [3, 5],
      [1, 2],
      [2, 6],
      [6, 7],
      [7, 8],
      [6, 8],
      [8, 10],
      [5, 9],
      [9, 10],
      [10, 11],
      [11, 12],
      [11, 13],
      [12, 13]
    ]
  },
  {
    // 50: o colosso de cristal de braços erguidos: cabeça lapidada, ombros largos, pernas abertas.
    key: 'colossus',
    color: '#c084fc',
    deep: '#7e22ce',
    stars: [
      [0, -0.64, 0.9],
      [-0.13, -0.5, 0.5],
      [0.13, -0.5, 0.5],
      [0, -0.34, 0.6],
      [-0.44, -0.32, 0.9],
      [0.44, -0.32, 0.9],
      [-0.76, -0.54, 0.6],
      [-0.58, -0.98, 1],
      [0.78, -0.52, 0.6],
      [0.6, -0.98, 1],
      [0, 0.12, 0.8],
      [-0.34, 0.5, 0.5],
      [-0.5, 0.98, 0.7],
      [0.34, 0.5, 0.5],
      [0.5, 0.98, 0.7]
    ],
    edges: [
      [0, 1],
      [0, 2],
      [1, 3],
      [2, 3],
      [3, 4],
      [3, 5],
      [4, 6],
      [6, 7],
      [5, 8],
      [8, 9],
      [4, 10],
      [5, 10],
      [10, 11],
      [11, 12],
      [10, 13],
      [13, 14]
    ]
  },
  {
    // 60: o dragão em voo: cabeça com chifre, asas abertas e cauda em S.
    key: 'dragon',
    color: '#fb7185',
    deep: '#b91c1c',
    stars: [
      [-1, -0.04, 0.6],
      [-0.82, -0.22, 1],
      [-0.74, -0.46, 0.6],
      [-0.86, 0.08, 0.5],
      [-0.55, -0.08, 0.6],
      [-0.25, -0.02, 0.8],
      [0.25, 0.08, 0.7],
      [0.55, 0.32, 0.6],
      [0.82, 0.18, 0.6],
      [1, 0.44, 0.8],
      [-0.52, -0.78, 0.6],
      [-0.05, -1, 0.9],
      [0.38, -0.8, 0.8],
      [0.64, -0.42, 0.7],
      [-0.2, 0.4, 0.5],
      [0.28, 0.48, 0.5]
    ],
    edges: [
      [0, 1],
      [1, 2],
      [0, 3],
      [1, 4],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 7],
      [7, 8],
      [8, 9],
      [5, 10],
      [10, 4],
      [5, 11],
      [11, 12],
      [12, 13],
      [13, 6],
      [5, 14],
      [6, 15]
    ]
  },
  {
    // 70: o diamante lapidado (mesa, coroa, cintura e a ponta embaixo).
    key: 'diamond',
    color: '#67e8f9',
    deep: '#0e7490',
    stars: [
      [-0.38, -0.62, 0.8],
      [0.38, -0.62, 0.8],
      [-0.9, -0.2, 0.7],
      [-0.3, -0.2, 0.5],
      [0.3, -0.2, 0.5],
      [0.9, -0.2, 0.7],
      [0, 0.98, 1],
      [0.62, -0.98, 0.6]
    ],
    edges: [
      [0, 1],
      [0, 2],
      [1, 5],
      [2, 3],
      [3, 4],
      [4, 5],
      [0, 3],
      [1, 4],
      [2, 6],
      [3, 6],
      [4, 6],
      [5, 6]
    ]
  },
  {
    // 80: um anel de luz torto em volta de uma sombra.
    key: 'ring',
    color: '#a5b4fc',
    deep: '#4338ca',
    shadow: true,
    stars: [
      [0.92, -0.08, 0.7],
      [0.66, -0.58, 0.6],
      [0.12, -0.86, 0.8],
      [-0.46, -0.74, 0.6],
      [-0.9, -0.3, 0.7],
      [-0.86, 0.3, 0.6],
      [-0.4, 0.74, 1],
      [0.2, 0.84, 0.6],
      [0.7, 0.5, 0.7]
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 7],
      [7, 8],
      [8, 0]
    ]
  }
]

export interface FigureSlot {
  x: number
  y: number
  /** Meia largura da figura (px). */
  r: number
}

/** Onde fica cada figura (fração da tela), em volta do centro livre para o eclipse. */
const WIDE: readonly (readonly [number, number])[] = [
  [0.2, 0.73],
  [0.11, 0.3],
  [0.39, 0.2],
  [0.76, 0.21],
  [0.85, 0.7]
]
const TALL: readonly (readonly [number, number])[] = [
  [0.35, 0.89],
  [0.26, 0.12],
  [0.74, 0.21],
  [0.25, 0.65],
  [0.75, 0.74]
]

export function figureSlots(st: GenesisStage): FigureSlot[] {
  const table = st.landscape ? WIDE : TALL
  const r = st.landscape ? Math.min(st.h * 0.2, st.w * 0.14) : Math.min(st.w * 0.2, st.h * 0.11)
  return table.map(([fx, fy]) => ({ x: st.w * fx, y: st.h * fy, r }))
}
