import { request } from '../../../shared/api/client'
import { uploadFile, type UploadFile } from '../../../shared/api/upload'
import type { Aviso, AvisoTargetType } from './avisos'

// O lado de quem envia avisos (backend: internal/aviso, ADR 0093; só o time tech).
// Porte do desktop (frontend/src/renderer/src/features/announcements/api/avisos.ts).

export interface AvisoInput {
  title: string
  text: string
  button_label: string
  button_target: string
  days: number
  target_type: AvisoTargetType
  /** Vazio para todos. */
  target_id: string
}

const PATH = '/avisos'

export async function fetchAvisoHistory(): Promise<Aviso[]> {
  return (await request<{ announcements: Aviso[] }>(`${PATH}/historico`)).announcements
}

/** A imagem vai no mesmo pedido, para não sobrar upload sem aviso. */
export function sendAviso(input: AvisoInput, image: UploadFile | null): Promise<Aviso> {
  const data = JSON.stringify(input)
  if (!image) return request<Aviso>(PATH, { method: 'POST', body: data })
  return uploadFile<Aviso>(PATH, image, { data })
}

export function endAviso(id: string): Promise<void> {
  return request<void>(`${PATH}/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
