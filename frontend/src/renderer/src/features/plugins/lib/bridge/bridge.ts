import type { PluginPermission } from '../permissions'
import { BRIDGE_METHODS, type PluginHost } from './methods'
import {
  BridgeError,
  parseCall,
  parseFrameNote,
  PROTOCOL,
  type BridgeCall,
  type BridgeEvent,
  type PluginTheme,
  type StartMessage
} from './protocol'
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
  /** A janela do iframe agora (null antes de montar). */
  frame: () => Window | null
  /** De onde vêm as mensagens dessa janela (ver parseFrameNote). */
  origin: string
  /** A página tentou sair do lugar dela. */
  onLeft?: () => void
  permissions: PluginPermission[]
  theme: () => PluginTheme
  host: PluginHost
  /** Onde chegam as mensagens da página (a janela do app). */
  target?: Pick<Window, 'addEventListener' | 'removeEventListener'>
}

export interface Bridge {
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

/**
 * A ponta do app na conversa com a página de um plugin. O primeiro "pronto" da
 * janela do iframe recebe uma porta (MessagePort) e a instância; dali em diante
 * tudo passa pela porta, que morre com o documento, e um segundo "pronto" não é
 * atendido. Quem impede a página de levar o iframe para um site de fora antes
 * disso é a moldura (frame-src 'self').
 */
export function createBridge(opts: BridgeOptions): Bridge {
  const target = opts.target ?? window
  const instance = crypto.randomUUID()
  const allow = createRateLimiter()
  let port: MessagePort | null = null

  const reply = (body: Record<string, unknown>): void => port?.postMessage({ instancia: instance, ...body })

  const onCall = async (e: MessageEvent): Promise<void> => {
    if (!allow('*', TOTAL_LIMIT)) return
    const call = parseCall(e.data, instance)
    if (!call) return
    try {
      const result = await answer(call, opts, allow)
      reply({ id: call.id, ok: true, resultado: result ?? null })
    } catch (err) {
      const { code, message } = publicError(err)
      reply({ id: call.id, ok: false, erro: { codigo: code, mensagem: message } })
    }
  }

  const start = (frame: Window | null): void => {
    if (port) return
    const channel = new MessageChannel()
    port = channel.port1
    port.onmessage = (event) => void onCall(event)
    const message: StartMessage = {
      salinha: PROTOCOL,
      tipo: 'inicio',
      instancia: instance,
      tema: opts.theme(),
      permissoes: opts.permissions
    }
    // Origem opaca não tem nome para pôr no alvo: '*' é o único que chega.
    frame?.postMessage(message, '*', [channel.port2])
  }

  const onNote = (e: MessageEvent): void => {
    const frame = opts.frame()
    const note = parseFrameNote(e, frame, opts.origin)
    if (note === 'pronto') start(frame)
    if (note === 'saiu') opts.onLeft?.()
  }

  target.addEventListener('message', onNote as EventListener)

  return {
    emit(event, data) {
      const needs = EVENT_PERMISSION[event]
      if (needs && !opts.permissions.includes(needs)) return
      reply({ evento: event, dados: data })
    },
    dispose() {
      target.removeEventListener('message', onNote as EventListener)
      port?.close()
      port = null
    }
  }
}
