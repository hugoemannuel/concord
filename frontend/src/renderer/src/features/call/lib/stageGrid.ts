/** Proporção dos quadros do palco: 16:9, como uma tela. */
const ASPECT = 16 / 9

export interface StageGrid {
  cols: number
  width: number
  height: number
}

/** Tamanho do quadro com `cols` colunas: o maior 16:9 que cabe na largura e na altura. */
function fit(count: number, cols: number, width: number, height: number, gap: number): StageGrid {
  const rows = Math.ceil(count / cols)
  const byWidth = (width - gap * (cols - 1)) / cols
  const byHeight = ((height - gap * (rows - 1)) / rows) * ASPECT
  const w = Math.max(0, Math.min(byWidth, byHeight))
  return { cols, width: w, height: w / ASPECT }
}

/**
 * Grade do palco: quantas colunas deixam o quadro 16:9 maior, todos do mesmo
 * tamanho e sem passar do espaço (largura × altura, com `gap` entre eles).
 */
export function bestGrid(count: number, width: number, height: number, gap: number): StageGrid {
  let best: StageGrid = { cols: 1, width: 0, height: 0 }
  if (count < 1 || width <= 0 || height <= 0) return best
  for (let cols = 1; cols <= count; cols++) {
    const g = fit(count, cols, width, height, gap)
    if (g.width > best.width) best = g
  }
  return best
}
