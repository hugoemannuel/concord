import { nameCharsError } from '../../auth/lib/nameChars'
import { charCount, MAX_DISPLAY_NAME } from '../../profile/lib/profileValidation'
// Nome das pessoas dentro de um servidor, como no desktop
// (frontend/.../features/servers/lib/serverNames.ts): o apelido só vale ali.

interface NicknameSource {
  nickname?: string | null
}

interface NameSource {
  display_name?: string | null
  username?: string | null
}

const filled = (value: string | null | undefined): string | undefined => {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

/** Apelido, senão nome de exibição, senão o @. */
export function serverDisplayName(member: NicknameSource | null | undefined, user: NameSource | null | undefined, fallback = 'Usuário'): string {
  return filled(member?.nickname) ?? filled(user?.display_name) ?? filled(user?.username) ?? fallback
}

/** Quem tem apelido no servidor, por pessoa. */
export function nicknamesOf(members: { user_id: string; nickname?: string | null }[] | undefined): Record<string, string> {
  const nicknames: Record<string, string> = {}
  for (const m of members ?? []) {
    const nickname = filled(m.nickname)
    if (nickname) nicknames[m.user_id] = nickname
  }
  return nicknames
}

// Regras do apelido: cópia de frontend/.../servers/lib/serverNames.ts.

/** Mesmo limite do nome de exibição (backend: server.MaxNickname). */
export const MAX_NICKNAME = MAX_DISPLAY_NAME

export type NicknameCheck = { ok: true; nickname: string | null } | { ok: false; error: string }

/**
 * As regras do backend (as do nome de exibição): sem espaços nas pontas, até
 * 32 caracteres, sem invisíveis, controle ou bidi (lib/nameChars); vazio tira.
 */
export function normalizeNickname(raw: string): NicknameCheck {
  const nickname = raw.trim()
  if (!nickname) return { ok: true, nickname: null }
  if (charCount(nickname) > MAX_NICKNAME) {
    return { ok: false, error: `O apelido pode ter até ${MAX_NICKNAME} caracteres.` }
  }
  if (nameCharsError(nickname)) {
    return { ok: false, error: 'O apelido não pode ter caracteres invisíveis ou de controle.' }
  }
  return { ok: true, nickname }
}
