import { useCropStore } from '../../store/cropStore'
import { ImageCropSheet } from './ImageCropSheet'

/** O "Editar imagem" aberto de qualquer tela que escolhe foto (perfil, grupo, bot, webhook). */
export function ImageCropHost() {
  const request = useCropStore((s) => s.request)
  const finish = useCropStore((s) => s.finish)
  return request ? <ImageCropSheet key={request.file.uri} request={request} onDone={finish} /> : null
}
