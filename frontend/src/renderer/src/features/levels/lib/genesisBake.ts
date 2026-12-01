import { pixels, type Tex } from './genesisNoise'

/**
 * Forno das texturas pixel a pixel do marco 90 (nebulosas, planetas, aurora).
 * A montagem só cria os canvas e as ImageData; as linhas são calculadas aos
 * poucos nos quadros do "nada" (0–450 ms, quando a tela é só um ponto), para a
 * cena começar sem travar. Tudo pronto antes de alguma textura aparecer.
 */

/** Pinta a linha y da textura em `d` (dados RGBA da ImageData). */
export type RowPainter = (y: number, d: Uint8ClampedArray, w: number) => void

interface Job {
  rows: number
  done: number
  step: (i: number) => void
  finish: () => void
}

export interface Bakery {
  jobs: Job[]
  rows: number
  done: number
}

export const makeBakery = (): Bakery => ({ jobs: [], rows: 0, done: 0 })

const push = (bakery: Bakery, job: Job): void => {
  bakery.jobs.push(job)
  bakery.rows += job.rows
}

/** Agenda a textura (sem ImageData, como nos testes, ela fica vazia e a cena segue). */
export function bake(bakery: Bakery, tex: Tex | null, row: RowPainter): Tex | null {
  const img = tex && pixels(tex)
  if (tex && img) {
    push(bakery, {
      rows: tex.h,
      done: 0,
      step: (y) => row(y, img.data, tex.w),
      finish: () => tex.g.putImageData(img, 0, 0)
    })
  }
  return tex
}

/** Agenda uma pintura inteira (vale `weight` linhas na conta do forno). */
export function task(bakery: Bakery, weight: number, paint: () => void): void {
  push(bakery, { rows: weight, done: 0, step: (i) => i === 0 && paint(), finish: () => {} })
}

/** Até onde o forno tem que estar no instante t (fração das linhas). */
export const BAKE_BY = 450
export const bakeTarget = (t: number): number => (t >= BAKE_BY ? 1 : Math.max(0, t) / BAKE_BY)

/** Calcula linhas até chegar na fração `upTo` do total; fecha cada textura quando ela acaba. */
export function bakeUntil(bakery: Bakery, upTo: number): void {
  const goal = Math.ceil(bakery.rows * Math.min(1, upTo))
  for (const job of bakery.jobs) {
    if (bakery.done >= goal) return
    if (job.done >= job.rows) continue
    while (job.done < job.rows && bakery.done < goal) {
      job.step(job.done)
      job.done++
      bakery.done++
    }
    if (job.done === job.rows) job.finish()
  }
}

export const baked = (bakery: Bakery): boolean => bakery.done >= bakery.rows
