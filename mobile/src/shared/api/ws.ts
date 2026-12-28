import { wsConnectUrl } from './wsTicket'
import { createListeners } from '../lib/listeners'
import { createHeartbeat } from '../lib/wsHeartbeat'
import { isPlannedRestart, reconnectDelay } from '../lib/wsReconnect'

export interface WsEvent<T = unknown> {
  type: string
  payload: T
}

interface WsClientConfig {
  getToken: () => string | null
  /**
   * Endereço da conexão, com a credencial (?ticket=, docs/adr/0046). null =
   * sem sessão; rejeição = falha temporária (queda, tenta de novo). Padrão:
   * pede o ticket ao servidor (wsTicket).
   */
  getConnectUrl?: () => Promise<string | null>
  getUserId: () => string | null
  onEvent: (event: WsEvent) => void
  /**
   * Conexão (re)aberta, depois de reassinar as salas. `missed`: o app ficou um tempo sem ela desde o connect()
   * (caiu, foi para o segundo plano ou nem abriu de primeira, sem internet): avisos podem ter se perdido.
   */
  onOpen?: (missed: boolean) => void
  /**
   * Conexão caiu (ou uma tentativa de reconectar falhou) sem ser por
   * disconnect(). `attempt`: a tentativa agendada agora (1 = a primeira);
   * `planned`: o servidor avisou que estava reiniciando (1012).
   */
  onLost?: (info: { attempt: number; planned: boolean }) => void
  /** O app passou a querer a conexão (connect, volta do segundo plano) ou deixou de querer (disconnect, suspend). */
  onWanted?: (wanted: boolean) => void
}

type WsListener = (event: WsEvent) => void

const wsEvents = createListeners<[WsEvent]>()

/**
 * Ouvinte extra dos eventos do servidor, chamado depois do `onEvent` do
 * cliente. As features (chat, kanban) se inscrevem aqui. Devolve o "desligar".
 */
export function onWsEvent(listener: WsListener): () => void {
  return wsEvents.add(listener)
}

/** Também para um evento só deste aparelho (a limpeza das minhas mensagens, que o servidor não avisa). */
export function emitWsEvent(event: WsEvent): void {
  wsEvents.emit(event)
}

function parseFrame(raw: unknown): WsEvent | null {
  try {
    const data = JSON.parse(raw as string) as WsEvent | null
    return typeof data?.type === 'string' ? data : null
  } catch {
    return null // quadro malformado: ignora
  }
}

// Porte do WsClient do desktop (shared/api/ws.ts), sem a lista fechada de eventos.
export class WsClient {
  private config: WsClientConfig
  private ws: WebSocket | null = null
  private subscriptions = new Set<string>()
  private closedByUser = false
  /** Fechado de propósito com o app em segundo plano: não reconecta sozinho, mas guarda as salas. */
  private suspended = false
  /** Tentativas de reconectar desde a última conexão aberta. */
  private attempt = 0
  /** O servidor avisou que estava reiniciando (1012): reconecta logo. */
  private serverRestarting = false
  /** O app ficou sem a conexão em algum momento desde a última abertura (ou desde o connect()). */
  private missed = false
  private retryTimer: ReturnType<typeof setTimeout> | null = null
  /** Pedindo o endereço (ticket): ninguém abre outra tentativa em paralelo. */
  private opening = false
  private heartbeat = createHeartbeat({
    ping: () => this.send({ type: 'ping', payload: {} }),
    onDead: () => this.dropDead()
  })

  constructor(config: WsClientConfig) {
    this.config = config
  }

  /**
   * Começo do zero: nada herdado da sessão anterior, nem o `suspend()`. Sair do app pelo Voltar destrói a tela
   * (o segundo plano suspende e a árvore desmonta com `disconnect()`); ao reabrir, a árvore monta de novo e
   * chama `connect()`, mas o evento "active" já passou e ninguém chamaria `resume()`.
   */
  connect(): void {
    this.closedByUser = false
    this.suspended = false
    this.missed = false
    this.config.onWanted?.(true)
    this.open()
  }

  disconnect(): void {
    this.closedByUser = true
    this.clearRetry()
    this.subscriptions.clear()
    this.config.onWanted?.(false)
    this.letGo()?.close()
  }

  /**
   * Fecha a conexão sem reconectar e sem esquecer as salas: com o app em segundo plano o servidor precisa
   * ver a pessoa offline para mandar push. `resume()` volta.
   */
  suspend(): void {
    if (!this.closedByUser && !this.suspended) this.config.onWanted?.(false)
    this.suspended = true
    this.missed = true
    this.clearRetry()
    this.letGo()?.close()
  }

