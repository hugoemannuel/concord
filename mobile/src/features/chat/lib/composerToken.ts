import { mentionQuery } from './mentions'

// O que está sendo digitado logo antes do cursor e abre sugestões: "@pessoa", "#canal" ou ":emoji".

export interface ComposerToken {
  kind: 'mention' | 'channel' | 'emoji'
  query: string
  /** Onde o "@", "#" ou ":" está no texto. */
  start: number
}

const CHANNEL = /(^|\s)#([\p{L}\p{N}_-]*)$/u
/** Duas letras no mínimo: ":d" e ":p" são carinhas, não busca. */
const EMOJI = /(^|\s):([\p{L}\p{N}_+-]{2,})$/u

function match(before: string, kind: 'channel' | 'emoji', pattern: RegExp): ComposerToken | null {
  const found = pattern.exec(before)
  return found ? { kind, query: found[2], start: found.index + found[1].length } : null
}

export function tokenAt(text: string, caret: number): ComposerToken | null {
  const mention = mentionQuery(text, caret)
  if (mention) return { kind: 'mention', ...mention }
  const before = text.slice(0, caret)
  return match(before, 'channel', CHANNEL) ?? match(before, 'emoji', EMOJI)
}

/** Troca o que foi digitado por `value` e um espaço; devolve onde o cursor fica. */
export function replaceToken(text: string, start: number, caret: number, value: string): { text: string; caret: number } {
  const after = text.slice(caret)
  const inserted = after.startsWith(' ') ? value : `${value} `
  return { text: text.slice(0, start) + inserted + after, caret: start + value.length + 1 }
}
