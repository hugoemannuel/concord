/** Quanto (dp) a conversa desce com o dedo até o teclado fechar. */
const CLOSE_AFTER = 24

/**
 * Arrastou a conversa para baixo, para ler as antigas? A lista é invertida: descer com o dedo aumenta o deslocamento.
 * `from` é onde o arrasto começou (null = ninguém arrastando: a lista andou sozinha).
 */
export const draggedToOlder = (from: number | null, offset: number): boolean => from !== null && offset - from > CLOSE_AFTER