  /** Volta do `suspend()`: reabre na hora e reassina as salas. */
  resume(): void {
    if (this.suspended && !this.closedByUser) this.config.onWanted?.(true)
    this.suspended = false
    this.retryNow()
  }

  /** Há motivo para desconfiar (a rede trocou): confere se a conexão ainda responde; se não, reconecta. */
  probe(): void {
    if (this.isConnected()) this.heartbeat.probe()
    else this.retryNow()
  }

  /** "Tentar agora": pula a espera do backoff (sem efeito se já conectado ou conectando). */
  retryNow(): void {
    if (this.closedByUser || this.isActive()) return
    this.clearRetry()
    this.open()
  }

  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN
  }

  subscribe(room: string): void {
    this.subscriptions.add(room)
    this.send({ type: 'subscribe', payload: { room } })
  }

  unsubscribe(room: string): void {
    this.subscriptions.delete(room)
    this.send({ type: 'unsubscribe', payload: { room } })
  }

  sendEvent(type: string, payload: unknown): void {
    this.send({ type, payload })
  }

  private isActive(): boolean {
    const state = this.ws?.readyState
    return state === WebSocket.OPEN || state === WebSocket.CONNECTING
  }

  /** Fechado de propósito (disconnect ou suspend): não abre. */
  private held(): boolean {
    return this.closedByUser || this.suspended
  }

  private open(): void {
    if (this.held() || this.opening || this.isActive()) return
    this.opening = true
    const getUrl = this.config.getConnectUrl ?? (() => wsConnectUrl(this.config.getToken))
    getUrl().then(
      (url) => {
        this.opening = false
        if (url) this.openSocket(url)
      },
      () => {
        this.opening = false
        if (!this.held()) this.lost()
      }
    )
  }

  private openSocket(url: string): void {
    if (this.held() || this.isActive()) return
    const ws = new WebSocket(url)
    ws.onopen = () => this.handleOpen()
    ws.onmessage = (event: MessageEvent) => this.handleMessage(event)
    ws.onclose = (event: CloseEvent) => this.handleClose(ws, event.code)
    ws.onerror = () => ws.close()
    this.ws = ws
  }

  private handleOpen(): void {
    this.attempt = 0
    this.serverRestarting = false
    const userId = this.config.getUserId()
    if (userId) this.subscriptions.add(`user:${userId}`)
    for (const room of this.subscriptions) this.send({ type: 'subscribe', payload: { room } })
    this.heartbeat.start()
    const missed = this.missed
    this.missed = false
    this.config.onOpen?.(missed)
  }

  private handleMessage(event: MessageEvent): void {
    const data = parseFrame(event.data)
    if (!data) return
    const pong = data.type === 'pong'
    this.heartbeat.noteAlive(pong)
    if (pong) return
    this.config.onEvent(data)
    wsEvents.emit(data)
  }

  /** Larga a conexão atual (o fechamento atrasado dela é ignorado) e a devolve para quem for fechar. */
  private letGo(): WebSocket | null {
    const ws = this.ws
    this.ws = null
    this.heartbeat.stop()
    return ws
  }

  /** Meio aberta: o onclose pode demorar minutos. Reconecta já. */
  private dropDead(): void {
    const ws = this.letGo()
    this.lost()
    ws?.close()
  }

  private handleClose(ws: WebSocket, code: number): void {
    // Conexão antiga (disconnect() e connect() logo em seguida): a nova já
    // está no lugar; o fechamento atrasado desta não é queda.
    if (this.ws !== ws) return
    this.letGo()
    if (this.closedByUser) return
    if (isPlannedRestart(code)) this.serverRestarting = true
    this.lost()
  }

  /** Caiu (ou não deu para pedir o ticket): agenda a volta e avisa. */
  private lost(): void {
    this.missed = true
    this.scheduleReconnect()
    this.config.onLost?.({ attempt: this.attempt, planned: this.serverRestarting })
  }

  private send(event: WsEvent): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(event))
  }

  private scheduleReconnect(): void {
    this.clearRetry()
    const delay = reconnectDelay(this.attempt, this.serverRestarting)
    this.attempt++
    this.retryTimer = setTimeout(() => this.open(), delay)
  }

  private clearRetry(): void {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer)
      this.retryTimer = null
    }
  }
}
