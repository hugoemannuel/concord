// Cópia do desktop (frontend/src/renderer/src/features/oauth/lib/permissionLabels.ts): mantenha os dois iguais.
// Nome curto de cada permissão, para as listas (na hora de marcar vale a frase
// inteira, que vem do servidor: backend/internal/apicredential/scopes.go).
const LABELS: Record<string, string> = {
  'perfil.ler': 'ver perfil',
  'perfil.editar': 'mudar perfil',
  'servidores.ler': 'ver servidores',
  'servidores.gerenciar': 'administrar servidores',
  'mensagens.ler': 'ler mensagens',
  'mensagens.enviar': 'mandar mensagens',
  'amigos.ler': 'ver amigos',
  'amigos.gerenciar': 'cuidar das amizades',
  'bots.gerenciar': 'cuidar dos bots'
}
const ORDER = Object.keys(LABELS)

/** "Ver perfil, ler mensagens". Permissão desconhecida aparece pelo id, no fim. */
export function permissionsLabel(ids: string[]): string {
  const known = ORDER.filter((id) => ids.includes(id)).map((id) => LABELS[id])
  const text = [...known, ...ids.filter((id) => !(id in LABELS))].join(', ')
  return text ? text[0].toUpperCase() + text.slice(1) : 'Nada'
}
