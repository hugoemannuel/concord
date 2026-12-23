// O que as cenas de festa usam para desenhar. É o pedaço do canvas do navegador
// que o app também tem sobre o Skia (profile/lib/skia/skiaCtx.ts). Portada do
// desktop (features/festas/lib/cena): mudou lá, muda aqui.

export type Rand = () => number

export interface CenaGradient {
  addColorStop(offset: number, color: string): void
}

export interface CenaCtx {
  beginPath(): void
  moveTo(x: number, y: number): void
  lineTo(x: number, y: number): void
  arc(x: number, y: number, radius: number, start: number, end: number): void
  fill(): void
  stroke(): void
  fillRect(x: number, y: number, w: number, h: number): void
  createRadialGradient(
    x0: number,
    y0: number,
    r0: number,
    x1: number,
    y1: number,
    r1: number
  ): CenaGradient
  fillStyle: string | CenaGradient
  strokeStyle: string | CenaGradient
  globalAlpha: number
  globalCompositeOperation: string
  lineWidth: number
  lineCap: string
}

export const between = (min: number, max: number, r: number): number => min + (max - min) * r
export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v))
export const pick = <T>(list: readonly T[], r: number): T =>
  list[Math.min(list.length - 1, Math.floor(r * list.length))]
