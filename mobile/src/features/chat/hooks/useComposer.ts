import { useEffect, useRef, useState } from 'react'
import type { TextInputInstance } from 'react-native'
import { useNetworkStore } from '../../../shared/store/networkStore'
import { useScheduleDraft } from '../../agenda/hooks/useScheduleDraft'
import { useCommandMenu } from '../../botMessages/hooks/useCommandMenu'
import { useViewOnceDraft } from '../../viewOnce/hooks/useViewOnceDraft'
import type { ComposerProps } from '../components/Composer'
import type { ComposerContext } from '../components/ComposerContextBar'
import type { ComposerSheet } from '../components/ComposerSheets'
import { composerButtons } from '../lib/composerButtons'
import { longPaste } from '../lib/longPaste'
import { messageTextFile } from '../lib/deviceFile'
import { OPEN_ACCESS } from '../lib/writeAccess'
import { useAttachmentDraft } from './useAttachmentDraft'
import { useComposerSend } from './useComposerSend'
import { useComposerText } from './useComposerText'
import { useSlowmode } from './useSlowmode'
import { useTokenSuggestions } from './useTokenSuggestions'
import { useVoiceSend } from './useVoiceSend'

/** O campo e o cursor: escolher um emoji ou uma menção põe o cursor logo depois; responder e editar abrem o teclado. */
function useFieldInput(context: ComposerContext | null | undefined) {
  const ref = useRef<TextInputInstance>(null)
  const focusKey = context ? `${context.kind}:${context.messageId}` : null
  useEffect(() => {
    if (focusKey) ref.current?.focus()
  }, [focusKey])
  // No próximo quadro: o texto novo já está no campo.
  const moveCaret = (caret: number | null): void => {
    if (caret !== null) requestAnimationFrame(() => ref.current?.setSelection?.(caret, caret))
  }
  return { ref, moveCaret }
}

/** Tudo que o campo de mensagem do chat usa: texto e sugestões, anexos, comandos, modo lento, envio e as folhas. */
export function useComposer(props: ComposerProps) {
  const { room, serverId, onSend, forbiddenNotice, context, onCancelContext, editing = null, onSubmitEdit, mentions, access = OPEN_ACCESS, allowExternalEmojis = true, viewOnceAllowed = false } = props
  const online = useNetworkStore((s) => s.online)
  const input = useFieldInput(context)
  const field = useComposerText({ room, directory: mentions?.directory, canMentionEveryone: mentions?.canMentionEveryone, editing })
  const { text } = field
  const tokens = useTokenSuggestions(field.token, serverId, allowExternalEmojis)
  const isEditing = Boolean(editing)
  const commands = useCommandMenu({ room, text, inServer: Boolean(serverId), canSendTTS: access.canSendTTS, off: isEditing, setText: field.replace })
  const attachments = useAttachmentDraft(room)
  const { drafts } = attachments
  const viewOnce = useViewOnceDraft(room, drafts, viewOnceAllowed)
  const slowmode = useSlowmode(room, access.slowmode)
  const voice = useVoiceSend(room, onSend, forbiddenNotice)
  const send = useComposerSend({ room, field, attachments, viewOnce, onSend, forbiddenNotice, saveEdit: isEditing ? onSubmitEdit : undefined })
  const [sheet, setSheet] = useState<ComposerSheet>(null)
  const buttons = composerButtons({ editing: isEditing, online, busy: send.busy, blocked: slowmode.blocked, canAttach: access.canAttach, text, drafts })

  const schedule = useScheduleDraft({
    room,
    text,
    hasFiles: drafts.length > 0,
    replyToId: context?.kind === 'reply' ? context.messageId : null,
    roleIdsFor: field.roleIdsFor,
    onScheduled: () => {
      field.sent()
      onCancelContext?.()
    }
  })

  /** Texto colado que não cabe numa mensagem vira o anexo message.txt; se não der para guardar, fica no campo. */
  const pasteAsFile = (typed: string): boolean => {
    const pasted = isEditing ? null : longPaste(text, typed, access.canAttach ? drafts.length : null)
    if (!pasted) return false
    try {
      attachments.addFiles([messageTextFile(pasted)])
      return true
    } catch {
      return false
    }
  }

  return {
    input,
    field,
    tokens,
    commands,
    attachments,
    slowmode,
    schedule,
    sheet,
    setSheet,
    buttons,
    isEditing,
    notice: send.notice,
    viewOnce: viewOnce.allowed ? { on: viewOnce.viewOnce, onToggle: viewOnce.toggle } : null,
    micOff: !online || voice.sendingVoice || slowmode.blocked,
    type: (typed: string): void => {
      if (pasteAsFile(typed)) return
      field.change(typed)
      commands.onType(typed)
    },
    submit: (): void => {
      if (!buttons.canPress) return
      // "/comando" de um bot abre o preenchimento em vez de ir como texto.
      if (isEditing || !commands.takeSend(text)) void send.submit()
    },
    sendMedia: (media: Parameters<typeof send.sendMedia>[0]): void => {
      if (online && !send.busy && !slowmode.blocked) void send.sendMedia(media)
    },
    sendVoice: async (file: Parameters<typeof voice.sendVoice>[0]): Promise<boolean> => {
      const notice = await voice.sendVoice(file)
      send.setNotice(notice)
      return notice === null
    }
  }
}
