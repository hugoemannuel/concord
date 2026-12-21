// Os pedidos do editor: viram resultado ou null com o aviso já mostrado, para os
// hooks só cuidarem do estado.

import { showToast } from '../../../shared/store/toastStore'
import { actionErrorMessage } from '../../servers/lib/permissionErrors'
import {
  applyServerTag,
  clearServerTag,
  updateServerProfile,
  uploadServerProfileImage,
  type ProfilePatch,
  type ServerCard,
  type ServerTag,
  type UploadedImage
} from '../api/serverProfile'
import { prepareArtImage, type ArtUse } from './bannerImageFile'

export async function savePatch(serverId: string, patch: ProfilePatch): Promise<ServerCard | null> {
  try {
    return await updateServerProfile(serverId, patch)
  } catch (err) {
    showToast.error(actionErrorMessage(err, 'Não foi possível salvar.'))
    return null
  }
}

/** Confere, prepara e envia a imagem; devolve a URL e se anima (quem grava é o salvar). */
export async function uploadPicked(serverId: string, file: File, use: ArtUse): Promise<UploadedImage | null> {
  try {
    const ready = await prepareArtImage(file, use)
    if ('problem' in ready) {
      showToast.error(ready.problem)
      return null
    }
    return await uploadServerProfileImage(serverId, ready.file, ready.still)
  } catch {
    showToast.error('Não foi possível enviar a imagem. Tente de novo.')
    return null
  }
}

/** Usa a tag do servidor (null = deixa de usar) e devolve a que ficou em uso. */
export async function chooseMyTag(serverId: string | null): Promise<ServerTag | null> {
  if (serverId) return (await applyServerTag(serverId)).tag
  await clearServerTag()
  return null
}
