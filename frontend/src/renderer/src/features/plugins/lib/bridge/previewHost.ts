import type { PluginHost, PluginScope } from './methods'
import { BridgeError, type BridgeEvent } from './protocol'

export interface PreviewHostInput {
  /** Mostra na prévia o que o plugin faria (mandar mensagem, avisar). */
  onAction: (text: string) => void
  resize: PluginHost['resize']
  /** Conta à página que uma chave mudou, como no canal. */
  emit: (event: BridgeEvent, data: unknown) => void
}

/** A prévia do editor: tudo de mentira e na memória, nada sai para o servidor. */
export function createPreviewHost({ onAction, resize, emit }: PreviewHostInput): PluginHost {
  const data = new Map<string, { valor: unknown; versao: number }>()
  const at = (key: string, scope: PluginScope): string => `${scope}:${key}`
  const changed = (key: string, scope: PluginScope): void => emit('armazenamento', { chave: key, de: scope })
  let sent = 0

  return {
    resize,
    context: () => ({
      servidor: { id: 'previa-servidor', nome: 'Servidor de teste' },
      canal: { id: 'previa-canal', nome: 'geral' },
      pessoa: { id: 'previa-pessoa', nome: 'Você' }
    }),
    async sendMessage(text) {
      onAction(`Mandaria no canal: ${text}`)
      return { id: `previa-${++sent}` }
    },
    read: async (key, scope) => data.get(at(key, scope)) ?? { valor: null, versao: 0 },
    async write(key, scope, value, version) {
      const current = data.get(at(key, scope))?.versao ?? 0
      if (version !== undefined && version !== current) throw new BridgeError('conflito')
      data.set(at(key, scope), { valor: value, versao: current + 1 })
      changed(key, scope)
      return { versao: current + 1 }
    },
    async remove(key, scope) {
      data.delete(at(key, scope))
      changed(key, scope)
    },
    notice: (text) => onAction(`Avisaria: ${text}`)
  }
}
