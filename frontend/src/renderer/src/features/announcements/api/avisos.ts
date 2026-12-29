import { request } from '../../../shared/api/client'
import { uploadTo } from '../../../shared/api/upload'

/** Quem recebe o aviso (todos, uma conta específica ou um servidor). */
export type AvisoTargetType = 'todos' | 'usuario' | 'servidor'

/** Backend: internal/aviso (ADR 0093). Cartão enviado pelo time tech, sem publicar versão. */
export interface Aviso {
  id: string
  title: string
  text: string
  /** Caminho no servidor ("" = sem imagem). */
  image_url: string
  /** Vazio = sem botão. */
  button_label: string
  /** "app:<tela>" ou um endereço https. */
  button_target: string
  /** Ausente em servidores antigos (= "todos"). */
  target_type?: AvisoTargetType
  target_id?: string
  target_label?: string
  created_at: string
  expires_at: string
  /** Tirado do ar antes da hora (só no histórico). */
  ended_at?: string
}

export interface AvisosView {
  announcements: Aviso[]
  /** É do time tech: pode enviar e encerrar. */
  can_manage: boolean
}

export interface AvisoInput {
  title: string
  text: string
  button_label: string
  button_target: string
  days: number
  target_type?: AvisoTargetType
  target_id?: string
}

/** A lista inteira do que está no ar, quando um aviso é enviado ou encerrado. */
export const AVISO_UPDATE = 'aviso:update'

const PATH = '/avisos'

export function fetchAvisos(): Promise<AvisosView> {
  return request<AvisosView>(PATH)
}

export async function fetchAvisoHistory(): Promise<Aviso[]> {
  return (await request<{ announcements: Aviso[] }>(`${PATH}/historico`)).announcements
}

/** A imagem vai no mesmo pedido, para não sobrar upload sem aviso. */
export function sendAviso(input: AvisoInput, image: File | null): Promise<Aviso> {
  const data = JSON.stringify(input)
  if (!image) return request<Aviso>(PATH, { method: 'POST', body: data })
  return uploadTo<Aviso>(PATH, { fields: { data }, files: [{ field: 'file', blob: image, filename: image.name }] })
}

export function endAviso(id: string): Promise<void> {
  return request<void>(`${PATH}/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
