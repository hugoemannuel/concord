/**
 * A malha de cortes do marco 70: anéis tortos em volta do diamante com mais
 * pontos a cada anel, ligados em triângulos. As arestas que saem do centro
 * são os cortes das lâminas; as facetas (triângulos) são os cacos da tela.
 * Só geometria, sem canvas.
 */

export interface LumenMesh {
  /** Vértices em [x0, y0, x1, y1…]. */
  pts: Float32Array
  /** Triângulos: três índices de vértice cada. */
  tris: Uint16Array
  /** Arestas sem repetição: dois índices cada. */
  edges: Uint16Array
  /** Ângulo (a partir do centro) do meio de cada aresta. */
  edgeAngle: Float32Array
  /** A aresta sai do centro (corte de lâmina) ou dá a volta (fecha a malha). */
  edgeRadial: Uint8Array
}

/** Raios dos anéis: crescem em progressão até passar do canto mais longe. */
export function ringRadii(first: number, reach: number): number[] {
  const out = [0]
  let r = Math.max(8, first)
  while (r < reach * 1.25) {
    out.push(r)
    r *= 1.55
  }
  out.push(r)
  return out
}

function ringPoints(
  radii: number[],
  r: () => number
): { pts: number[]; start: number[]; count: number[] } {
  const pts: number[] = [0, 0]
  const start = [0]
  const count = [1]
  for (let k = 1; k < radii.length; k++) {
    const n = 5 + 3 * k
    const turn = r() * Math.PI * 2
    start.push(pts.length / 2)
    count.push(n)
    for (let j = 0; j < n; j++) {
      const a = turn + ((j + (r() - 0.5) * 0.6) / n) * Math.PI * 2
      const rad = radii[k] * (0.84 + r() * 0.32)
      pts.push(Math.cos(a) * rad, Math.sin(a) * rad)
    }
  }
  return { pts, start, count }
}

const angleOf = (pts: number[], i: number, from: number): number => {
  const a = Math.atan2(pts[i * 2 + 1], pts[i * 2])
  return (((a - from) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
}

/** Ordem dos pontos de um anel por ângulo, a partir de `from`. */
function sortedRing(pts: number[], start: number, n: number, from: number): number[] {
  const idx = Array.from({ length: n }, (_, j) => start + j)
  return idx.sort((a, b) => angleOf(pts, a, from) - angleOf(pts, b, from))
}

/**
 * Costura dois anéis vizinhos em triângulos, andando pelos ângulos a partir
 * do primeiro ponto de dentro (o de fora começa pelo último antes dele).
 */
function stitch(pts: number[], inner: number[], outer: number[], tris: number[]): void {
  const from = Math.atan2(pts[inner[0] * 2 + 1], pts[inner[0] * 2])
  const n = inner.length
  const m = outer.length
  const ia = (i: number): number => (i >= n ? Math.PI * 2 : angleOf(pts, inner[i], from))
  const oa = (j: number): number =>
    j === 0 ? angleOf(pts, outer[m - 1], from) - Math.PI * 2 : angleOf(pts, outer[j - 1], from)
  const iv = (i: number): number => inner[i % n]
  const ov = (j: number): number => (j === 0 ? outer[m - 1] : outer[j - 1])
  let i = 0
  let j = 0
  while (i < n || j < m) {
    if (j >= m || (i < n && ia(i + 1) < oa(j + 1))) {
      tris.push(iv(i), ov(j), iv(i + 1))
      i++
    } else {
      tris.push(iv(i), ov(j), ov(j + 1))
      j++
    }
  }
}

function collectEdges(tris: number[]): number[] {
  const seen = new Set<number>()
  const edges: number[] = []
  for (let i = 0; i < tris.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const a = tris[i + k]
      const b = tris[i + ((k + 1) % 3)]
      const key = a < b ? a * 65536 + b : b * 65536 + a
      if (seen.has(key)) continue
      seen.add(key)
      edges.push(a, b)
    }
  }
  return edges
}

/** A malha em volta da origem (a cena desloca para o centro do número). */
export function makeMesh(first: number, reach: number, r: () => number): LumenMesh {
  const radii = ringRadii(first, reach)
  const { pts, start, count } = ringPoints(radii, r)
  const tris: number[] = []
  const ring1 = sortedRing(pts, start[1], count[1], 0)
  for (let j = 0; j < ring1.length; j++) tris.push(0, ring1[j], ring1[(j + 1) % ring1.length])
  for (let k = 1; k < radii.length - 1; k++) {
    const inner = sortedRing(pts, start[k], count[k], 0)
    const from = Math.atan2(pts[inner[0] * 2 + 1], pts[inner[0] * 2])
    stitch(pts, inner, sortedRing(pts, start[k + 1], count[k + 1], from), tris)
  }
  const edges = collectEdges(tris)
  const ringOf = (v: number): number => {
    let k = 0
    while (k + 1 < start.length && v >= start[k + 1]) k++
    return k
  }
  const n = edges.length / 2
  const edgeAngle = new Float32Array(n)
  const edgeRadial = new Uint8Array(n)
  for (let e = 0; e < n; e++) {
    const a = edges[e * 2]
    const b = edges[e * 2 + 1]
    edgeAngle[e] = Math.atan2(pts[a * 2 + 1] + pts[b * 2 + 1], pts[a * 2] + pts[b * 2])
    edgeRadial[e] = ringOf(a) !== ringOf(b) ? 1 : 0
  }
  return {
    pts: new Float32Array(pts),
    tris: new Uint16Array(tris),
    edges: new Uint16Array(edges),
    edgeAngle,
    edgeRadial
  }
}
