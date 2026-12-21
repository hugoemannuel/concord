import { useCallback, useMemo, useRef, useState, type SetStateAction } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import type { MentionDirectory } from '../lib/mentionDirectory'
import { applyMention, mentionQuery, mentionSuggestions, type MentionSuggestion } from '../lib/mentions'
import { picksInText, roleIdsToSend, withRolePick, type RolePicks } from '../lib/roleMentions'
import { useTypingSender } from './useTypingSender'

const MAX_SUGGESTIONS = 6

const EMPTY_DIRECTORY: MentionDirectory = { people: [], labels: {}, roles: [], roleColors: {} }

interface Options {
  /** A sala que vê o "digitando"; null = nenhuma. */
  room: string | null
  directory?: MentionDirectory
  canMentionEveryone?: boolean
}

export interface ComposerText {
  text: string
  /** O que o teclado digitou: avisa a sala (digitando) e atualiza o menu do "@". */
  change: (text: string) => void
  /** Troca o texto sem ser digitação (edição, comando, emoji). */
  replace: (update: SetStateAction<string>) => void
  /** Cursor mudou (onSelectionChange): abre ou fecha as sugestões do "@". */
  select: (caret: number) => void
  suggestions: MentionSuggestion[]
  /** Escolheu na lista: escreve "@nick " no lugar do que foi digitado; devolve onde fica o cursor. */
  pick: (item: MentionSuggestion) => number | null
  /** Ids dos cargos que o texto menciona (escolhidos na lista ou escritos à mão). */
  roleIdsFor: (text: string) => string[]
  /** Mensagem enviada: para o digitando e limpa o campo. */
  sent: () => void
}

/** Texto do campo de envio com o "@" do desktop (pessoas, @all/@here, cargos) e o aviso de digitando. */
export function useComposerText({ room, directory = EMPTY_DIRECTORY, canMentionEveryone = false }: Options): ComposerText {
  const meUsername = useAuthStore((s) => s.user?.username)
  const [text, setText] = useState('')
  const textRef = useRef('')
  const caretRef = useRef(0)
  const [mention, setMention] = useState<{ query: string; start: number } | null>(null)
  const [picks, setPicks] = useState<RolePicks>({})
  const typing = useTypingSender(room)

  const replace = useCallback((update: SetStateAction<string>) => {
    setText((current) => {
      const next = typeof update === 'function' ? update(current) : update
      textRef.current = next
      return next
    })
  }, [])

  const change = useCallback(
    (next: string) => {
      replace(next)
      typing.onDraftChange(next)
      setPicks((p) => picksInText(p, next))
    },
    [replace, typing]
  )

  const select = useCallback((caret: number) => {
    caretRef.current = caret
    setMention(mentionQuery(textRef.current, caret))
  }, [])

  const suggestions = useMemo(
    () =>
      mention
        ? mentionSuggestions(mention.query, directory.people, canMentionEveryone, { exclude: meUsername, max: MAX_SUGGESTIONS, roles: directory.roles }).items
        : [],
    [mention, directory, canMentionEveryone, meUsername]
  )

  const pick = (item: MentionSuggestion): number | null => {
    if (!mention) return null
    const next = applyMention(textRef.current, mention.start, caretRef.current, item.username)
    replace(next.text)
    caretRef.current = next.caret
    setPicks((p) => withRolePick(p, item))
    setMention(null)
    return next.caret
  }

  const roleIdsFor = (value: string): string[] =>
    roleIdsToSend(value, picks, directory.roles, directory.people.map((u) => u.username), canMentionEveryone)

  const sent = (): void => {
    typing.onSent()
    replace('')
    setMention(null)
    setPicks({})
  }

  return { text, change, replace, select, suggestions, pick, roleIdsFor, sent }
}
