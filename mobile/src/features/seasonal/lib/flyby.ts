// Cópia do desktop (frontend/src/renderer/src/features/seasonal/lib/flyby.ts): mantenha os dois iguais.
// O trenó do Papai Noel cruzando a janela de vez em quando: de quanto em quanto
// tempo e por onde. Puro: o sorteio vem de fora.

type Rand = () => number

const between = (min: number, max: number, r: number): number => min + (max - min) * r
const MINUTE = 60_000

/** A primeira passagem vem logo (para a pessoa ver); as seguintes, de 4 a 8 minutos. */
export function flybyDelay(first: boolean, rand: Rand = Math.random): number {
  const r = rand()
  return Math.round(first ? between(25_000, 50_000, r) : between(4 * MINUTE, 8 * MINUTE, r))
}

export interface FlybyPass {
  /** Entra pela esquerda (indo para a direita) ou pela direita. */
  fromLeft: boolean
  /** Altura da passagem, em % da janela: só na metade de cima. */
  top: number
  /** Quanto sobe (negativo) ou desce durante a travessia, em vh. */
  rise: number
  /** Tamanho relativo do trenó (mais longe, menor). */
  scale: number
  /** Segundos para atravessar a janela. */
  duration: number
  /** O Papai Noel dourado: raro, quem decide é o servidor (traz o presente dourado). */
  golden: boolean
  /** Segundos da travessia em que o Papai Noel joga um presente (festiveShow.ts). */
  tosses?: number[]
}

export function flybyPass(rand: Rand = Math.random): FlybyPass {
  return {
    fromLeft: rand() < 0.5,
    top: Math.round(between(6, 42, rand())),
    rise: Math.round(between(-10, 10, rand())),
    scale: Math.round(between(0.8, 1.1, rand()) * 100) / 100,
    duration: Math.round(between(9, 14, rand()) * 10) / 10,
    golden: false
  }
}

/** A passagem do Papai Noel dourado: maior, mais devagar e no alto, quase reta. */
export function goldenPass(rand: Rand = Math.random): FlybyPass {
  return {
    fromLeft: rand() < 0.5,
    top: Math.round(between(10, 28, rand())),
    rise: Math.round(between(-4, 4, rand())),
    scale: 1.2,
    duration: Math.round(between(14, 17, rand()) * 10) / 10,
    golden: true
  }
}
