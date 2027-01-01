import { useState } from 'react'
import { ApiError } from '../../../shared/api/client'
import type { ExtraMessageData } from '../api/messages'
import { uploadAttachment } from '../api/upload'
import { uploadErrorMessage, type PickedFile } from '../lib/attachments'
import { sendNotice, type SendOutcome } from '../lib/sendOutcome'

/**
 * Manda o áudio gravado como no desktop: sobe o arquivo para a sala e envia a mensagem só com ele. Devolve o
 * aviso de falha (modo lento, permissão, upload) ou null.
 */
export function useVoiceSend(room: string, onSend: (text: string, extra?: ExtraMessageData) => Promise<SendOutcome>, forbiddenNotice?: string) {
  const [sendingVoice, setSendingVoice] = useState(false)
  const sendVoice = async (file: PickedFile): Promise<string | null> => {
    setSendingVoice(true)
    try {
      const attachment = await uploadAttachment(room, file)
      return sendNotice(await onSend('', { attachmentIds: [attachment.id] }), forbiddenNotice)
    } catch (err) {
      return err instanceof ApiError ? uploadErrorMessage(err.status, err.code) : uploadErrorMessage(0)
    } finally {
      setSendingVoice(false)
    }
  }
  return { sendingVoice, sendVoice }
}
