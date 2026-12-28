// Cópia do desktop (frontend/src/renderer/src/features/oficial/lib/officialCopy.ts): mantenha os dois iguais.
import { actionErrorMessage } from '../../servers/lib/permissionErrors'

/** Os textos do servidor oficial que mais de uma tela usa. */
export const COMING_BACK = 'Para voltar, é só abrir o rank de servidores.'

const MESSAGES: Record<string, string> = {
  banned: 'Você foi banido deste servidor.',
  owner_cannot_leave: 'O dono não pode sair do próprio servidor.'
}

export function officialErrorMessage(err: unknown, fallback: string): string {
  const code = (err as { code?: unknown } | null)?.code
  return MESSAGES[String(code)] ?? actionErrorMessage(err, fallback)
}

/** O que o botão do rank faz: abre o servidor de quem está nele ou traz de volta quem saiu. */
export function officialAction(server: { name: string; is_member: boolean }): { verb: string; label: string } {
  return server.is_member
    ? { verb: 'Abrir', label: `Abrir ${server.name}` }
    : { verb: 'Entrar', label: `Entrar em ${server.name}` }
}
