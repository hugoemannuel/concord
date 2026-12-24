import { useId, useMemo } from 'react'
import type { SuggestionMenu } from '../../../shared/lib/suggestionNav'
import { composerCommands } from '../lib/chatPaneView'
import type { UserSuggestionInput } from '../lib/mentions'
import type { MentionableRole } from '../lib/roleMentions'
import { useMentionMenu, type MentionMenu } from './useMentionMenu'
import { useCommandMenu, type CommandMenu } from '../../botMessages/hooks/useCommandMenu'

interface Options {
  room: string
  draft: string
  setDraft: (text: string) => void
  /** Aviso de digitando. */
  onDraftChange: (text: string) => void
  inputRef: React.RefObject<HTMLTextAreaElement | null>
  mentionable: UserSuggestionInput[]
  canMentionEveryone: boolean
  roles: MentionableRole[]
  isChannel: boolean
  canSendTTS: boolean
}

export interface ComposerSuggestions {
  mention: MentionMenu
  slash: CommandMenu
  /** A lista que o teclado do campo dirige agora. */
  active: SuggestionMenu
  /** Texto digitado no campo e a posição do cursor. */
  onInput: (text: string, caret: number) => void
}

/**
 * As duas listas de sugestões do campo de mensagem: @ (menções) e "/"
 * (Maestro em canal, /tts com a permissão e os bots da sala). Com o @ aberto, o "/" não aparece.
 */
export function useComposerSuggestions(o: Options): ComposerSuggestions {
  const id = useId()
  const mention = useMentionMenu({
    room: o.room,
    listId: `${id}mencoes`,
    draft: o.draft,
    replaceDraft: (text) => {
      o.setDraft(text)
      o.onDraftChange(text)
    },
    inputRef: o.inputRef,
    mentionable: o.mentionable,
    canMentionEveryone: o.canMentionEveryone,
    roles: o.roles
  })
  const builtins = useMemo(
    () => composerCommands(o.isChannel, o.canSendTTS),
    [o.isChannel, o.canSendTTS]
  )
  const slash = useCommandMenu({
    room: o.room,
    listId: `${id}comandos`,
    draft: o.draft,
    builtins,
    hidden: mention.open,
    setText: (text) => {
      o.setDraft(text)
      o.onDraftChange(text)
    },
    focusInput: () => o.inputRef.current?.focus()
  })
  return {
    mention,
    slash,
    active: mention.open ? mention : slash,
    onInput: (text, caret) => {
      mention.onInput(text, caret)
      slash.onInput(text)
    }
  }
}
