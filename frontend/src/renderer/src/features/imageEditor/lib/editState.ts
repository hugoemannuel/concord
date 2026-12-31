// O que a pessoa fez na foto (girar, espelhar, recortar, riscar) e o desfazer. Nada mexe no arquivo
// original: a edição é uma lista de decisões, aplicada só ao confirmar.
import { FULL_BOX, fitRatio, type Box, type Point, type Size } from './cropBox'

export interface Stroke {
  color: string
  /** Espessura em relação ao lado maior da imagem. */
  width: number
  points: Point[]
}

export interface EditState {
  /** Quartos de volta no sentido horário, depois de espelhar. */
  turns: number
  flip: boolean
  crop: Box
  /** Proporção travada, em pixels (16/9); null = livre. */
  ratio: number | null
  strokes: Stroke[]
}

export const ORIGINAL: EditState = {
  turns: 0,
  flip: false,
  crop: FULL_BOX,
  ratio: null,
  strokes: []
}

/** O tamanho da imagem depois de girar. */
export function orientedSize(natural: Size, turns: number): Size {
  return turns % 2 === 0 ? natural : { width: natural.height, height: natural.width }
}

const mapPoints = (strokes: Stroke[], to: (p: Point) => Point): Stroke[] =>
  strokes.map((s) => ({ ...s, points: s.points.map(to) }))

/** Gira 90° no sentido horário: o recorte e os riscos vão junto. */
export function rotateRight(s: EditState): EditState {
  const { x, y, w, h } = s.crop
  return {
    turns: (s.turns + 1) % 4,
    flip: s.flip,
    crop: { x: 1 - y - h, y: x, w: h, h: w },
    ratio: s.ratio && 1 / s.ratio,
    strokes: mapPoints(s.strokes, (p) => ({ x: 1 - p.y, y: p.x }))
  }
}

/** Espelha na horizontal o que está na tela. */
export function mirror(s: EditState): EditState {
  return {
    ...s,
    turns: (4 - s.turns) % 4,
    flip: !s.flip,
    crop: { ...s.crop, x: 1 - s.crop.x - s.crop.w },
    strokes: mapPoints(s.strokes, (p) => ({ x: 1 - p.x, y: p.y }))
  }
}

/** Trava (ou solta, com null) a proporção; travar já encaixa o recorte nela. */
export function withRatio(s: EditState, ratio: number | null, natural: Size): EditState {
  if (ratio === null) return { ...s, ratio }
  return { ...s, ratio, crop: fitRatio(s.crop, ratio, orientedSize(natural, s.turns)) }
}

export interface RatioOption {
  label: string
  ratio: number
}

const BASE_RATIOS: [number, number][] = [
  [1, 1],
  [4, 3],
  [16, 9]
]

const same = (a: number, b: number | null): boolean => b !== null && Math.abs(a - b) < 0.001

/** As proporções na barra: a que está em uso aparece deitada ou em pé, como foi escolhida. */
export function ratioOptions(current: number | null): (RatioOption & { selected: boolean })[] {
  return BASE_RATIOS.map(([w, h]) =>
    same(h / w, current)
      ? { label: `${h}:${w}`, ratio: h / w, selected: true }
      : { label: `${w}:${h}`, ratio: w / h, selected: same(w / h, current) }
  )
}

/** Tocar de novo na proporção escolhida troca deitado por em pé (4:3 ↔ 3:4). */
export const nextRatio = (option: { ratio: number; selected: boolean }): number =>
  option.selected ? 1 / option.ratio : option.ratio

const isFull = ({ x, y, w, h }: Box): boolean =>
  Math.abs(x) + Math.abs(y) + Math.abs(1 - w) + Math.abs(1 - h) < 0.0005

/** A imagem sairia igual à original? */
export function isUntouched(s: EditState): boolean {
  return s.turns === 0 && !s.flip && isFull(s.crop) && s.strokes.length === 0
}

export interface History {
  past: EditState[]
  now: EditState
  /** Ajustes seguidos do mesmo tipo (segurar a seta) contam como um só no desfazer. */
  tag: string | null
}

const MAX_UNDO = 100

export const startHistory = (now: EditState): History => ({ past: [], now, tag: null })

export function commit(h: History, next: EditState, tag: string | null = null): History {
  if (tag !== null && tag === h.tag) return { ...h, now: next }
  return { past: [...h.past, h.now].slice(-MAX_UNDO), now: next, tag }
}

export function undo(h: History): History {
  const last = h.past.at(-1)
  return last ? { past: h.past.slice(0, -1), now: last, tag: null } : h
}
