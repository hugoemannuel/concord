// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/lib/bridge/appHost.ts): só o aviso na tela muda.
import { ApiError } from '../../../../shared/api/client'
import { showToast } from '../../../../shared/store/toastStore'
import { sendPluginMessage } from '../../api/messages'
import { deleteStorage, readStorage, writeStorage, type StorageSlot } from '../../api/storage'
import type { PluginContext, PluginHost, PluginScope } from './methods'
import { BridgeError, type BridgeErrorCode } from './protocol'
import { mentionsEveryone, sendAlwaysAllowed } from './sendConsent'

export interface AppHostInput {
  plugin: { id: string; name: string; version: number }
  context: () => PluginContext
  /** Abre a confirmação do envio; false = a pessoa não quis. */
  confirmSend: (text: string) => Promise<boolean>
  resize: PluginHost['resize']
}

const CODES: Record<string, BridgeErrorCode> = {
  storage_conflict: 'conflito',
  storage_full: 'cheio',
  storage_denied: 'sem_permissao',
  missing_permission: 'sem_permissao'
}

/** O erro do servidor vira um código nosso; o texto dele não chega ao plugin. */
async function translated<T>(work: Promise<T>): Promise<T> {
  try {
    return await work
  } catch (err) {
    if (!(err instanceof ApiError)) throw err
    if (err.status === 429) throw new BridgeError('limite')
    throw new BridgeError(CODES[err.code ?? ''] ?? 'falhou')
  }
}

/** Cumpre os pedidos de um plugin aberto num canal, com a conta de quem o abriu. */
export function createAppHost({ plugin, context, confirmSend, resize }: AppHostInput): PluginHost {
  const slot = (key: string, scope: PluginScope): StorageSlot => ({
    serverId: context().servidor.id,
    pluginId: plugin.id,
    key,
    scope: scope === 'pessoa' ? 'me' : 'server'
  })
  const maySkipConfirm = (text: string): boolean =>
    !mentionsEveryone(text) &&
    sendAlwaysAllowed({ userId: context().pessoa.id, pluginId: plugin.id, version: plugin.version })

  return {
    context,
    resize,
    async sendMessage(text) {
      const channelId = context().canal.id
      if (!maySkipConfirm(text) && !(await confirmSend(text))) throw new BridgeError('recusado')
      const { id } = await translated(sendPluginMessage(channelId, text))
      return { id }
    },
    async read(key, scope) {
      const entry = await translated(readStorage(slot(key, scope)))
      return { valor: entry.value, versao: entry.version }
    },
    async write(key, scope, value, version) {
      const saved = await translated(writeStorage(slot(key, scope), value, version))
      return { versao: saved.version }
    },
    remove: (key, scope) => translated(deleteStorage(slot(key, scope))),
    notice: (text, kind) => showToast(`${plugin.name}: ${text}`, kind === 'erro' ? 'error' : 'info')
  }
}
