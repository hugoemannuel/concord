import { createContext, useContext } from 'react'
import type { MentionEveryone, RoleMention } from '../../api/messages'
import type { MentionLabels } from '../../lib/mentions'

/** O que as folhas do texto precisam para virar links, emojis e menções (igual ao RichTextOptions do desktop). */
export interface RichTextOptions {
  everyone: MentionEveryone | null
  /** Cargos que a mensagem pingou (mention_roles). */
  mentionRoles?: readonly RoleMention[]
  /** @nick (minúsculo) -> nome que o chip mostra. */
  mentionLabels?: MentionLabels
  /** Cor de cada cargo (id -> "#rrggbb"), para o chip de @cargo. */
  roleColors?: Record<string, string | undefined>
}

/** Dentro de um spoiler fechado o texto some: links, chips e emojis viram texto escondido. */
export const SpoilerHidden = createContext(false)
export const useSpoilerHidden = (): boolean => useContext(SpoilerHidden)
