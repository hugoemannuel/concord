// Cópia do desktop (frontend/src/renderer/src/features/music/lib/bots.ts), só com os ids.

/** Mesmos UUIDs das migrations (backend/internal/bot). */
const MAESTRO_USER_ID = '4d414553-5452-4f00-8000-000000000001'
export const SALINHA_BOT_USER_ID = '53414c49-4e48-4100-8000-000000000002'

/** Maestro e Salinha Bot: ninguém fala com eles, os liga nem os denuncia. Bot da comunidade não é um destes. */
export const isSystemBot = (id: string | null | undefined): boolean => id === SALINHA_BOT_USER_ID || id === MAESTRO_USER_ID
