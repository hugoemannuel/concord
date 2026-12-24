// Adaptado do desktop (serverprofile/lib/draftRequests.ts): os pedidos do editor viram resultado ou null com o aviso já mostrado.
import * as ImagePicker from 'expo-image-picker'
import { showToast } from '../../../shared/store/toastStore'
import { imageFileError } from '../../profile/lib/profileValidation'
import { actionErrorMessage } from '../../servers/lib/permissionErrors'
import { applyServerTag, clearServerTag, updateServerProfile, uploadServerProfileImage, type ProfilePatch, type ServerCard, type ServerTag } from '../api/serverProfile'

export async function savePatch(serverId: string, patch: ProfilePatch): Promise<ServerCard | null> {
  try {
    return await updateServerProfile(serverId, patch)
  } catch (err) {
    showToast(actionErrorMessage(err, 'Não foi possível salvar.'), 'error')
    return null
  }
}

/** Escolhe (com recorte), confere e envia a imagem; devolve a URL. Quem grava é o salvar. null = desistiu ou falhou. */
export async function pickAndUpload(serverId: string, aspect: [number, number]): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect, quality: 0.9 })
  const asset = result.canceled ? undefined : result.assets[0]
  if (!asset) return null
  const file = { uri: asset.uri, name: asset.fileName ?? 'imagem.jpg', mimeType: asset.mimeType ?? 'image/jpeg' }
  const problem = imageFileError({ type: file.mimeType, size: asset.fileSize ?? 0 })
  if (problem) {
    showToast(problem, 'error')
    return null
  }
  try {
    return (await uploadServerProfileImage(serverId, file)).url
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
