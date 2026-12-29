import { request } from '../../../shared/api/client'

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
  /** É do time tech: pode enviar e encerrar, e vê a área do time. */
  can_manage: boolean
}

/** A lista inteira do que está no ar, quando um aviso é enviado ou encerrado. */
export const AVISO_UPDATE = 'aviso:update'

export function fetchAvisos(): Promise<AvisosView> {
  return request<AvisosView>('/avisos')
}
