// Adaptado do desktop (frontend/src/renderer/src/features/servers/lib/serverFlows.ts): sem o ícone na criação (no app,
// fica para as configurações do servidor). Mudou lá, mude aqui.
import { parseInviteInput } from './inviteLink'

/** O que os fluxos de criar/entrar em servidor usam de fora (store, API e avisos). */
export interface ServerFlowDeps {
  addServer: (name: string) => Promise<{ id: string; name: string }>
  joinServerByCode: (code: string) => Promise<{ id: string; name: string }>
  fetchServers: () => Promise<unknown>
  success: (message: string) => void
  error: (message: string) => void
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback
}

/** Cria o servidor. Devolve o id, ou null se falhou (já avisou). */
export async function runCreateServer(deps: ServerFlowDeps, name: string): Promise<string | null> {
  try {
    const server = await deps.addServer(name)
    deps.success(`Servidor "${server.name}" criado com sucesso!`)
    return server.id
  } catch (err) {
    deps.error(errorMessage(err, 'Falha ao criar servidor.'))
    return null
  }
}

/** Entra por código ou link de convite. Devolve o id, ou null se falhou (já avisou). */
export async function runJoinServer(deps: ServerFlowDeps, input: string): Promise<string | null> {
  // Aceita o código ou o link de convite colado inteiro.
  const code = parseInviteInput(input)
  if (!code) {
    deps.error('Link ou código de convite inválido.')
    return null
  }
  try {
    const server = await deps.joinServerByCode(code)
    await deps.fetchServers()
    deps.success(`Você entrou em "${server.name}"!`)
    return server.id
  } catch (err) {
    deps.error(errorMessage(err, 'Código de convite inválido.'))
    return null
  }
}
