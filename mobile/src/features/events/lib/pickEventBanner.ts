import * as ImagePicker from 'expo-image-picker'
import { useCropStore } from '../../profile/store/cropStore'
import { uploadEventBanner } from '../api/events'
import { eventErrorMessage } from './eventErrors'

/** Os formatos do desktop: GIF não. */
const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp']

export type BannerPick = { ok: true; bannerId: string; uri: string } | { ok: false; error: string }

/** Abre a galeria e o recorte 16:9 do app, e já envia o banner; null se a pessoa desistiu. */
export async function pickEventBanner(serverId: string): Promise<BannerPick | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1 })
  const asset = result.canceled ? undefined : result.assets[0]
  if (!asset) return null
  const mimeType = asset.mimeType ?? 'image/jpeg'
  if (!ACCEPTED.includes(mimeType)) return { ok: false, error: 'Use uma imagem PNG, JPEG ou WEBP.' }
  const file = await useCropStore.getState().open({ kind: 'event', file: { uri: asset.uri, name: asset.fileName ?? 'banner.jpg', mimeType } })
  if (!file) return null
  try {
    return { ok: true, uri: file.uri, bannerId: await uploadEventBanner(serverId, file) }
  } catch (err) {
    return { ok: false, error: eventErrorMessage(err) }
  }
}
