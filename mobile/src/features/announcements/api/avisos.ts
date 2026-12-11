import { request } from '../../../shared/api/client'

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
  expires_at: string
}

/** A lista inteira do que está no ar, quando um aviso é enviado ou encerrado. */
export const AVISO_UPDATE = 'aviso:update'

export async function fetchAvisos(): Promise<Aviso[]> {
  return (await request<{ announcements: Aviso[] }>('/avisos')).announcements
}
