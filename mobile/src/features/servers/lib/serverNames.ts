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
