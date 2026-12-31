// A foto aberta no editor e o arquivo que sai dele. O navegador já aplica a orientação do EXIF, e o
// arquivo gravado pelo canvas não leva metadado nenhum (GPS, aparelho, data).
import type { Size } from './cropBox'
import type { EditState } from './editState'
import { byteBudget, editedName, encodeWithin, planOutput, type Encoding } from './encodePlan'
import { HEAD_BYTES, stillImageType, type StillType } from './imageKind'
import { renderScene } from './renderScene'

export interface Photo {
  file: File
  type: StillType
  natural: Size
  image: HTMLImageElement
  /** Cópia menor, para a prévia não redesenhar 48 MP a cada movimento. */
  preview: HTMLCanvasElement
}

const PREVIEW_SIDE = 2048
export const UNREADABLE = 'Não foi possível abrir essa imagem.'
export const FAILED = 'Não foi possível gerar a imagem.'

/** O tipo da imagem parada, ou null se o arquivo não dá para editar. */
export async function editableType(file: Blob): Promise<StillType | null> {
  const head = await file.slice(0, HEAD_BYTES).arrayBuffer()
  return stillImageType(new Uint8Array(head))
}

function canvasOf({ width, height }: Size): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error(FAILED)
  return { canvas, ctx }
}

function previewOf(image: HTMLImageElement, natural: Size): HTMLCanvasElement {
  const scale = Math.min(1, PREVIEW_SIDE / Math.max(natural.width, natural.height))
  const size = {
    width: Math.max(1, Math.round(natural.width * scale)),
    height: Math.max(1, Math.round(natural.height * scale))
  }
  const { canvas, ctx } = canvasOf(size)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, 0, 0, size.width, size.height)
  return canvas
}

/** Abre a foto de uma URL local (blob:) do próprio arquivo. */
export async function openPhoto(file: File, url: string): Promise<Photo> {
  const type = await editableType(file)
  if (!type) throw new Error(UNREADABLE)
  const image = new Image()
  image.src = url
  await image.decode().catch(() => {
    throw new Error(UNREADABLE)
  })
  const natural = { width: image.naturalWidth, height: image.naturalHeight }
  return { file, type, natural, image, preview: previewOf(image, natural) }
}

const encodeCanvas = (canvas: HTMLCanvasElement, { type, quality }: Encoding): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error(FAILED))), type, quality)
  })

/** O arquivo com tudo aplicado, no formato do original e sem metadados. */
export async function exportPhoto(photo: Photo, state: EditState): Promise<File> {
  const { image, crop, out, scale } = planOutput(photo.natural, state)
  const { canvas, ctx } = canvasOf(out)
  try {
    renderScene(ctx, { source: photo.image, natural: photo.natural, image, state, view: crop, scale })
    const blob = await encodeWithin(
      photo.type,
      byteBudget(photo.file.size),
      (encoding) => encodeCanvas(canvas, encoding),
      (b) => b.size
    )
    // O navegador que não grava WebP devolve PNG: vale o tipo do que saiu.
    const type = blob.type as StillType
    return new File([blob], editedName(photo.file.name, type), { type })
  } finally {
    canvas.width = 0
    canvas.height = 0
  }
}
