import { pickFromGallery } from '../../../shared/lib/pickFromGallery'
import type { ProofImage } from './conductForm'

/** Abre a galeria para escolher as provas (várias de uma vez); desistir devolve lista vazia. */
export async function pickProofs(): Promise<ProofImage[]> {
  const assets = await pickFromGallery({ allowsMultipleSelection: true })
  return assets.map((a) => ({ uri: a.uri, name: a.fileName ?? 'prova.jpg', mimeType: a.mimeType ?? 'image/jpeg', size: a.fileSize ?? 0 }))
}
