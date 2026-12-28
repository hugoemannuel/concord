import { fileTooLarge } from '../../../shared/lib/fileTooLarge'
import * as ImagePicker from 'expo-image-picker'
import { MAX_BANNER_BYTES, uploadEventBanner } from '../api/events'
import { eventErrorMessage } from './eventErrors'

const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp']

export type BannerPick = { ok: true; bannerId: string; uri: string } | { ok: false; error: string }

/** Por que a imagem não serve de banner (null = serve). O servidor confere de novo pelos bytes. */
export function bannerImageError(file: { mimeType: string; size?: number }): string | null {
  if (!ACCEPTED.includes(file.mimeType)) return 'Use uma imagem PNG, JPEG ou WEBP.'
  return (file.size ?? 0) > MAX_BANNER_BYTES ? fileTooLarge(MAX_BANNER_BYTES, 'essa imagem', file.size) : null
}

/** Abre a galeria e já envia o banner; null se a pessoa desistiu. */
export async function pickEventBanner(serverId: string): Promise<BannerPick | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [16, 9], quality: 1 })
  const asset = result.canceled ? undefined : result.assets[0]
  if (!asset) return null
  const mimeType = asset.mimeType ?? 'image/jpeg'
  const problem = bannerImageError({ mimeType, size: asset.fileSize })
  if (problem) return { ok: false, error: problem }
  try {
    return { ok: true, uri: asset.uri, bannerId: await uploadEventBanner(serverId, { uri: asset.uri, name: asset.fileName ?? 'banner.jpg', mimeType }) }
  } catch (err) {
    return { ok: false, error: eventErrorMessage(err) }
  }
}
