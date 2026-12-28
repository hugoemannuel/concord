// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/lib/bridge/bridge.ts): as mensagens passam pela
// página hospedeira (hostPage.ts), que faz o aperto de mão e guarda a porta.
import type { PluginPermission } from '../permissions'
import { replyScript } from './hostPage'
import { BRIDGE_METHODS, type PluginHost } from './methods'
import { BridgeError, parseCall, type BridgeCall, type BridgeEvent } from './protocol'
import { createRateLimiter } from './rateLimit'

/** Passou disso, os pedidos somem sem resposta: responder a uma enxurrada também custa. */
const TOTAL_LIMIT = { n: 300, perMs: 10_000 }

/** Qual permissão cada evento exige (null = nenhuma). */
const EVENT_PERMISSION: Record<BridgeEvent, PluginPermission | null> = {
  mensagem: 'mensagens.ler',
  armazenamento: 'armazenamento',
  tema: null
}

export interface BridgeOptions {
  /** A instância que foi na mensagem de início. */
  instance: string
  permissions: PluginPermission[]
  host: PluginHost
  /** Roda um código na página hospedeira. */
  run: (script: string) => void
  onLoad?: () => void
  /** A página tentou sair do lugar dela. */
  onLeft?: () => void
}

export interface Bridge {
  /** O que a WebView recebeu, do jeito que veio. */
  receive: (raw: string) => void
  emit: (event: BridgeEvent, data: unknown) => void
  dispose: () => void
}

/** Confere e cumpre um pedido já lido. */
async function answer(call: BridgeCall, opts: BridgeOptions, allow: ReturnType<typeof createRateLimiter>): Promise<unknown> {
  const method = Object.hasOwn(BRIDGE_METHODS, call.metodo) ? BRIDGE_METHODS[call.metodo] : undefined
  if (!method) throw new BridgeError('metodo_desconhecido')
  if (method.permission && !opts.permissions.includes(method.permission)) throw new BridgeError('sem_permissao')
  if (!allow(call.metodo, method.limit)) throw new BridgeError('limite')
  return method.run(opts.host, call.params)
}

const publicError = (err: unknown): BridgeError => (err instanceof BridgeError ? err : new BridgeError('falhou'))

const KEY = /^chave:([0-9a-f]{48})$/

interface HostNote {
  tipo?: unknown
  pedido?: unknown
}

function parseNote(text: string): HostNote {
  try {
    return (JSON.parse(text) as HostNote | null) ?? {}
  } catch {
    return {}
  }
}

/**
 * A ponta do app na conversa com a página de um plugin. A primeira mensagem é sempre da página
 * hospedeira e traz a chave; daí em diante, o que chega sem ela veio do iframe por fora e some.
 */
export function createBridge(opts: BridgeOptions): Bridge {
  const allow = createRateLimiter()
  let key: string | null = null
  let closed = false

  const reply = (body: Record<string, unknown>): void => {
    if (!closed) opts.run(replyScript({ instancia: opts.instance, ...body }))
  }

  const onCall = async (data: unknown): Promise<void> => {
    const call = parseCall(data, opts.instance)
    if (!call) return
    try {
      const result = await answer(call, opts, allow)
      reply({ id: call.id, ok: true, resultado: result ?? null })
    } catch (err) {
      const { code, message } = publicError(err)
      reply({ id: call.id, ok: false, erro: { codigo: code, mensagem: message } })
    }
  }

  /** Sem a chave na primeira mensagem, a conversa nem começa. */
  const start = (raw: string): void => {
    key = KEY.exec(raw)?.[1] ?? null
    closed = key === null
  }

  const onNote = ({ tipo, pedido }: HostNote): void => {
    if (tipo === 'pedido') void onCall(pedido)
    if (tipo === 'carregou') opts.onLoad?.()
    if (tipo === 'saiu') opts.onLeft?.()
  }

  return {
    receive(raw) {
      if (closed) return
      if (key === null) return start(raw)
      // O limite vem antes de ler: numa enxurrada, até entender o texto custa.
      if (raw.startsWith(key) && allow('*', TOTAL_LIMIT)) onNote(parseNote(raw.slice(key.length)))
    },
    emit(event, data) {
      const needs = EVENT_PERMISSION[event]
      if (needs && !opts.permissions.includes(needs)) return
      reply({ evento: event, dados: data })
    },
    dispose() {
      closed = true
    }
  }
}
