import { useCallback, useEffect, useMemo, useRef, useState, type SetStateAction } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { caretAfterTyping, caretAt, insertAt, type Selection } from '../lib/caret'
import { replaceToken, tokenAt, type ComposerToken } from '../lib/composerToken'
import type { MentionDirectory } from '../lib/mentionDirectory'
import { mentionSuggestions, type MentionSuggestion } from '../lib/mentions'
import { picksInText, roleIdsToSend, withRolePick } from '../lib/roleMentions'
import { mentionPicks } from '../store/drafts'
import { useFieldText, type EditingMessage } from './useFieldText'
import { useTypingSender } from './useTypingSender'

const MAX_SUGGESTIONS = 6

const EMPTY_DIRECTORY: MentionDirectory = { people: [], labels: {}, roles: [], roleColors: {} }

/** Post novo de fórum: as escolhas do "@" não são de sala nenhuma. */
const NO_ROOM = 'sem-sala'

interface Options {
  /** A sala do rascunho e que vê o "digitando"; null = nenhuma. */
  room: string | null
  directory?: MentionDirectory
  canMentionEveryone?: boolean
  /** Editando: o texto da mensagem fica no campo e o rascunho espera. */
  editing?: EditingMessage | null
}

export interface ComposerText {
  text: string
  /** O que o teclado digitou: avisa a sala (digitando) e atualiza as sugestões. */
  change: (text: string) => void
  /** Troca o texto sem ser digitação (comando). */
  replace: (update: SetStateAction<string>) => void
  /** Cursor mudou (onSelectionChange): abre ou fecha as sugestões. */
  select: (end: number, start?: number) => void
  /** Põe no cursor (emoji); devolve onde o cursor fica. */
  insert: (piece: string) => number
  /** O "@", "#" ou ":" sendo digitado. */
  token: ComposerToken | null
  /** Troca o que está sendo digitado (o token) por `value`; devolve onde o cursor fica. */
  complete: (value: string) => number | null
  suggestions: MentionSuggestion[]
  /** Escolheu na lista: escreve "@nick " no lugar do que foi digitado; devolve onde fica o cursor. */
  pick: (item: MentionSuggestion) => number | null
  /** Ids dos cargos que o texto menciona (escolhidos na lista ou escritos à mão). */
  roleIdsFor: (text: string) => string[]
  /** Mensagem enviada: para o digitando e limpa o campo. */
  sent: () => void
}

/** Texto do campo de envio com o "@" do desktop (pessoas, @all/@here, cargos) e o aviso de digitando. */
export function useComposerText({ room, directory = EMPTY_DIRECTORY, canMentionEveryone = false, editing = null }: Options): ComposerText {
  const meUsername = useAuthStore((s) => s.user?.username)
  const [text, setText] = useFieldText(room, editing)
  // O texto e o cursor de agora: o teclado avisa um logo depois do outro, antes do próximo render.
  const now = useRef(text)
  const selection = useRef<Selection>(caretAt(text.length))
  // O texto mudou por fora (outra sala, edição, envio que falhou e devolveu o texto): o cursor vai para o fim dele.
  if (now.current !== text) {
    now.current = text
    selection.current = caretAt(text.length)
  }
  const [token, setToken] = useState<ComposerToken | null>(null)
  const picksKey = room ?? NO_ROOM
  const picks = mentionPicks.use(picksKey)
  const typing = useTypingSender(room)
  const editingId = editing?.id ?? null

  // Outra sala, ou começou/acabou uma edição: o que estava sendo digitado não vale mais.
  useEffect(() => setToken(null), [room, editingId])

  const write = useCallback(
    (next: string, caret: Selection) => {
      now.current = next
      selection.current = caret
      setText(next)
    },
    [setText]
  )

  const replace = useCallback(
    (update: SetStateAction<string>) => {
      const next = typeof update === 'function' ? update(now.current) : update
      write(next, caretAt(next.length))
    },
    [write]
  )

  const change = useCallback(
    (next: string) => {
      write(next, caretAfterTyping(now.current, next, selection.current))
      if (editingId) return
      typing.onDraftChange(next)
      mentionPicks.update(picksKey, (p) => picksInText(p, next))
    },
    [write, typing, editingId, picksKey]
  )

  const select = useCallback((end: number, start = end) => {
    selection.current = { start, end }
    setToken(tokenAt(now.current, end))
  }, [])

  const suggestions = useMemo(
    () =>
      token?.kind === 'mention'
        ? mentionSuggestions(token.query, directory.people, canMentionEveryone, { exclude: meUsername, max: MAX_SUGGESTIONS, roles: directory.roles }).items
        : [],
    [token, directory, canMentionEveryone, meUsername]
  )

  const insert = (piece: string): number => {
    const next = insertAt(now.current, selection.current, piece)
    write(next.text, caretAt(next.caret))
    return next.caret
  }

  const complete = (value: string): number | null => {
    if (!token) return null
    const next = replaceToken(now.current, token.start, selection.current.end, value)
    write(next.text, caretAt(next.caret))
    setToken(null)
    return next.caret
  }

  const pick = (item: MentionSuggestion): number | null => {
    const caret = complete(`@${item.username}`)
    if (caret !== null) mentionPicks.update(picksKey, (p) => withRolePick(p, item))
    return caret
  }

  const roleIdsFor = (value: string): string[] =>
    roleIdsToSend(value, picks, directory.roles, directory.people.map((u) => u.username), canMentionEveryone)

  // As escolhas do "@" ficam: se o envio falhar, o texto volta com elas (digitar outra coisa já as esquece).
  const sent = (): void => {
    typing.onSent()
    replace('')
    setToken(null)
  }

  return { text, change, replace, select, insert, token, complete, suggestions, pick, roleIdsFor, sent }
}
