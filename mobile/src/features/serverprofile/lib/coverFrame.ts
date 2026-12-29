// Onde desenhar a imagem de fundo para ela cobrir a área apoiada na posição escolhida (o background-size: cover com
// background-position do desktop, que a imagem do aparelho não tem). Puro.

export interface Size {
  width: number
  height: number
}

export interface Frame extends Size {
  left: number
  top: number
}

/** Quanto da sobra fica de cada lado: 0 = encostada no começo, 1 = no fim. */
function anchor(id: string, start: string, end: string): number {
  if (id.split('-').includes(start)) return 0
  return id.split('-').includes(end) ? 1 : 0.5
}

/** Quanto a imagem anda (sem o zero negativo). */
const slide = (spare: number, at: number): number => spare * at || 0

/** null: sem os dois tamanhos (ou no centro), a própria imagem se ajeita. */
export function coverFrame(box: Size | null, image: Size | null, position: string | undefined): Frame | null {
  if (!position || !box || !image || image.width <= 0 || image.height <= 0) return null
  const scale = Math.max(box.width / image.width, box.height / image.height)
  const width = image.width * scale
  const height = image.height * scale
  return { width, height, left: slide(box.width - width, anchor(position, 'left', 'right')), top: slide(box.height - height, anchor(position, 'top', 'bottom')) }
}
