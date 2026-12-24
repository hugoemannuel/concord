/** Texto que veio de um bot; o que não é texto vira vazio em vez de derrubar a tela. */
export const textOf = (value: unknown): string => (typeof value === 'string' ? value : '')
