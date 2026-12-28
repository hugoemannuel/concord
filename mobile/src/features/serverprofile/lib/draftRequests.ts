// Adaptado do desktop (serverprofile/lib/draftRequests.ts): os pedidos do editor viram resultado ou null com o aviso já mostrado.
import * as ImagePicker from 'expo-image-picker'
import { showToast } from '../../../shared/store/toastStore'
import { actionErrorMessage } from '../../servers/lib/permissionErrors'
import { applyServerTag, clearServerTag, updateServerProfile, uploadServerProfileImage, type ProfilePatch, type ServerCard, type ServerTag, type UploadedImage } from '../api/serverProfile'
import { prepareArt, type ArtUse } from './prepareArt'

export async function savePatch(serverId: string, patch: ProfilePatch): Promise<ServerCard | null> {
  try {
    return await updateServerProfile(serverId, patch)
  } catch (err) {
    showToast(actionErrorMessage(err, 'Não foi possível salvar.'), 'error')
    return null
  }
}

/** Escolhe, prepara e envia a imagem; devolve a URL e se anima. Quem grava é o salvar. null = desistiu ou falhou. */
export async function pickAndUpload(serverId: string, use: ArtUse): Promise<UploadedImage | null> {
  // Sem recorte e com o arquivo como está: recortar ou comprimir deixaria o GIF parado.
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1 })
  const asset = result.canceled ? undefined : result.assets[0]
  if (!asset) return null
  const { uri, fileName, mimeType, fileSize = 0, width, height } = asset
  try {
    const ready = await prepareArt({ uri, name: fileName ?? 'imagem.jpg', mimeType: mimeType ?? 'image/jpeg', size: fileSize, width, height }, use)
    if ('problem' in ready) {
      showToast(ready.problem, 'error')
      return null
    }
    return await uploadServerProfileImage(serverId, ready.file, ready.still)
  } catch (err) {
    showToast(actionErrorMessage(err, 'Não foi possível enviar a imagem. Tente de novo.'), 'error')
    return null
  }
}

/** Usa a tag do servidor (null = deixa de usar) e devolve a que ficou em uso. */
export async function chooseMyTag(serverId: string | null): Promise<ServerTag | null> {
  if (serverId) return (await applyServerTag(serverId)).tag
  await clearServerTag()
  return null
}
