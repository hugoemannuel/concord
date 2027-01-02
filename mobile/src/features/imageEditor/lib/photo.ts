// A foto aberta no editor e o arquivo que sai dele. O Skia já aplica a orientação do EXIF ao abrir, e o arquivo
// gravado por ele não leva metadado nenhum (GPS, aparelho, data).
import { ImageFormat, Skia, type SkImage } from '@shopify/react-native-skia'
import { File, FileMode, Paths } from 'expo-file-system'
import type { PickedFile } from '../../chat/lib/attachments'
import { openImage, sizeOf } from '../../profile/lib/crop/skiaMedia'
import type { Size } from './cropBox'
import type { EditState } from './editState'
import { byteBudget, editedName, encodeWithin, planOutput, tooBigToEdit, type Encoding } from './encodePlan'
import { HEAD_BYTES, stillImageType, type StillType } from './imageKind'
import { renderScene } from './renderScene'

export interface Photo {
  file: PickedFile
  type: StillType
  natural: Size
}

export const UNREADABLE = 'Não foi possível abrir essa imagem.'
export const TOO_BIG = 'Essa foto é grande demais para editar no celular.'
export const FAILED = 'Não foi possível gerar a imagem.'

/** O tipo da imagem parada, ou null se o arquivo não dá para editar (ou não abre). */
export function editableType(uri: string): StillType | null {
  try {
    const handle = new File(uri).open(FileMode.ReadOnly)
    try {
      return stillImageType(handle.readBytesSync(HEAD_BYTES))
    } finally {
      handle.close()
    }
  } catch {
    return null
  }
}

/** Lê só o tamanho da foto: os pixels ficam para a hora de gravar. */
export async function openPhoto(file: PickedFile): Promise<Photo> {
  const type = editableType(file.uri)
  if (!type) throw new Error(UNREADABLE)
  const image = await openImage(file.uri).catch(() => {
    throw new Error(UNREADABLE)
  })
  const natural = sizeOf(image)
  image.dispose()
  if (tooBigToEdit(natural)) throw new Error(TOO_BIG)
  return { file, type, natural }
}

const FORMAT: Record<StillType, ImageFormat> = {
  'image/jpeg': ImageFormat.JPEG,
  'image/png': ImageFormat.PNG,
  'image/webp': ImageFormat.WEBP
}

interface Encoded {
  bytes: Uint8Array
  type: StillType
}

function encode(picture: SkImage, { type, quality }: Encoding): Encoded {
  const bytes = picture.encodeToBytes(FORMAT[type], Math.round(quality * 100))
  if (!bytes) throw new Error(FAILED)
  return { bytes, type }
}

let sequence = 0

function save({ bytes, type }: Encoded, original: PickedFile, { width, height }: Size): PickedFile {
  const name = editedName(original.name, type)
  const file = new File(Paths.cache, `editada-${Date.now()}-${++sequence}.${name.split('.').pop()}`)
  file.create({ overwrite: true })
  file.write(bytes)
  return { uri: file.uri, name, mimeType: type, size: bytes.byteLength, width, height }
}

/** Desenha o resultado e solta a foto original da memória antes de codificar. */
async function render(photo: Photo, state: EditState): Promise<{ picture: SkImage; out: Size }> {
  const plan = planOutput(photo.natural, state)
  const image = await openImage(photo.file.uri)
  const surface = Skia.Surface.Make(plan.out.width, plan.out.height)
  if (!surface) throw new Error(FAILED)
  renderScene(surface.getCanvas(), image, photo.natural, plan, state)
  const picture = surface.makeImageSnapshot()
  image.dispose()
  surface.dispose()
  return { picture, out: plan.out }
}

/** O arquivo com tudo aplicado, no formato do original e sem metadados. */
export async function exportPhoto(photo: Photo, state: EditState): Promise<PickedFile> {
  const { picture, out } = await render(photo, state)
  try {
    const encoded = await encodeWithin(photo.type, byteBudget(photo.file.size), (e) => encode(picture, e), (r) => r.bytes.byteLength)
    return save(encoded, photo.file, out)
  } finally {
    picture.dispose()
  }
}
