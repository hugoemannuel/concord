/**
 * Letras que cabem numa mensagem: o mesmo limite do servidor (MaxMessageLength,
 * backend/internal/message/attachment.go). Vale para escrever, editar, agendar e
 * comentar ao encaminhar.
 */
export const MAX_MESSAGE_CHARS = 4000
