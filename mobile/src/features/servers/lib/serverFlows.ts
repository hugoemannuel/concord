// Adaptado do desktop (frontend/src/renderer/src/features/servers/lib/serverFlows.ts). Mudou lá, mude aqui.
import type { UploadFile } from '../../../shared/api/upload'
import { parseInviteInput } from './inviteLink'

/** O que os fluxos de criar/entrar em servidor usam de fora (store, API e avisos). */
export interface ServerFlowDeps {
  addServer: (name: string) => Promise<{ id: string; name: string }>
  setServerIcon: (serverId: string, icon: UploadFile) => Promise<void>
  joinServerByCode: (code: string) => Promise<{ id: string; name: string }>
  fetchServers: () => Promise<unknown>
  success: (message: string) => void
  error: (message: string) => void
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback
}

/** Envia o ícone escolhido; false = não foi (já avisou). O servidor já existe: dá para tentar de novo nas configurações. */
async function uploadIcon(deps: ServerFlowDeps, serverId: string, icon: UploadFile | null): Promise<boolean> {
  try {
    if (icon) await deps.setServerIcon(serverId, icon)
    return true
  } catch (err) {
    deps.error(errorMessage(err, 'Servidor criado, mas o ícone não foi enviado.'))
    return false
  }
}

/** Cria o servidor (com ícone, se escolhido). Devolve o id, ou null se falhou (já avisou). */
export async function runCreateServer(deps: ServerFlowDeps, name: string, icon: UploadFile | null = null): Promise<string | null> {
  try {
    const server = await deps.addServer(name)
    // No app cabe um aviso por vez: o do ícone que falhou não pode ser trocado pelo de sucesso.
    if (await uploadIcon(deps, server.id, icon)) deps.success(`Servidor "${server.name}" criado com sucesso!`)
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
