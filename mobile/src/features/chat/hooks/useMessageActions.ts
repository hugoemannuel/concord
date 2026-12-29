import * as Clipboard from 'expo-clipboard'
import { useCallback, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { useMessageFavoritesStore } from '../../messageFavorites/store/messageFavoritesStore'
import { deleteMessage, editMessage, pinMessage, unpinMessage, type RoomRef } from '../api/messageActions'
import type { Message } from '../api/messages'
import { editErrorMessage, editPlan, EMPTY_EDIT } from '../lib/messageEdit'
import type { MessageMenuAction } from '../lib/messageMenu'
import { replyDrafts } from '../store/drafts'
import { useReactionToggle } from './useReactionToggle'

export interface MessageActionsDeps {
  room: RoomRef
  meId: string | undefined
  /** Muda a mensagem na lista na hora (useRoomMessages). */
  patchMessage: (messageId: string, change: (m: Message) => Message) => void
  /** Tira a mensagem da lista (useRoomMessages). */
  dropMessage: (messageId: string) => void
}

/**
 * As ações da mensagem no chat do celular: o menu (segurar o dedo), reagir (na hora; o evento do servidor só
 * confirma), responder, editar no campo de envio, excluir com confirmação, fixar, favoritar e copiar o texto.
 */
export function useMessageActions({ room, meId, patchMessage, dropMessage }: MessageActionsDeps) {
  const [menuFor, setMenuFor] = useState<Message | null>(null)
  const [picker, setPicker] = useState<{ message: Message; isSuper: boolean } | null>(null)
  // A resposta em andamento é da sala, como o rascunho: sair e voltar não a perde.
  const roomKey = `${room.kind}:${room.id}`
  const replyTo = replyDrafts.use(roomKey)
  const setReplyTo = useCallback((message: Message | null) => replyDrafts.update(roomKey, message), [roomKey])
  const [editing, setEditing] = useState<Message | null>(null)
  const [deleting, setDeleting] = useState<Message | null>(null)
  const [reporting, setReporting] = useState<Message | null>(null)
  const [reminding, setReminding] = useState<Message | null>(null)
  const [forwarding, setForwarding] = useState<Message | null>(null)
  const openPicker = useCallback((message: Message) => setPicker({ message, isSuper: false }), [])

  const toggleReaction = useReactionToggle({ room, meId, patchMessage })

  const togglePin = useCallback(
    (message: Message) => {
      if (room.kind !== 'channel') return
      const pinning = !message.pinned_at
      const before = message.pinned_at ?? null
      patchMessage(message.id, (m) => ({ ...m, pinned_at: pinning ? new Date().toISOString() : null }))
      ;(pinning ? pinMessage(room.id, message.id) : unpinMessage(room.id, message.id))
        .then(() => showToast(pinning ? 'Mensagem fixada com sucesso!' : 'Mensagem desafixada.'))
        .catch(() => {
          patchMessage(message.id, (m) => ({ ...m, pinned_at: before }))
          showToast(pinning ? 'Falha ao fixar mensagem. Verifique suas permissões.' : 'Falha ao desafixar mensagem.', 'error')
        })
    },
    [room, patchMessage]
  )

  const runAction = useCallback(
    (message: Message, action: MessageMenuAction) => {
      switch (action) {
        case 'react':
          return openPicker(message)
        case 'super-react':
          return setPicker({ message, isSuper: true })
        case 'forward':
          return setForwarding(message)
        case 'reply':
          setEditing(null)
          return setReplyTo(message)
        case 'edit':
          setReplyTo(null)
          return setEditing(message)
        case 'pin':
        case 'unpin':
          return togglePin(message)
        case 'favorite':
        case 'unfavorite':
          return void useMessageFavoritesStore
            .getState()
            .toggle(message.id)
            .then((error) => showToast(error ?? (action === 'favorite' ? 'Mensagem adicionada às favoritas.' : 'Mensagem removida das favoritas.'), error ? 'error' : 'info'))
        case 'remind':
          return setReminding(message)
        case 'copy':
          return void Clipboard.setStringAsync(message.content).then(() => showToast('Texto copiado.'))
        case 'delete':
          return setDeleting(message)
        case 'report':
          return setReporting(message)
      }
    },
    [togglePin, openPicker, setReplyTo]
  )

  /** Exclui depois do "Excluir" da confirmação. */
  const confirmDelete = useCallback(async () => {
    if (!deleting) return
    try {
      await deleteMessage(room, deleting.id)
      dropMessage(deleting.id)
      replyDrafts.update(roomKey, (reply) => (reply?.id === deleting.id ? null : reply))
    } catch {
      showToast('Falha ao excluir mensagem.', 'error')
    }
  }, [room, roomKey, deleting, dropMessage])

  /** Salva a edição do campo de envio; null = salvou (ou nada mudou), senão o aviso para mostrar. */
  const submitEdit = useCallback(
    async (text: string): Promise<string | null> => {
      if (!editing) return null
      const plan = editPlan(editing, text)
      if (plan.kind === 'empty') return EMPTY_EDIT
      try {
        if (plan.kind === 'save') {
          const saved = await editMessage(room, editing.id, plan.content)
          patchMessage(editing.id, (m) => ({ ...m, ...saved }))
        }
        setEditing(null)
        return null
      } catch (err) {
        return editErrorMessage(err)
      }
    },
    [room, editing, patchMessage]
  )

  return {
    menuFor,
    openMenu: setMenuFor,
    closeMenu: () => setMenuFor(null),
    pickerFor: picker?.message ?? null,
    /** O seletor abriu para mandar super reação. */
    pickerSuper: picker?.isSuper ?? false,
    openPicker,
    closePicker: () => setPicker(null),
    forwarding,
    closeForward: () => setForwarding(null),
    replyTo,
    cancelReply: () => setReplyTo(null),
    editing,
    cancelEdit: () => setEditing(null),
    deleting,
    closeDelete: () => setDeleting(null),
    reporting,
    closeReport: () => setReporting(null),
    reminding,
    closeReminder: () => setReminding(null),
    toggleReaction,
    runAction,
    confirmDelete,
    submitEdit
  }
}

export type MessageActions = ReturnType<typeof useMessageActions>
