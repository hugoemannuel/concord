import { useEffect, useRef, useState } from 'react'
import { showToast, useToastStore } from '../../../shared/store/toastStore'
import type { ExtraMessageData } from '../api/messages'
import { draftStatus } from '../lib/attachments'
import { afterSendFailure, restoreFailedText } from '../lib/composerDraft'
import { isSettled, sendNotice, type SendOutcome } from '../lib/sendOutcome'
import { textDrafts } from '../store/drafts'
import type { RoomSender } from '../store/pendingStore'
import type { useAttachmentDraft } from './useAttachmentDraft'
import type { ComposerText } from './useComposerText'

interface ComposerSendInput {
  room: string
  field: ComposerText
  attachments: ReturnType<typeof useAttachmentDraft>
  viewOnce: { viewOnce: boolean; reset: () => void }
  onSend: RoomSender
  forbiddenNotice?: string
  /** Salva a edição; devolve o aviso se não deu. Sem isso, o campo não está editando. */
  saveEdit?: (text: string) => Promise<string | null>
}

/** GIF ou figurinha do seletor, com o aviso para quando não vai. */
export interface MediaToSend {
  extra: ExtraMessageData
  /** O texto do campo vai junto (só o GIF). */
  withText: boolean
  failed: string
}

/** Anexos prontos, cargos mencionados e a visualização única, só o que existe (sem extra = mensagem só de texto). */
function sendExtras(attachmentIds: string[], mentionRoleIds: string[], viewOnce: boolean): ExtraMessageData | undefined {
  if (!attachmentIds.length && !mentionRoleIds.length) return undefined
  return { ...(attachmentIds.length ? { attachmentIds } : {}), ...(mentionRoleIds.length ? { mentionRoleIds } : {}), ...(viewOnce ? { viewOnce } : {}) }
}

/** O texto que falhou nunca se perde: volta sozinho, ou o aviso oferece "Restaurar". Diz se o aviso já foi mostrado. */
function giveBack(room: string, text: string, message: string): boolean {
  const action = afterSendFailure(text, textDrafts.get(room))
  if (action === 'restore') textDrafts.update(room, text)
  if (action !== 'offer') return false
  useToastStore.getState().show(message, 'error', { label: 'Restaurar', run: () => textDrafts.update(room, (now) => restoreFailedText(text, now)) })
  return true
}

/**
 * Envio do campo: o texto sai na hora (dá para escrever a próxima sem esperar o servidor) e os anexos só saem quando o
 * envio dá certo. Também salva a edição e manda GIF e figurinha.
 */
export function useComposerSend({ room, field, attachments, viewOnce, onSend, forbiddenNotice, saveEdit }: ComposerSendInput) {
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  // A sala na tela (null = saiu do chat): o aviso de um envio de outra sala não aparece embaixo deste campo.
  const shownRoom = useRef<string | null>(room)
  useEffect(() => {
    shownRoom.current = room
    setNotice(null)
    return () => {
      shownRoom.current = null
    }
  }, [room])

  const warn = (sentRoom: string, message: string): void => (shownRoom.current === sentRoom ? setNotice(message) : showToast(message, 'error'))

  const whileBusy = async <T,>(work: () => Promise<T>): Promise<T> => {
    setBusy(true)
    setNotice(null)
    try {
      return await work()
    } finally {
      setBusy(false)
    }
  }

  const failed = (outcome: SendOutcome, text: string): void => {
    const message = sendNotice(outcome, forbiddenNotice)
    if (message && !giveBack(room, text, message)) warn(room, message)
  }

  const sendMessage = async (): Promise<void> => {
    const { text } = field
    const ready = attachments.drafts.filter((d) => d.status === 'done').map((d) => d.localId)
    const extra = sendExtras(draftStatus(attachments.drafts).readyIds, field.roleIdsFor(text), viewOnce.viewOnce)
    field.sent()
    setNotice(null)
    const send = () => onSend(text, extra)
    const outcome = await (ready.length ? whileBusy(send) : send())
    if (!isSettled(outcome)) return failed(outcome, text)
    // Arquivo adicionado durante o envio fica para a próxima.
    ready.forEach(attachments.remove)
    if (ready.length) viewOnce.reset()
  }

  const sendMedia = async ({ extra, withText, failed: failedText }: MediaToSend): Promise<void> => {
    const text = withText && !saveEdit ? field.text : ''
    const outcome = await whileBusy(() => onSend(text, extra))
    if (isSettled(outcome)) return textDrafts.update(room, (now) => (text && now === text ? '' : now))
    warn(room, sendNotice(outcome, forbiddenNotice, failedText) ?? failedText)
  }

  return {
    busy,
    notice,
    setNotice,
    submit: async (): Promise<void> => (saveEdit ? setNotice(await whileBusy(() => saveEdit(field.text))) : sendMessage()),
    sendMedia
  }
}
