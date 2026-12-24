// O que a página do plugin e o app trocam. A outra ponta é o SDK
// (site/dev/salinha-plugin.js); mudou aqui, mude lá.
import type { PluginPermission } from '../permissions'

export const PROTOCOL = 1

export type BridgeErrorCode =
  | 'sem_permissao'
  | 'limite'
  | 'parametro_invalido'
  | 'metodo_desconhecido'
  | 'recusado'
  | 'conflito'
  | 'cheio'
  | 'falhou'

const MESSAGES: Record<BridgeErrorCode, string> = {
  sem_permissao: 'O plugin não tem permissão para isso.',
  limite: 'O plugin está pedindo rápido demais. Espere um pouco.',
  parametro_invalido: 'O pedido veio com um valor inválido.',
  metodo_desconhecido: 'A Salinha não conhece esse pedido.',
  recusado: 'A pessoa não quis fazer isso.',
  conflito: 'O valor mudou desde a última leitura.',
  cheio: 'O plugin chegou ao limite do que pode guardar.',
  falhou: 'Não deu para concluir agora.'
}

/** Erro que o plugin recebe: só código e texto nossos, nunca a resposta do servidor. */
export class BridgeError extends Error {
  code: BridgeErrorCode

  constructor(code: BridgeErrorCode, detail?: string) {
    super(detail ?? MESSAGES[code])
    this.code = code
  }
}

export interface PluginTheme {
  modo: 'claro' | 'escuro'
  cores: Record<string, string>
}

export interface StartMessage {
  salinha: number
  tipo: 'inicio'
  instancia: string
  tema: PluginTheme
  permissoes: PluginPermission[]
}

export interface BridgeCall {
  instancia: string
  id: number
  metodo: string
  params: Record<string, unknown>
}

export type BridgeEvent = 'mensagem' | 'armazenamento' | 'tema'

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/**
 * O que a janela do iframe diz fora da porta: "pronto" (a página carregou o SDK) ou
 * "saiu" (a moldura viu a página tentar sair do lugar). Só vale desta janela e da
 * origem esperada: "null" na página de fora, que o sandbox deixa sem origem, ou o
 * servidor na moldura da Salinha (backend/internal/plugin/shell.go).
 */
export function parseFrameNote(
  e: Pick<MessageEvent, 'source' | 'origin' | 'data'>,
  frame: unknown,
  origin: string
): 'pronto' | 'saiu' | null {
  if (!frame || e.source !== frame || e.origin !== origin) return null
  if (!isRecord(e.data) || e.data.salinha !== PROTOCOL) return null
  return e.data.tipo === 'pronto' || e.data.tipo === 'saiu' ? e.data.tipo : null
}

/** Um pedido desta instância, com os campos no lugar; senão, null (e sem resposta). */
export function parseCall(data: unknown, instance: string): BridgeCall | null {
  if (!isRecord(data) || data.instancia !== instance) return null
  if (typeof data.id !== 'number' || typeof data.metodo !== 'string') return null
  return { instancia: instance, id: data.id, metodo: data.metodo, params: isRecord(data.params) ? data.params : {} }
}
