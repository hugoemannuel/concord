// Quando o servidor deu sinal de vida pela última vez no WebSocket do chat (evento
// ou pong), anotado pelo WsClient. Fora do store: muda a cada mensagem.

/**
 * Silêncio maior que isso: a conexão pode ter morrido sem avisar (o computador
 * dormiu, a rede trocou). Folga sobre o batimento, que numa aba oculta do
 * navegador sai de minuto em minuto: janela só quieta não cai aqui.
 */
export const WS_ALIVE_FOR_MS = 90_000

let aliveAt = 0

export function noteWsAlive(now: number): void {
  aliveAt = now
}

export const wsAliveAt = (): number => aliveAt
