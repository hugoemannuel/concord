// Onde está o cursor no campo de mensagem e o que muda quando algo entra ali (emoji, menção, sugestão).

export interface Selection {
  start: number
  end: number
}

export const caretAt = (position: number): Selection => ({ start: position, end: position })

const clamp = (value: number, max: number): number => Math.min(Math.max(value, 0), max)

/** Põe `piece` no lugar da seleção (ou no cursor) e devolve onde o cursor fica. */
export function insertAt(text: string, selection: Selection, piece: string): { text: string; caret: number } {
  const start = clamp(selection.start, text.length)
  const end = clamp(selection.end, text.length)
  return { text: text.slice(0, start) + piece + text.slice(Math.max(start, end)), caret: start + piece.length }
}

/** Onde o cursor fica depois de digitar, até o teclado avisar a posição de verdade. */
export function caretAfterTyping(before: string, after: string, selection: Selection): Selection {
  return caretAt(clamp(selection.end + after.length - before.length, after.length))
}
