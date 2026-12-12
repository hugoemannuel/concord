/** Um servidor de jogo da Salinha. */
export interface GameServer {
  id: string
  name: string
  version: string
  /** O que a pessoa copia e cola no jogo. */
  address: string
  /** Só quando o jogo pede a porta à parte (ex.: Terraria). */
  port?: number
}

/** Os servidores da Salinha. Jogo novo: acrescente aqui (a tela e o card contam sozinhos). */
export const GAME_SERVERS: readonly GameServer[] = [
  { id: 'minecraft', name: 'Minecraft', version: 'Java 26.3', address: 'mine-salinha.bhrx.com.br' },
  { id: 'terraria', name: 'Terraria', version: '1.4.6.2', address: 'terraria-salinha.bhrx.com.br', port: 7777 }
]

/** Dado do card no hub: "2 servidores". */
export function gameServersStat(count: number): string {
  return count === 1 ? '1 servidor' : `${count} servidores`
}
