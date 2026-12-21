import * as Clipboard from 'expo-clipboard'
import { useCallback, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { useMessageFavoritesStore } from '../../messageFavorites/store/messageFavoritesStore'
import { addReaction, deleteMessage, editMessage, pinMessage, removeReaction, unpinMessage, type RoomRef } from '../api/messageActions'
import type { Message } from '../api/messages'
import type { MessageMenuAction } from '../lib/messageMenu'
import { applyReactionAdd, applyReactionRemove, canAddReaction, hasReacted, hasSuperReacted, isReactionLimitError, REACTION_LIMIT_TEXT } from '../lib/reactions'

export interface MessageActionsDeps {
  room: RoomRef
  meId: string | undefined
  /** Muda a mensagem na lista na hora (useRoomMessages). */
  patchMessage: (messageId: string, change: (m: Message) => Message) => void
  /** Tira a mensagem da lista (useRoomMessages). */
  dropMessage: (messageId: string) => void
}

/** O resultado de salvar uma edição: o campo só limpa quando deu certo. */
export type EditOutcome = 'ok' | 'empty' | 'failed'

/**
 * As ações da mensagem no chat do celular: o menu (segurar o dedo), reagir (na hora; o evento do servidor só
 * confirma), responder, editar no campo de envio, excluir com confirmação, fixar, favoritar e copiar o texto.
 */
export function useMessageActions({ room, meId, patchMessage, dropMessage }: MessageActionsDeps) {
  const [menuFor, setMenuFor] = useState<Message | null>(null)
  const [pickerFor, setPickerFor] = useState<Message | null>(null)
  const [replyTo, setReplyTo] = useState<Message | null>(null)
  const [editing, setEditing] = useState<Message | null>(null)
  const [deleting, setDeleting] = useState<Message | null>(null)
  const [reporting, setReporting] = useState<Message | null>(null)
  const [reminding, setReminding] = useState<Message | null>(null)

  const toggleReaction = useCallback(
    (message: Message, emoji: string) => {
      if (!meId) return
      const removing = hasReacted(message.reactions, emoji, meId)
      if (!removing && !canAddReaction(message.reactions, emoji)) return showToast(REACTION_LIMIT_TEXT, 'error')
      const wasSuper = hasSuperReacted(message.reactions, emoji, meId)
      // `on`: com a minha reação (na forma que ela tinha) ou sem ela.
      const set = (on: boolean) =>
        patchMessage(message.id, (m) => ({
          ...m,
          reactions: on ? applyReactionAdd(m.reactions, emoji, meId, wasSuper) : applyReactionRemove(m.reactions, emoji, meId)
        }))
      set(!removing)
      const call = removing ? removeReaction(room, message.id, emoji) : addReaction(room, message.id, emoji)
      call.catch((err: unknown) => {
        set(removing)
        showToast(isReactionLimitError(err) ? REACTION_LIMIT_TEXT : 'Falha ao reagir à mensagem.', 'error')
      })
    },
    [room, meId, patchMessage]
  )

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
          return setPickerFor(message)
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
    [togglePin]
  )

  /** Exclui depois do "Excluir" da confirmação. */
  const confirmDelete = useCallback(async () => {
    if (!deleting) return
    try {
      await deleteMessage(room, deleting.id)
      dropMessage(deleting.id)
    } catch {
      showToast('Falha ao excluir mensagem.', 'error')
    }
  }, [room, deleting, dropMessage])

  /** Salva a edição do campo de envio. */
  const submitEdit = useCallback(
    async (text: string): Promise<EditOutcome> => {
      if (!editing) return 'failed'
      const content = text.trim()
      if (!content) return 'empty'
      if (content === editing.content.trim()) {
        setEditing(null)
        return 'ok'
      }
      try {
        const saved = await editMessage(room, editing.id, content)
        patchMessage(editing.id, (m) => ({ ...m, ...saved }))
        setEditing(null)
        return 'ok'
      } catch {
        return 'failed'
      }
    },
    [room, editing, patchMessage]
  )

  return {
    menuFor,
    openMenu: setMenuFor,
    closeMenu: () => setMenuFor(null),
    pickerFor,
    openPicker: setPickerFor,
    closePicker: () => setPickerFor(null),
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
