/**
 * Forno das peças da coroação (marco 100): a montagem só agenda as pinturas
 * pesadas (os nove mundos, a coroa, as asas, os fogos), cada uma com o
 * instante em que vai aparecer. Por quadro o forno pinta no máximo uma peça
 * adiantada, mais as que já estão para entrar em cena (nunca falta peça, nem
 * pulando quadros), e a cena começa sem travar.
 */

interface Job {
  /** Instante (ms) em que a peça tem que estar pronta. */
  by: number
  paint: () => void
  done: boolean
}

export interface ApexBakery {
  jobs: Job[]
  next: number
}

export const makeApexBakery = (): ApexBakery => ({ jobs: [], next: 0 })

/** Agenda uma pintura para estar pronta em `by` ms (a lista fica em ordem de prazo). */
export function schedule(bakery: ApexBakery, by: number, paint: () => void): void {
  const job = { by, paint, done: false }
  const at = bakery.jobs.findIndex((j) => j.by > by)
  if (at < 0) bakery.jobs.push(job)
  else bakery.jobs.splice(at, 0, job)
}

/** Quanto antes do prazo a peça tem que estar pronta (cobre a peça entrando de leve). */
const LEAD = 120

/** Pinta o que está para entrar em cena e mais uma peça adiantada. */
export function bakeAt(bakery: ApexBakery, t: number): void {
  let extra = 1
  for (let i = bakery.next; i < bakery.jobs.length; i++) {
    const job = bakery.jobs[i]
    if (job.done) continue
    if (job.by > t + LEAD && extra-- <= 0) break
    job.paint()
    job.done = true
  }
  while (bakery.next < bakery.jobs.length && bakery.jobs[bakery.next].done) bakery.next++
}

export const bakedAll = (bakery: ApexBakery): boolean => bakery.next >= bakery.jobs.length

/**
 * Textura pixel a pixel em pedaços de `chunk` linhas, um pedaço por tarefa
 * (o forno espalha pelos quadros). `row` pinta a linha y nos dados RGBA; sem
 * ImageData (como nos testes) a textura fica vazia e a cena segue.
 */
export function bakeRows(
  bakery: ApexBakery,
  by: number,
  tex: { g: CanvasRenderingContext2D; w: number; h: number },
  chunk: number,
  row: (y: number, d: Uint8ClampedArray, w: number) => void
): void {
  let img: ImageData | null = null
  const parts = Math.ceil(tex.h / chunk)
  for (let k = 0; k < parts; k++) {
    schedule(bakery, by + k * 0.01, () => {
      img ??= imageOf(tex)
      if (!img) return
      for (let y = k * chunk; y < Math.min(tex.h, (k + 1) * chunk); y++) row(y, img.data, tex.w)
      if (k === parts - 1) tex.g.putImageData(img, 0, 0)
    })
  }
}

function imageOf(tex: { g: CanvasRenderingContext2D; w: number; h: number }): ImageData | null {
  const img = tex.g.createImageData(tex.w, tex.h) as ImageData | undefined
  return img && img.data && img.data.length === tex.w * tex.h * 4 ? img : null
}
