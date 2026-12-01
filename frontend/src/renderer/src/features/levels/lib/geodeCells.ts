/**
 * Retalhos irregulares de um retângulo (marco 50): grade com os vértices e
 * os meios das arestas tremidos, mas compartilhados entre vizinhos, para os
 * pedaços encaixarem sem fresta. Coordenadas normalizadas (0–1). Serve para
 * os estilhaços do monólito e para o talho do número, faceta por faceta.
 */

export interface Cells {
  /** Polígono de cada pedaço (x, y alternados, 0–1). */
  polys: Float32Array[]
  /** Centro de cada pedaço. */
  cx: Float32Array
  cy: Float32Array
}

export function makeCells(cols: number, rows: number, r: () => number, jitter = 0.32): Cells {
  // Vértices da grade (bordas presas no retângulo).
  const vx = (i: number): number => (i === 0 || i === cols ? i / cols : (i + (r() - 0.5) * jitter) / cols)
  const vy = (j: number): number => (j === 0 || j === rows ? j / rows : (j + (r() - 0.5) * jitter) / rows)
  const X: number[][] = []
  const Y: number[][] = []
  for (let i = 0; i <= cols; i++) {
    X.push([])
    Y.push([])
    for (let j = 0; j <= rows; j++) {
      X[i].push(vx(i))
      Y[i].push(vy(j))
    }
  }
  // Meio de cada aresta interna, tremido para o lado (bordas de fora ficam retas).
  const mid = (ax: number, ay: number, bx: number, by: number, inner: boolean): number[] => {
    const k = inner ? (r() - 0.5) * jitter * 0.5 : 0
    return [(ax + bx) / 2 + (by - ay) * k, (ay + by) / 2 - (bx - ax) * k]
  }
  const H: number[][][] = []
  const V: number[][][] = []
  for (let i = 0; i < cols; i++) {
    H.push([])
    for (let j = 0; j <= rows; j++) H[i].push(mid(X[i][j], Y[i][j], X[i + 1][j], Y[i + 1][j], j > 0 && j < rows))
  }
  for (let i = 0; i <= cols; i++) {
    V.push([])
    for (let j = 0; j < rows; j++) V[i].push(mid(X[i][j], Y[i][j], X[i][j + 1], Y[i][j + 1], i > 0 && i < cols))
  }
  const polys: Float32Array[] = []
  const cx: number[] = []
  const cy: number[] = []
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const p = [
        X[i][j], Y[i][j], ...H[i][j],
        X[i + 1][j], Y[i + 1][j], ...V[i + 1][j],
        X[i + 1][j + 1], Y[i + 1][j + 1], ...H[i][j + 1],
        X[i][j + 1], Y[i][j + 1], ...V[i][j]
      ]
      polys.push(Float32Array.from(p))
      let sx = 0
      let sy = 0
      for (let k = 0; k < p.length; k += 2) {
        sx += p[k]
        sy += p[k + 1]
      }
      cx.push(sx / (p.length / 2))
      cy.push(sy / (p.length / 2))
    }
  }
  return { polys, cx: Float32Array.from(cx), cy: Float32Array.from(cy) }
}
