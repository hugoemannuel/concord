import { canSubmit, type DraftAttachment } from './attachments'
import { MAX_MESSAGE_CHARS } from './messageLimit'

interface ButtonsInput {
  editing: boolean
  online: boolean
  /** Subindo um anexo, GIF ou edição. */
  busy: boolean
  /** Esperando a vez no modo lento. */
  blocked: boolean
  canAttach: boolean
  text: string
  drafts: DraftAttachment[]
}

/** Dá para enviar, dá para tocar no Enviar/Salvar e se o microfone fica no lugar do Enviar. */
export function composerButtons({ editing, online, busy, blocked, canAttach, text, drafts }: ButtonsInput): { canSend: boolean; canPress: boolean; showMic: boolean } {
  const ready = online && !busy && text.length <= MAX_MESSAGE_CHARS
  const canSend = ready && !blocked && canSubmit(text, drafts)
  return {
    canSend,
    canPress: editing ? ready : canSend,
    // Nada para mandar: o microfone fica no lugar do Enviar (como no app do Discord e no WhatsApp).
    showMic: canAttach && !editing && !text.trim() && drafts.length === 0
  }
}
